import { Component, EventEmitter, Input, OnInit, Output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { efectosEnPalabras } from '../../utils/effect-words';
import {
  CampoDeReceta, DatosDeRecetas, Json, Plantilla, Receta, construir, paraEditar, porDefectoDe,
} from '../../utils/effect-recipes';

/** El formulario abierto: una receta con sus valores, para añadir, cambiar uno o seguir un ejemplo. */
interface Formulario {
  receta: Receta;
  valores: Json;
  /** El que se está cambiando, o null si es uno nuevo. */
  indice: number | null;
  /** Si se va siguiendo un ejemplo: por qué paso va y lo hecho hasta ahora. */
  ejemplo: { plantilla: Plantilla; paso: number; hechos: Json[] } | null;
}

/**
 * Lo que hace una creación para el motor, como el editor de efectos de la
 * app: una lista de piezas que se añaden desde una paleta por grupos o con un
 * ejemplo ya montado, y se cambian o quitan. Lo que lleva otras piezas dentro
 * («Cuando pase algo», «Se usa como habilidad») abre otro editor encima.
 *
 * Como en la app, cerrar se queda con lo hecho: lo que sobra se quita con su
 * papelera.
 */
@Component({
  selector: 'app-editor-efectos',
  imports: [FormsModule],
  templateUrl: './editor-efectos.html',
  styleUrl: './editor-efectos.scss',
})
export class EditorEfectos implements OnInit {
  @Input({ required: true }) titulo!: string;
  @Input() efectos: Json[] = [];
  @Input({ required: true }) datos!: DatosDeRecetas;
  /** Lo anidado va un poco más arriba que su padre. */
  @Input() nivel = 0;
  @Output() listo = new EventEmitter<Json[]>();

  protected readonly lista = signal<Json[]>([]);
  protected readonly vista = signal<'lista' | 'paleta' | 'formulario'>('lista');
  protected formulario: Formulario | null = null;
  /** El campo de piezas de dentro que se está editando, si hay uno. */
  protected readonly anidado = signal<CampoDeReceta | null>(null);
  protected readonly aviso = signal('');

  ngOnInit() {
    this.lista.set([...this.efectos]);
  }

  protected enPalabras(e: Json): string {
    return efectosEnPalabras([e]) || `${e['tipo']}`;
  }

  /** Si «sin poner» ya es una de sus opciones («Sin plazo», «Nada»…). */
  protected hayNulo(c: CampoDeReceta): boolean {
    return (c.opciones ?? []).some((o) => o.valor === null);
  }

  protected recetasDe(grupo: string): Receta[] {
    return this.datos.recetas.filter((r) => r.grupo === grupo);
  }

  protected cerrar() {
    this.listo.emit(this.lista());
  }

  protected quitar(i: number) {
    this.lista.update((l) => l.filter((_, j) => j !== i));
  }

  protected subir(i: number, paso: -1 | 1) {
    const j = i + paso;
    this.lista.update((l) => {
      if (j < 0 || j >= l.length) return l;
      const c = [...l];
      [c[i], c[j]] = [c[j], c[i]];
      return c;
    });
  }

  // ─── Abrir el formulario ───

  protected elegirReceta(receta: Receta) {
    this.abrir({ receta, valores: porDefectoDe(receta), indice: null, ejemplo: null });
  }

  protected editar(i: number) {
    const p = paraEditar(this.lista()[i], this.datos.recetas);
    if (!p) {
      this.aviso.set('Este efecto tiene más detalle del que cabe en el formulario: para cambiarlo, quítalo y '
        + 'vuelve a añadirlo.');
      return;
    }
    this.abrir({ receta: p.receta, valores: { ...p.valores }, indice: i, ejemplo: null });
  }

  protected seguirEjemplo(plantilla: Plantilla) {
    this.abrirPaso({ plantilla, paso: 0, hechos: [] });
  }

  private abrirPaso(ejemplo: NonNullable<Formulario['ejemplo']>) {
    const paso = ejemplo.plantilla.pasos[ejemplo.paso];
    const receta = this.datos.recetas.find((r) => r.nombre === paso.receta);
    if (!receta) return;
    this.abrir({ receta, valores: { ...porDefectoDe(receta), ...paso.valores }, indice: null, ejemplo });
  }

  private abrir(f: Formulario) {
    this.aviso.set('');
    this.formulario = f;
    this.vista.set('formulario');
  }

  // ─── El formulario ───

  /** Lo que daría con lo puesto, o null si falta algo. */
  protected resultado(): Json | null {
    const f = this.formulario;
    return f ? construir(f.receta.nombre, f.valores) : null;
  }

  /** Un número escrito: vacío es «sin poner», y con decimales no vale (como un int en la app). */
  protected ponerEntero(clave: string, v: unknown) {
    const n = v === null || v === '' || v === undefined ? null : Number(v);
    this.formulario!.valores[clave] = n == null || Number.isNaN(n) ? null : n;
  }

  protected piezasDe(clave: string): Json[] {
    return (this.formulario?.valores[clave] as Json[] | undefined) ?? [];
  }

  protected alTerminarAnidado(campo: CampoDeReceta, efectos: Json[]) {
    this.formulario!.valores[campo.clave] = efectos;
    this.anidado.set(null);
  }

  protected aceptar() {
    const f = this.formulario;
    const efecto = this.resultado();
    if (!f || !efecto) return;
    if (f.ejemplo) {
      const hechos = [...f.ejemplo.hechos, efecto];
      if (f.ejemplo.paso + 1 < f.ejemplo.plantilla.pasos.length) {
        this.abrirPaso({ ...f.ejemplo, paso: f.ejemplo.paso + 1, hechos });
        return;
      }
      this.lista.update((l) => [...l, ...hechos]);
    } else if (f.indice != null) {
      const i = f.indice;
      this.lista.update((l) => l.map((x, j) => (j === i ? efecto : x)));
    } else {
      this.lista.update((l) => [...l, efecto]);
    }
    this.formulario = null;
    this.vista.set('lista');
  }

  /** Cancelar a medias un ejemplo no añade nada, para no dejar medio ejemplo. */
  protected cancelarFormulario() {
    this.formulario = null;
    this.vista.set('lista');
  }
}
