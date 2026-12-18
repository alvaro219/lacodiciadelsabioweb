import { Component, EventEmitter, Input, OnInit, Output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { efectosEnPalabras, leerRequisito as leerParaPalabras, requisitoEnPalabras } from '../../utils/effect-words';
import {
  CampoDeReceta, DatosDeRecetas, Json, Plantilla, Receta, construir, construirRequisito, paraEditar,
  paraEditarRequisito, porDefectoDe,
} from '../../utils/effect-recipes';

/** Lo puesto en un campo de requisito: cuál se pide y con qué datos. */
interface RequisitoAbierto {
  receta: Receta | null;
  valores: Json;
}

/** El formulario abierto: una receta con sus valores, para añadir, cambiar uno o seguir un ejemplo. */
interface Formulario {
  receta: Receta;
  valores: Json;
  /** El que se está cambiando, o null si es uno nuevo. */
  indice: number | null;
  /** Si se va siguiendo un ejemplo: por qué paso va y lo hecho hasta ahora. */
  ejemplo: { plantilla: Plantilla; paso: number; hechos: Json[] } | null;
  /** Los campos de requisito, con su receta y sus datos a la vista. */
  requisitos: Record<string, RequisitoAbierto>;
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
    this.abrir({ receta, valores: porDefectoDe(receta), indice: null, ejemplo: null, requisitos: {} });
  }

  protected editar(i: number) {
    const p = paraEditar(this.lista()[i], this.datos.recetas);
    if (!p) {
      this.aviso.set('Este efecto tiene más detalle del que cabe en el formulario: para cambiarlo, quítalo y '
        + 'vuelve a añadirlo.');
      return;
    }
    this.abrir({ receta: p.receta, valores: { ...p.valores }, indice: i, ejemplo: null, requisitos: {} });
  }

  protected seguirEjemplo(plantilla: Plantilla) {
    this.abrirPaso({ plantilla, paso: 0, hechos: [] });
  }

  private abrirPaso(ejemplo: NonNullable<Formulario['ejemplo']>) {
    const paso = ejemplo.plantilla.pasos[ejemplo.paso];
    const receta = this.datos.recetas.find((r) => r.nombre === paso.receta);
    if (!receta) return;
    this.abrir({
      receta, valores: { ...porDefectoDe(receta), ...paso.valores }, indice: null, ejemplo, requisitos: {},
    });
  }

  private abrir(f: Formulario) {
    // Lo que ya trae cada campo de requisito se abre con su receta y sus datos.
    for (const c of f.receta.campos) {
      if (c.tipo !== 'requisito') continue;
      const puesto = f.valores[c.clave] as Json | null;
      const p = puesto ? paraEditarRequisito(puesto, this.datos.requisitos) : null;
      f.requisitos[c.clave] = p ? { receta: p.receta, valores: { ...p.valores } } : { receta: null, valores: {} };
    }
    this.aviso.set('');
    this.formulario = f;
    this.vista.set('formulario');
  }

  // ─── El formulario ───

  /** Lo que daría con lo puesto, o null si falta algo. */
  protected resultado(): Json | null {
    const f = this.formulario;
    if (!f) return null;
    const valores = { ...f.valores };
    for (const [clave, r] of Object.entries(f.requisitos)) valores[clave] = this.requisitoDe(r);
    return construir(f.receta.nombre, valores);
  }

  /** El requisito que da lo puesto en un campo, o null. */
  protected requisitoDe(r: RequisitoAbierto | undefined): Json | null {
    return r?.receta ? construirRequisito(r.receta.nombre, r.valores) : null;
  }

  /** Cómo se lee el requisito de un campo, para enseñarlo debajo. */
  protected requisitoEnPalabras(r: RequisitoAbierto | undefined): string {
    const hecho = this.requisitoDe(r);
    const leido = hecho ? leerParaPalabras(hecho) : null;
    return leido ? requisitoEnPalabras(leido) : '';
  }

  /** Cambiar qué se pide empieza con los datos de esa receta. */
  protected elegirRequisito(clave: string, nombre: string | null) {
    const receta = this.datos.requisitos.find((r) => r.nombre === nombre) ?? null;
    this.formulario!.requisitos[clave] = { receta, valores: receta ? porDefectoDe(receta) : {} };
  }

  /** Un número de un requisito: como ponerEntero, en sus datos. */
  protected ponerEnteroDelRequisito(clave: string, sub: string, v: unknown) {
    const n = v === null || v === '' || v === undefined ? null : Number(v);
    this.formulario!.requisitos[clave].valores[sub] = n == null || Number.isNaN(n) ? null : n;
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
    // Lo puesto en los requisitos se queda en los valores, por si se vuelve a él.
    for (const [clave, r] of Object.entries(f.requisitos)) f.valores[clave] = this.requisitoDe(r);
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
