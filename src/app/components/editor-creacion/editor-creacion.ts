import { Component, EventEmitter, Input, OnInit, Output, signal } from '@angular/core';
import { KeyValuePipe, NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MyCopyService, CopiaLeida } from '../../services/my-copy.service';
import { SocialService } from '../../services/social.service';
import { REGLAS, colorCss } from '../../data/creation-rules.data';
import { WEAPON_PROPERTIES } from '../../data/properties.data';
import { RACES } from '../../data/races.data';
import { efectosEnPalabras } from '../../utils/effect-words';
import { DatosDeRecetas } from '../../utils/effect-recipes';
import { EditorEfectos } from '../editor-efectos/editor-efectos';
import { IconoMaterial, nombreDeIcono } from '../icono-material/icono-material';
import { FORMATOS_DE_IMAGEN, ImagenNoValida } from '../../utils/creator-image';
import {
  Copia, FormAccesorio, FormArma, FormCondicion, FormRaza, FormSubraza, Json, TIPOS_EDITABLES, TipoEditable,
  accesorioDesdeForm, armaDesdeForm, claseDeArma, claveDe, condicionDesdeForm, esCondicionOficial,
  formDeAccesorio, formDeArma, formDeCondicion, formDeRaza, formDeSubraza, guardarEn, loQueLleva,
  puedeCrear, razaDesdeForm, rarezaDeArma, subrazaDesdeForm,
  ATRIBUTOS_DE_ENEMIGO, FormArmaDeEnemigo, FormHabilidad, FormPasiva, FormTipoDeEnemigo, alternar,
  armaDeEnemigoDesdeForm, costeEscrito, formDeArmaDeEnemigo, formDeHabilidad, formDePasiva, formDeTipoDeEnemigo,
  habilidadDesdeForm, pasivaDesdeForm, tipoDeEnemigoDesdeForm,
  conEfectosEditados, esMejoraDelArma, FormClase, FormSubclase, HUECOS, Hueco, claseDesdeForm, clasesPadre, costeDeHueco, formDeClase, formDeSubclase,
  huecosEnUso, subclaseDesdeForm,
  ATRIBUTO_MAX, ATRIBUTO_MIN, FormEnemigo, PiezasDeEnemigo, avisoDeLimite, baseDelTipo, enemigoDesdeForm, formDeEnemigo,
  piezasConLasTuyas, presupuestoDe, puntosDe, reparoDe, vidaYEscudo,
  FRANJAS_DE_NIVEL, FormCampana, NIVEL_MAX, NIVEL_MIN, campanaDesdeForm, formDeCampana, idNuevo, mover,
  CONTADORES_DE_MECANICA, DADOS_DE_DANO_POR_TURNO, INTERRUPTORES_DE_MECANICA, IMAGEN_DE, conImagen, imagenDe,
} from '../../utils/my-creations';

/**
 * Crear o editar una creación desde la web (clase, subclase, raza, subraza,
 * accesorio, arma, condición o pieza de enemigo), con las mismas opciones que
 * los creadores de la app.
 *
 * Guarda en la copia de la nube, que es la que sincroniza la app: lo que se
 * haga aquí llega al móvil la próxima vez que se sincronice. Lo que la web no
 * conoce (de una app más nueva) se conserva tal cual.
 */
@Component({
  selector: 'app-editor-creacion',
  imports: [FormsModule, KeyValuePipe, NgTemplateOutlet, EditorEfectos, IconoMaterial],
  templateUrl: './editor-creacion.html',
  styleUrl: './editor-creacion.scss',
})
export class EditorCreacion implements OnInit {
  @Input({ required: true }) tipo!: TipoEditable;
  /** La que se edita; null para crear una nueva. */
  @Input() item: Json | null = null;
  /** La copia como se ve ahora, para las razas padre y los nombres. */
  @Input() copia: Copia = {};
  @Output() closed = new EventEmitter<void>();
  @Output() saved = new EventEmitter<CopiaLeida>();
  /** Lo guardado, tal cual: lo usa quien abrió este editor dentro de otro. */
  @Output() creada = new EventEmitter<Json>();
  /** La copia cambió sin cerrar este editor (se creó una pieza desde el arma). */
  @Output() copiaCambiada = new EventEmitter<CopiaLeida>();
  /** Cuántos editores hay debajo: este se pone encima. */
  @Input() nivel = 0;

  /**
   * Lo que va delante de cada id de este editor: con uno abierto encima de otro
   * (crear una pasiva desde el arma), una etiqueta no lleva al campo del otro.
   */
  private static abiertos = 0;
  protected readonly pre = `ec${++EditorCreacion.abiertos}-`;

  protected readonly R = REGLAS;
  protected readonly colorCss = colorCss;
  protected readonly nombreDeIcono = nombreDeIcono;
  /** Con el que la app pinta el icono mientras no se elige color (Colors.blue). */
  protected readonly azulPorDefecto = 0xff2196f3;
  protected readonly propiedades = Object.entries(WEAPON_PROPERTIES).map(([valor, p]) => ({ valor, ...p }));

  protected raza!: FormRaza;
  protected subraza!: FormSubraza;
  protected accesorio!: FormAccesorio;
  protected arma!: FormArma;
  protected condicion!: FormCondicion;
  protected habilidad!: FormHabilidad;
  protected pasiva!: FormPasiva;
  protected armaDeEnemigo!: FormArmaDeEnemigo;
  protected tipoDeEnemigo!: FormTipoDeEnemigo;
  protected clase!: FormClase;
  protected subclase!: FormSubclase;
  protected enemigo: FormEnemigo | null = null;
  protected campana!: FormCampana;

  protected readonly dadosDeDanoPorTurno = DADOS_DE_DANO_POR_TURNO;
  protected readonly contadoresDeMecanica = CONTADORES_DE_MECANICA;
  protected readonly interruptoresDeMecanica = INTERRUPTORES_DE_MECANICA;

  protected readonly franjas = FRANJAS_DE_NIVEL;
  protected readonly nivelMin = NIVEL_MIN;
  protected readonly nivelMax = NIVEL_MAX;
  protected readonly pestanasDeCampana = ['General', 'Historia', 'Encuentros', 'NPCs', 'Finales'] as const;
  protected readonly pestanaDeCampana = signal<(typeof this.pestanasDeCampana)[number]>('General');
  protected etiquetaNueva = '';

  /** Lo que se puede elegir para un enemigo; se carga al abrirlo, que pesa. */
  protected readonly piezas = signal<PiezasDeEnemigo | null>(null);
  protected readonly Math = Math;
  protected readonly piezasDelEnemigo = [
    { clave: 'habilidades' as const, titulo: 'Habilidades', una: 'habilidad' },
    { clave: 'pasivas' as const, titulo: 'Pasivas', una: 'pasiva' },
  ];
  protected readonly piezasDelArma = [
    { clave: 'pasivas' as const, titulo: 'Pasivas que concede', una: 'pasiva' },
    { clave: 'habilidades' as const, titulo: 'Habilidades que concede', una: 'habilidad' },
  ];
  protected readonly atributoMin = ATRIBUTO_MIN;
  protected readonly atributoMax = ATRIBUTO_MAX;
  /** El buscador de habilidades o pasivas abierto, si hay uno. */
  protected readonly buscando = signal<'habilidades' | 'pasivas' | null>(null);
  protected filtro = { texto: '', familia: '', nivel: null as number | null, soloLoQueEncaja: false };

  protected readonly atributosDeEnemigo = ATRIBUTOS_DE_ENEMIGO;
  protected readonly alternar = alternar;
  protected readonly costeEscrito = costeEscrito;
  protected readonly modificadoresDeArma = ['Fuerza', 'Destreza', 'Constitución', 'Inteligencia', 'Percepción', 'Carisma'];

  protected readonly guardando = signal(false);
  protected readonly error = signal('');

  constructor(private copias: MyCopyService, private social: SocialService) {}

  ngOnInit() {
    this.raza = formDeRaza(this.tipo === 'races' ? this.item : null);
    this.subraza = formDeSubraza(this.tipo === 'subrazas' ? this.item : null);
    this.accesorio = formDeAccesorio(this.tipo === 'accessories' ? this.item : null);
    this.arma = formDeArma(this.tipo === 'weapons' ? this.item : null);
    this.condicion = formDeCondicion(this.tipo === 'conditions' ? this.item : null);
    this.habilidad = formDeHabilidad(this.tipo === 'abilities' ? this.item : null);
    this.pasiva = formDePasiva(this.tipo === 'passives' ? this.item : null);
    this.armaDeEnemigo = formDeArmaDeEnemigo(this.tipo === 'enemyWeapons' ? this.item : null);
    this.tipoDeEnemigo = formDeTipoDeEnemigo(this.tipo === 'enemyTypes' ? this.item : null);
    this.campana = formDeCampana(this.tipo === 'campaigns' ? this.item : null);
    this.clase = formDeClase(this.tipo === 'classes' ? this.item : null);
    this.subclase = formDeSubclase(this.tipo === 'subclasses' ? this.item : null);
    if (!this.subraza.padre) this.subraza.padre = this.razasPadre()[0] ?? '';
    if (!this.subclase.padre) this.subclase.padre = this.clasesPadre()[0]?.nombre ?? '';
    if (this.tipo === 'enemies' || this.tipo === 'weapons') this.cargarPiezas();
  }

  protected get editando(): boolean {
    return this.item != null;
  }

  protected get nombreDelTipo(): string {
    return TIPOS_EDITABLES.find((t) => t.tipo === this.tipo)?.nombre ?? '';
  }

  /** Las del juego y las tuyas: a cualquiera se le puede hacer una subraza. */
  protected razasPadre(): string[] {
    const tuyas = (this.copia['races'] ?? []).map((r) => `${r['nombre']}`);
    return [...new Set([...tuyas, ...RACES.map((r) => r.name)])];
  }

  /** Las clases del juego y las tuyas. */
  protected clasesPadre() {
    return clasesPadre(this.copia);
  }

  /** Si la clase padre gasta maná (💧) o energía (⚡). */
  protected padreEsMagica(): boolean {
    return this.clasesPadre().find((c) => c.nombre === this.subclase.padre)?.esMagica ?? false;
  }

  /** Los huecos de la subclase según use una o dos manos. */
  protected huecos() {
    const enUso = new Set(huecosEnUso(this.subclase.dosManos));
    return HUECOS.filter((h) => enUso.has(h.hueco));
  }

  /** El coste que llevará delante, como lo escribe la app. */
  protected costeDe(hueco: Hueco): string {
    return costeDeHueco(hueco, this.subclase.huecos[hueco], this.padreEsMagica()) || 'Sin coste';
  }

  // ─── Enemigos (como Generador → Avanzada) ───

  private oficiales: PiezasDeEnemigo | null = null;

  private async cargarPiezas() {
    try {
      const oficiales = (await import('../../data/game/enemy-pieces.json')).default as unknown as PiezasDeEnemigo;
      this.oficiales = oficiales;
      const piezas = piezasConLasTuyas(oficiales, this.copia);
      if (this.tipo === 'enemies') this.enemigo = formDeEnemigo(this.item, piezas);
      this.piezas.set(piezas);
    } catch {
      this.error.set('No se pudieron cargar las habilidades y armas de enemigo. Prueba otra vez.');
    }
  }

  protected cambiarTipoDeEnemigo(tipo: string) {
    const e = this.enemigo!;
    if (tipo === e.tipo) return;
    e.tipo = tipo;
    // Lo repartido sobre otro tipo no tiene sentido sobre este: se vuelve a su base.
    e.atributos = baseDelTipo(tipo, this.piezas()!);
  }

  protected base(): Record<string, number> {
    return baseDelTipo(this.enemigo!.tipo, this.piezas()!);
  }

  protected puntos() {
    return puntosDe(this.enemigo!, this.piezas()!);
  }

  protected presupuesto(): number {
    return presupuestoDe(this.enemigo!.tier);
  }

  protected vida() {
    return vidaYEscudo(Number(this.enemigo!.atributos['constitucion']) || 10);
  }

  protected nombreDeTier(valor: string): string {
    return REGLAS.tiers.find((t) => t.valor === valor)?.nombre ?? valor;
  }

  /** Las armas por clase, con las que pide su tipo delante. */
  protected gruposDeArmas() {
    const piezas = this.piezas()!;
    const quiere: string[] = piezas.tipos.find((t) => t['nombre'] === this.enemigo!.tipo)?.['armasQuePide'] ?? [];
    const grupos = new Map<string, { clase: string; pedida: boolean; armas: Json[] }>();
    for (const { arma, armamento } of piezas.armas) {
      const clase = `${arma['tipo'] ?? 'Otras'}`;
      if (!grupos.has(clase)) grupos.set(clase, { clase, pedida: false, armas: [] });
      const g = grupos.get(clase)!;
      g.armas.push(arma);
      if (armamento && quiere.includes(armamento)) g.pedida = true;
    }
    return [...grupos.values()]
      .map((g) => ({ ...g, armas: g.armas.sort((a, b) => (a['nivel'] ?? 0) - (b['nivel'] ?? 0)) }))
      .sort((a, b) => (a.pedida === b.pedida ? a.clase.localeCompare(b.clase) : a.pedida ? -1 : 1));
  }

  protected elegirArma(nombre: string) {
    this.enemigo!.arma = this.piezas()!.armas.find((a) => a.arma['nombre'] === nombre)?.arma ?? null;
  }

  /** Por qué no le encaja a este enemigo. Un arma lo concede a quien la lleve, así que no tiene reparos. */
  protected reparo(pieza: Json): string | null {
    return this.enemigo ? reparoDe(pieza, this.enemigo, this.piezas()!) : null;
  }

  /** Las habilidades o pasivas puestas: las del enemigo o las que concede el arma. */
  protected puestas(cual: 'habilidades' | 'pasivas'): Json[] {
    return this.tipo === 'weapons' ? this.arma[cual] : this.enemigo![cual];
  }

  private ponerPuestas(cual: 'habilidades' | 'pasivas', lista: Json[]) {
    if (this.tipo === 'weapons') this.arma[cual] = lista;
    else this.enemigo![cual] = lista;
  }

  protected abrirBuscador(cual: 'habilidades' | 'pasivas') {
    const familias: string[] = !this.enemigo ? []
      : this.piezas()!.tipos.find((t) => t['nombre'] === this.enemigo!.tipo)?.['familiasQuePide'] ?? [];
    // Arranca en la familia que pide el tipo cuando pide una sola, como en la app.
    this.filtro = { texto: '', familia: familias.length === 1 ? familias[0] : '', nivel: null, soloLoQueEncaja: false };
    this.buscando.set(cual);
  }

  protected familiasDelBuscador(): string[] {
    const cual = this.buscando();
    if (!cual) return [];
    return [...new Set(this.piezas()![cual].map((x) => `${x['tipo']}`))].sort();
  }

  /** Lo que encaja arriba; dentro, por nivel y nombre. Lo ya puesto no sale. */
  protected resultados(): { pieza: Json; reparo: string | null }[] {
    const cual = this.buscando();
    if (!cual) return [];
    const puestas = new Set(this.puestas(cual).map((x) => x['nombre']));
    const texto = this.filtro.texto.trim().toLowerCase();
    return this.piezas()![cual]
      .filter((x) => !puestas.has(x['nombre']))
      .filter((x) => !this.filtro.familia || x['tipo'] === this.filtro.familia)
      .filter((x) => this.filtro.nivel == null || x['nivel'] === this.filtro.nivel)
      .filter((x) => !texto || `${x['nombre']} ${x['descripcion'] ?? ''}`.toLowerCase().includes(texto))
      .map((pieza) => ({ pieza, reparo: this.reparo(pieza) }))
      .filter((x) => !this.filtro.soloLoQueEncaja || !x.reparo)
      .sort((a, b) =>
        (a.reparo ? 1 : 0) - (b.reparo ? 1 : 0)
        || (a.pieza['nivel'] ?? 0) - (b.pieza['nivel'] ?? 0)
        || `${a.pieza['nombre']}`.localeCompare(`${b.pieza['nombre']}`));
  }

  protected anadirPieza(pieza: Json) {
    const cual = this.buscando()!;
    this.ponerPuestas(cual, [...this.puestas(cual), pieza]);
  }

  // Crear una pasiva o habilidad sin salir del arma, como alCrear en la app:
  // se guarda en tu copia como cualquier otra y queda puesta en el arma.

  protected readonly creandoPieza = signal<'pasivas' | 'habilidades' | null>(null);
  private piezaCreada: Json | null = null;

  protected tipoDePieza(cual: 'pasivas' | 'habilidades'): TipoEditable {
    return cual === 'pasivas' ? 'passives' : 'abilities';
  }

  protected crearPieza(cual: 'pasivas' | 'habilidades') {
    this.piezaCreada = null;
    this.creandoPieza.set(cual);
  }

  protected alCrearPieza(guardada: CopiaLeida) {
    const cual = this.creandoPieza();
    this.creandoPieza.set(null);
    this.copia = guardada.creaciones;
    this.copiaCambiada.emit(guardada);
    if (this.oficiales) this.piezas.set(piezasConLasTuyas(this.oficiales, this.copia));
    const pieza = this.piezaCreada;
    this.piezaCreada = null;
    if (!cual || !pieza) return;
    const sin = this.puestas(cual).filter((x) => x['nombre'] !== pieza['nombre']);
    this.ponerPuestas(cual, [...sin, pieza]);
  }

  protected alTenerPieza(pieza: Json) {
    this.piezaCreada = pieza;
  }

  protected quitarPieza(cual: 'habilidades' | 'pasivas', i: number) {
    this.ponerPuestas(cual, this.puestas(cual).filter((_, j) => j !== i));
  }

  // ─── Campañas ───

  /** La franja que coincide con el nivel puesto, «mano» si es otro rango o «» sin indicar. */
  protected franjaDeNivel(): string {
    const n = this.campana.nivel;
    if (!n) return '';
    return FRANJAS_DE_NIVEL.find((x) => x.desde === n.desde && x.hasta === n.hasta)?.nombre ?? 'mano';
  }

  protected elegirFranja(valor: string) {
    const franja = FRANJAS_DE_NIVEL.find((x) => x.nombre === valor);
    if (franja) this.campana.nivel = { desde: franja.desde, hasta: franja.hasta };
    else if (valor === 'mano') this.campana.nivel = this.campana.nivel ?? { desde: 1, hasta: 3 };
    else this.campana.nivel = null;
  }

  protected anadirEtiqueta() {
    const t = this.etiquetaNueva.trim();
    if (t && !this.campana.tags.includes(t)) this.campana.tags = [...this.campana.tags, t];
    this.etiquetaNueva = '';
  }

  protected quitarEtiqueta(t: string) {
    this.campana.tags = this.campana.tags.filter((x) => x !== t);
  }

  protected anadirEnCampana(cual: 'sections' | 'encounters' | 'npcs' | 'possibleEndings') {
    const c = this.campana;
    switch (cual) {
      case 'sections':
        c.sections = [...c.sections, { id: idNuevo(), title: '', content: '' }];
        break;
      case 'encounters':
        c.encounters = [...c.encounters, {
          id: idNuevo(), name: '', location: '', description: '', objectives: '', rewards: '', enemigos: '', aliados: '',
        }];
        break;
      case 'npcs':
        c.npcs = [...c.npcs, { id: idNuevo(), name: '', role: '', description: '', notes: '' }];
        break;
      case 'possibleEndings':
        c.possibleEndings = [...c.possibleEndings, ''];
        break;
    }
  }

  protected quitarDeCampana(cual: 'sections' | 'encounters' | 'npcs' | 'possibleEndings', i: number) {
    (this.campana[cual] as unknown[]) = (this.campana[cual] as unknown[]).filter((_, j) => j !== i);
  }

  protected moverEnCampana(cual: 'sections' | 'encounters', i: number, paso: -1 | 1) {
    (this.campana[cual] as unknown[]) = mover(this.campana[cual] as unknown[], i, paso);
  }

  /** Los finales son textos sueltos: se editan por posición para no perder el foco al escribir. */
  protected cambiarFinal(i: number, v: string) {
    this.campana.possibleEndings[i] = v;
  }

  /** Los nombres de tus pasivas o habilidades, para lo que concede un arma de enemigo. */
  protected nombresDe(tipo: 'passives' | 'abilities'): string[] {
    return (this.copia[tipo] ?? []).map((x) => `${x['nombre']}`);
  }

  // ─── Lo que hace para el motor (el editor de efectos) ───

  /** Las recetas del editor de efectos; se cargan la primera vez que se abre. */
  protected readonly recetas = signal<DatosDeRecetas | null>(null);
  /** Los «Qué hace» que se han tocado, por ranura. Lo que no se toca se queda como estaba. */
  private efectosEditados: Record<string, Json[]> = {};
  protected readonly ranuraAbierta = signal<{ clave: string; titulo: string } | null>(null);
  protected readonly cargandoEfectos = signal(false);

  /** Dónde se declara lo que hace, con el mismo título que el botón de la app. */
  protected ranuras(): { clave: string; titulo: string }[] {
    switch (this.tipo) {
      case 'races':
      case 'subrazas':
      case 'classes':
        return [{ clave: 'pasiva', titulo: 'Lo que hace su pasiva' }];
      case 'subclasses':
        return this.huecos().map((h) => ({ clave: h.hueco, titulo: `Qué hace · ${h.nombre}` }));
      case 'accessories':
        return [{ clave: 'efecto', titulo: 'Lo que hace el accesorio' }];
      case 'weapons':
        return [{ clave: 'efectos', titulo: 'Lo que mejora el arma (además de lo de arriba)' }];
      case 'conditions':
        return [{ clave: 'efecto', titulo: 'Lo que hace mientras la lleves' }];
      case 'abilities':
        return [{ clave: 'efecto', titulo: `Qué hace · ${this.habilidad.nombre || 'la habilidad'}` }];
      case 'passives':
        return [{ clave: 'efecto', titulo: `Qué hace · ${this.pasiva.nombre || 'la pasiva'}` }];
      case 'enemyWeapons':
        return [{ clave: 'efectos', titulo: 'Lo que mejora por llevarla' }];
      default:
        return [];
    }
  }

  /** Lo declarado en una ranura: lo tocado aquí o, si no, lo que traía. */
  protected efectosDe(clave: string): Json[] {
    if (clave in this.efectosEditados) return this.efectosEditados[clave];
    const i = this.item;
    if (!i) return [];
    switch (this.tipo) {
      case 'races':
      case 'classes':
        return i['efectosDeLaPasiva'] ?? [];
      case 'subrazas':
        return i['subraza']?.['efectosDeLaPasiva'] ?? [];
      case 'subclasses':
        return i['subclass']?.['efectos']?.[clave] ?? [];
      case 'weapons':
        return ((i['efectos'] ?? []) as Json[]).filter((e) => !esMejoraDelArma(e));
      case 'enemyWeapons':
        return i['efectos'] ?? [];
      default:
        return i['efecto'] ?? [];
    }
  }

  /** Lo declarado en palabras, una línea por pieza. */
  protected lineasDe(clave: string): string[] {
    return this.efectosDe(clave).map((e) => efectosEnPalabras([e]) || `${e['tipo']}`);
  }

  protected async abrirEfectos(ranura: { clave: string; titulo: string }) {
    if (!this.recetas()) {
      this.cargandoEfectos.set(true);
      try {
        const datos = (await import('../../data/game/effect-recipes.json')).default as unknown as DatosDeRecetas;
        // Sin requisitos si los datos vienen de una app anterior al motor de la 5ª Temporada.
        datos.requisitos ??= [];
        this.recetas.set(datos);
      } catch {
        this.error.set('No se pudo abrir el editor de efectos. Prueba otra vez.');
        return;
      } finally {
        this.cargandoEfectos.set(false);
      }
    }
    this.ranuraAbierta.set(ranura);
  }

  protected alCerrarEfectos(clave: string, efectos: Json[]) {
    this.efectosEditados = { ...this.efectosEditados, [clave]: efectos };
    this.ranuraAbierta.set(null);
  }

  /** La creación con lo tocado en el editor de efectos puesto en su sitio, como lo guarda la app. */
  private conEfectos(j: Json): Json {
    return conEfectosEditados(this.tipo, j, this.efectosEditados, huecosEnUso(this.subclase.dosManos));
  }

  // ─── Armas ───

  protected claseDeArma() {
    return claseDeArma(this.arma.tipo);
  }

  protected rarezaDeArma() {
    return rarezaDeArma(this.arma.rareza);
  }

  protected loQueLleva(): string {
    return loQueLleva(this.arma);
  }

  /** Al cambiar de clase de arma, lo de esa clase: su dado y sus manos. */
  protected cambiarClaseDeArma(tipo: string) {
    const clase = claseDeArma(tipo);
    this.arma.tipo = clase.tipo;
    if (!this.editando) {
      this.arma.dado = clase.dado ?? this.arma.dado;
      this.arma.dosManos = clase.dosManos;
      this.arma.ataques = clase.ataques;
    }
  }

  protected cambiarRarezaDeArma(valor: string) {
    this.arma.rareza = valor;
    this.arma.precio = rarezaDeArma(valor).precioMin;
  }

  protected alternarPropiedad(valor: string) {
    const p = this.arma.propiedades;
    this.arma.propiedades = p.includes(valor) ? p.filter((x) => x !== valor) : [...p, valor];
  }

  /** Un elemento que aún no lleve: dos trozos del mismo serían un dado partido en dos. */
  protected anadirElemento() {
    const usados = new Set(this.arma.extras.map((e) => e.element));
    const libre = REGLAS.elementos.find((e) => !usados.has(e.valor)) ?? REGLAS.elementos[0];
    this.arma.extras = [...this.arma.extras, { die: 4, element: libre.valor, attacks: 1 }];
  }

  protected quitarElemento(i: number) {
    this.arma.extras = this.arma.extras.filter((_, j) => j !== i);
  }

  // ─── Guardar ───

  /** La creación como quedaría, en el json de la app. */
  private comoQueda(): Json {
    const j = this.conEfectos(this.sinEfectos());
    let url = this.imagenEditada();
    // Un retrato subido es suyo: no se cambia por uno del tipo al cambiarle el tipo.
    const antes = imagenDe(this.tipo, this.item);
    if (url === undefined && this.tipo === 'enemies' && antes?.startsWith('http')) url = antes;
    return url === undefined ? j : conImagen(this.tipo, j, url, this.piezas());
  }

  // ─── Imagen ───

  /** La imagen puesta aquí; undefined mientras no se toque, null si se quitó. */
  protected readonly imagenEditada = signal<string | null | undefined>(undefined);
  protected readonly subiendoImagen = signal(false);

  protected hueco() {
    const h = IMAGEN_DE[this.tipo];
    return h ? { ...h, formato: FORMATOS_DE_IMAGEN[h.formato] } : null;
  }

  protected imagen(): string | null {
    const editada = this.imagenEditada();
    return editada !== undefined ? editada : imagenDe(this.tipo, this.item);
  }

  protected async elegirImagen(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const archivo = input.files?.[0];
    input.value = '';
    const hueco = this.hueco();
    if (!archivo || !hueco) return;
    this.subiendoImagen.set(true);
    this.error.set('');
    try {
      this.imagenEditada.set(await this.copias.subirImagen(archivo, hueco.formato));
    } catch (e) {
      this.error.set(e instanceof ImagenNoValida ? e.message : 'No se ha podido poner la imagen. Prueba otra vez.');
    } finally {
      this.subiendoImagen.set(false);
    }
  }

  private sinEfectos(): Json {
    switch (this.tipo) {
      case 'campaigns': return campanaDesdeForm(this.campana, this.item);
      case 'enemies': return enemigoDesdeForm(this.enemigo!, this.piezas()!, this.item);
      case 'classes': return claseDesdeForm(this.clase, this.item);
      case 'subclasses': return subclaseDesdeForm(this.subclase, this.padreEsMagica(), this.item);
      case 'races': return razaDesdeForm(this.raza, this.item);
      case 'subrazas': return subrazaDesdeForm(this.subraza, this.item);
      case 'accessories': return accesorioDesdeForm(this.accesorio, this.item);
      case 'weapons': return armaDesdeForm(this.arma, this.item);
      case 'conditions': return condicionDesdeForm(this.condicion, this.item);
      case 'abilities': return habilidadDesdeForm(this.habilidad, this.item);
      case 'passives': return pasivaDesdeForm(this.pasiva, this.item);
      case 'enemyWeapons': return armaDeEnemigoDesdeForm(this.armaDeEnemigo, this.copia, this.item);
      case 'enemyTypes': return tipoDeEnemigoDesdeForm(this.tipoDeEnemigo, this.item);
    }
  }

  /** Lo que falta para poder guardar, o vacío. */
  private queFalta(j: Json): string {
    const t = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
    // Lo que hace lo oficial se busca por su nombre: una tuya que se llame igual se guardaría sin lo suyo.
    const delJuego = (nombre: string, oficiales: string[], que: string) =>
      oficiales.some((o) => o.toLowerCase() === nombre.toLowerCase()) ? `«${nombre}» ya es ${que} del juego: ponle otro nombre.` : '';
    switch (this.tipo) {
      case 'campaigns':
        return t(j['name']) ? '' : 'El nombre de la campaña no puede estar vacío.';
      case 'enemies':
        if (!t(j['nombre'])) return 'Ponle un nombre al enemigo.';
        if (!j['arma']) return 'Elige un arma: de ella depende lo demás.';
        return '';
      case 'classes':
        if (!t(j['nombre'])) return 'Ponle un nombre.';
        if (!t(j['rol'])) return 'Falta el rol.';
        if (!t(j['definicion'])) return 'Falta la definición.';
        if (!t(j['pasiva'])) return 'Falta la habilidad pasiva.';
        if (!t(j['hb1']) || !t(j['hb2'])) return 'Faltan las dos habilidades básicas.';
        return '';
      case 'subclasses': {
        const s = j['subclass'];
        if (!j['parentClassName']) return 'Elige la clase a la que pertenece.';
        if (!t(s['nombre'])) return 'Ponle un nombre.';
        const oficial = delJuego(t(s['nombre']), REGLAS.subclasesOficiales, 'una subclase');
        if (oficial) return oficial;
        const faltan = HUECOS.filter((h) => h.obligatoria && !t(this.subclase.huecos[h.hueco].texto));
        if (faltan.length) return `Falta ${faltan.map((h) => h.nombre).join(', ')}.`;
        return '';
      }
      case 'races':
        if (!t(j['nombre'])) return 'Ponle un nombre.';
        if (!t(j['definicion'])) return 'Falta la definición.';
        if (!t(j['pasiva'])) return 'Falta la habilidad pasiva.';
        return '';
      case 'subrazas':
        if (!j['parentRaceName']) return 'Elige la raza a la que pertenece.';
        if (!t(j['subraza']['nombre'])) return 'Ponle un nombre.';
        if (!t(j['subraza']['definicion'])) return 'Falta la definición.';
        if (!t(j['subraza']['pasiva'])) return 'Falta la pasiva.';
        return '';
      case 'accessories':
        if (!t(j['nombre'])) return 'Ponle un nombre.';
        {
          const oficial = delJuego(t(j['nombre']), REGLAS.accesoriosOficiales, 'un accesorio');
          if (oficial) return oficial;
        }
        if (!t(j['descripcion'])) return 'Falta la descripción.';
        return '';
      case 'weapons':
        if (!t(j['nombre'])) return 'Ponle un nombre.';
        if (!(j['dado'] >= 2)) return 'El dado tiene que tener al menos 2 caras.';
        return '';
      case 'conditions': {
        const nombre = t(j['name']);
        if (!nombre) return 'Ponle un nombre.';
        const eraEsa = this.item && `${this.item['name']}`.toLowerCase() === nombre.toLowerCase();
        // Si se llamara igual que una del juego, el motor leería la oficial y esta no haría nada.
        if (esCondicionOficial(nombre) && !eraEsa) return `«${nombre}» ya es una condición del juego.`;
        if (!t(j['description'])) return 'Falta qué le pasa a quien la lleva.';
        return '';
      }
      // Las piezas de enemigo solo piden el nombre, que es por donde se reconocen (como en la app).
      case 'abilities':
        return t(j['nombre']) ? delJuego(t(j['nombre']), REGLAS.habilidadesOficiales, 'una habilidad')
          : 'Le falta el nombre, que es por donde se le reconoce.';
      case 'passives':
        return t(j['nombre']) ? delJuego(t(j['nombre']), REGLAS.pasivasOficiales, 'una pasiva')
          : 'Le falta el nombre, que es por donde se le reconoce.';
      case 'enemyWeapons':
      case 'enemyTypes':
        return t(j['nombre']) ? '' : 'Le falta el nombre, que es por donde se le reconoce.';
    }
  }

  async guardar() {
    if (this.tipo === 'enemies' && !this.piezas()) return;
    const nueva = this.comoQueda();
    const falta = this.queFalta(nueva);
    if (falta) {
      this.error.set(falta);
      return;
    }
    const claveAnterior = this.item ? claveDe(this.tipo, this.item) : null;
    const premium = this.social.isPremium();

    this.error.set('');
    this.guardando.set(true);
    try {
      const guardada = await this.copias.cambiar((copia) => {
        // El límite se mira sobre la copia de ahora, no la de cuando se abrió.
        if (!claveAnterior && !puedeCrear(copia, this.tipo, premium)) {
          throw new Error(avisoDeLimite(this.tipo));
        }
        return guardarEn(copia, this.tipo, nueva, claveAnterior);
      });
      this.creada.emit(nueva);
      this.saved.emit(guardada);
    } catch (e: any) {
      this.error.set(e?.message ?? 'No se pudo guardar.');
    } finally {
      this.guardando.set(false);
    }
  }
}
