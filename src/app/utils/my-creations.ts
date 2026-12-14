// Crear desde la web lo mismo que se crea en la app.
//
// Lo creado vive en la copia de la nube (creator_backups), la misma que
// sincroniza la app: cada tipo es una lista con el json que guarda el móvil.
// Aquí se arma ese json desde los formularios, igual que lo arman los
// creadores de la app, para que al sincronizar el móvil lo lea tal cual.
//
// Lo que la web aún no sabe editar (los efectos para el motor, las pasivas y
// habilidades de un arma, las imágenes) no se pierde: al editar se parte de
// lo que ya había y solo se cambia lo del formulario.

import { REGLAS } from '../data/creation-rules.data';
import { MAGIC_CLASSES, MARTIAL_CLASSES } from '../data/catalog.data';
import type { FormatoDeImagen } from './creator-image';

export type Json = Record<string, any>;
export type Copia = Record<string, Json[]>;

/** Los tipos que se pueden crear desde la web, con su clave en la copia. */
export type TipoEditable =
  | 'races' | 'subrazas' | 'accessories' | 'weapons' | 'conditions'
  | 'abilities' | 'passives' | 'enemyWeapons' | 'enemyTypes' | 'classes' | 'subclasses'
  | 'enemies' | 'campaigns';

export const TIPOS_EDITABLES: { tipo: TipoEditable; nombre: string; plural: string; icono: string }[] = [
  { tipo: 'classes', nombre: 'clase', plural: 'Clases', icono: '🎯' },
  { tipo: 'subclasses', nombre: 'subclase', plural: 'Subclases', icono: '⚡' },
  { tipo: 'races', nombre: 'raza', plural: 'Razas', icono: '🌍' },
  { tipo: 'subrazas', nombre: 'subraza', plural: 'Subrazas', icono: '🧬' },
  { tipo: 'accessories', nombre: 'accesorio', plural: 'Accesorios', icono: '💍' },
  { tipo: 'weapons', nombre: 'arma', plural: 'Armas', icono: '⚔️' },
  { tipo: 'conditions', nombre: 'condición', plural: 'Condiciones', icono: '🌀' },
  { tipo: 'abilities', nombre: 'habilidad', plural: 'Habilidades', icono: '✨' },
  { tipo: 'passives', nombre: 'pasiva', plural: 'Pasivas', icono: '🔮' },
  { tipo: 'enemyWeapons', nombre: 'arma de enemigo', plural: 'Armas de enemigo', icono: '🗡️' },
  { tipo: 'enemyTypes', nombre: 'tipo de enemigo', plural: 'Tipos de enemigo', icono: '🐉' },
  { tipo: 'enemies', nombre: 'enemigo', plural: 'Enemigos', icono: '👹' },
  { tipo: 'campaigns', nombre: 'campaña', plural: 'Campañas', icono: '📜' },
];

/** Todo lo que puede llevar la copia, en el orden en que se enseña. */
export const TIPOS_DE_LA_COPIA: { tipo: string; plural: string; icono: string }[] = [
  ...TIPOS_EDITABLES,
];

export function esEditable(tipo: string): tipo is TipoEditable {
  return TIPOS_EDITABLES.some((t) => t.tipo === tipo);
}

/**
 * Lo que identifica a una creación dentro de su tipo. Es la misma clave que
 * usa la app al sincronizar (claveDe, en creations_merge.dart): si no
 * coincidiera, una creación editada aquí parecería otra distinta.
 */
export function claveDe(tipo: string, item: Json): string {
  switch (tipo) {
    case 'subclasses':
      return `${item['parentClassName']}/${item['subclass']?.['nombre']}`;
    case 'subrazas':
      return `${item['parentRaceName']}/${item['subraza']?.['nombre']}`;
    case 'campaigns':
      return `${item['id'] ?? item['name']}`;
    default:
      return `${item['nombre'] ?? item['name']}`;
  }
}

/** El nombre con el que se enseña. */
export function nombreDe(tipo: string, item: Json): string {
  if (tipo === 'subrazas') return `${item['subraza']?.['nombre'] ?? ''}`;
  if (tipo === 'subclasses') return `${item['subclass']?.['nombre'] ?? ''}`;
  return `${item['nombre'] ?? item['name'] ?? ''}`;
}

export function cuantas(copia: Copia): number {
  // «descargas» apunta de dónde vino lo añadido de la Comunidad: no son creaciones.
  return Object.entries(copia).reduce((n, [tipo, l]) => (tipo === 'descargas' ? n : n + l.length), 0);
}

/**
 * Cuántas se pueden tener sin Premium, como en la app: una de cada tipo de
 * los de «Crear Contenido» y diez enemigos guardados (FeatureAccess.maxEnemies).
 * Las armas y los tipos de enemigo se hacen en el Generador (modo Completa),
 * que no tiene límite.
 */
const LIMITE_GRATIS: Partial<Record<TipoEditable, number>> = {
  races: 1, subrazas: 1, classes: 1, subclasses: 1, accessories: 1, weapons: 1, abilities: 1, passives: 1,
  conditions: 1, enemies: 10,
};

/** El tope sin Premium de ese tipo, o null si no tiene. */
export function limiteGratis(tipo: TipoEditable): number | null {
  return LIMITE_GRATIS[tipo] ?? null;
}

/** Si se puede crear otra de ese tipo: con Premium, siempre; sin él, hasta su tope. */
export function puedeCrear(copia: Copia, tipo: TipoEditable, premium: boolean): boolean {
  const tope = limiteGratis(tipo);
  return premium || tope == null || (copia[tipo]?.length ?? 0) < tope;
}

/** Lo que se dice cuando se llega al tope sin Premium. */
export function avisoDeLimite(tipo: TipoEditable): string {
  const tope = limiteGratis(tipo) ?? 0;
  const t = TIPOS_EDITABLES.find((x) => x.tipo === tipo);
  const cuantas = tope === 1 ? 'una de cada tipo' : `hasta ${tope} ${t?.plural.toLowerCase() ?? ''}`;
  return `Sin Premium puedes tener ${cuantas}. Con Premium no hay tope.`;
}

/**
 * La copia con [item] guardado: sustituye al que tenía [claveAnterior] o, si
 * es nuevo, se añade al final. Falla si ya hay otro con el mismo nombre.
 *
 * Renombrar una raza o una clase lleva sus subrazas o subclases al nombre
 * nuevo, igual que en la app (updateCustomRace, updateCustomClass): si no, se
 * quedarían colgando de algo que no existe.
 */
export function guardarEn(copia: Copia, tipo: TipoEditable, item: Json, claveAnterior: string | null): Copia {
  const lista = [...(copia[tipo] ?? [])];
  const clave = claveDe(tipo, item);
  const donde = claveAnterior == null ? -1 : lista.findIndex((x) => claveDe(tipo, x) === claveAnterior);

  if (claveAnterior != null && donde === -1) {
    throw new Error('Ya no está: la han borrado desde otro sitio. Vuelve a abrir la lista.');
  }
  if (lista.some((x, i) => i !== donde && claveDe(tipo, x) === clave)) {
    throw new Error(`Ya tienes una ${nombreDelTipo(tipo)} que se llama «${nombreDe(tipo, item)}».`);
  }

  if (donde === -1) lista.push(item);
  else lista[donde] = item;
  const nueva: Copia = { ...copia, [tipo]: lista };

  if (tipo === 'races' && claveAnterior != null && claveAnterior !== clave) {
    nueva['subrazas'] = (copia['subrazas'] ?? []).map((s) =>
      s['parentRaceName'] === claveAnterior ? { ...s, parentRaceName: clave } : s,
    );
  }
  // Y una clase, las suyas (updateCustomClass).
  if (tipo === 'classes' && claveAnterior != null && claveAnterior !== clave) {
    nueva['subclasses'] = (copia['subclasses'] ?? []).map((s) =>
      s['parentClassName'] === claveAnterior ? { ...s, parentClassName: clave } : s,
    );
  }
  return nueva;
}

/** La copia sin la creación de esa clave. */
export function borrarDe(copia: Copia, tipo: string, clave: string): Copia {
  return { ...copia, [tipo]: (copia[tipo] ?? []).filter((x) => claveDe(tipo, x) !== clave) };
}

function nombreDelTipo(tipo: TipoEditable): string {
  return TIPOS_EDITABLES.find((t) => t.tipo === tipo)?.nombre ?? 'creación';
}

/** Quita lo vacío, como hacen los toJson de la app con sus `if (...)`. */
function sinVacios(j: Json): Json {
  const out: Json = {};
  for (const [k, v] of Object.entries(j)) {
    if (v === undefined || v === null) continue;
    if (Array.isArray(v) && v.length === 0) continue;
    out[k] = v;
  }
  return out;
}

const texto = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

// ─────────────────────────────────────────────────────────────── RAZAS

export interface FormRaza {
  nombre: string;
  definicion: string;
  pasiva: string;
  tamano: string;
  velocidad: number;
  /** El atributo que sube (+1) y el que baja (-1), o null. */
  mas: string | null;
  menos: string | null;
  color: number | null;
  /** El punto de código del icono, o null para el de siempre. */
  icono: number | null;
}

/** «+1 FUE», «-1 DES»: lo que la app guarda como rasgos. */
function rasgosDe(mas: string | null, menos: string | null): string[] {
  return [...(mas ? [`+1 ${mas}`] : []), ...(menos ? [`-1 ${menos}`] : [])];
}

function masYMenos(rasgos: unknown): { mas: string | null; menos: string | null } {
  const lista = Array.isArray(rasgos) ? rasgos.map(String) : [];
  return {
    mas: lista.find((r) => r.startsWith('+1 '))?.slice(3) ?? null,
    menos: lista.find((r) => r.startsWith('-1 '))?.slice(3) ?? null,
  };
}

export function formDeRaza(r?: Json | null): FormRaza {
  const estandar = Array.isArray(r?.['subrazas']) ? r!['subrazas'][0] : null;
  return {
    nombre: r?.['nombre'] ?? '',
    definicion: r?.['definicion'] ?? '',
    pasiva: r?.['pasiva'] ?? '',
    tamano: r?.['tamano'] ?? 'mediano',
    velocidad: r?.['velocidad'] ?? 30,
    ...masYMenos(estandar?.['rasgos']),
    color: r?.['colorValue'] ?? null,
    icono: r?.['iconCodePoint'] ?? null,
  };
}

/**
 * La raza como la guarda la app (race_creator_screen): la primera subraza es
 * la estándar, que es la raza misma con sus rasgos, y las demás que trajera
 * se conservan.
 */
export function razaDesdeForm(f: FormRaza, anterior?: Json | null): Json {
  const nombre = texto(f.nombre);
  const definicion = texto(f.definicion);
  const pasiva = texto(f.pasiva);
  const efectos = anterior?.['efectosDeLaPasiva'];
  const otras = Array.isArray(anterior?.['subrazas']) ? anterior!['subrazas'].slice(1) : [];
  return sinVacios({
    ...anterior,
    nombre,
    definicion,
    pasiva,
    velocidad: f.velocidad,
    tamano: f.tamano,
    subrazas: [
      // rasgos va siempre, aunque esté vacío: Subraza.toJson lo escribe así.
      { ...sinVacios({ nombre, definicion, pasiva, efectosDeLaPasiva: efectos }), rasgos: rasgosDe(f.mas, f.menos) },
      ...otras,
    ],
    iconCodePoint: f.icono,
    colorValue: f.color,
  });
}

// ──────────────────────────────────────────────────────────── SUBRAZAS

export interface FormSubraza {
  padre: string;
  nombre: string;
  definicion: string;
  pasiva: string;
  mas: string | null;
  menos: string | null;
  /** Lo que cambia de la raza padre; null es heredarlo. */
  velocidad: number | null;
  tamano: string | null;
}

export function formDeSubraza(e?: Json | null): FormSubraza {
  const s = e?.['subraza'] ?? {};
  return {
    padre: e?.['parentRaceName'] ?? '',
    nombre: s['nombre'] ?? '',
    definicion: s['definicion'] ?? '',
    pasiva: s['pasiva'] ?? '',
    ...masYMenos(s['rasgos']),
    velocidad: s['velocidad'] ?? null,
    tamano: s['tamano'] ?? null,
  };
}

/** La entrada como la guarda la app: `{parentRaceName, subraza}`. */
export function subrazaDesdeForm(f: FormSubraza, anterior?: Json | null): Json {
  const antes = anterior?.['subraza'] ?? {};
  const subraza = sinVacios({
    ...antes,
    nombre: texto(f.nombre),
    definicion: texto(f.definicion),
    pasiva: texto(f.pasiva),
    rasgos: rasgosDe(f.mas, f.menos),
    velocidad: f.velocidad,
    tamano: f.tamano,
  });
  // rasgos va siempre, aunque esté vacío: la app lo escribe así.
  subraza['rasgos'] = rasgosDe(f.mas, f.menos);
  return { parentRaceName: f.padre, subraza };
}

// ────────────────────────────────────────────────────────── ACCESORIOS

export interface FormAccesorio {
  nombre: string;
  descripcion: string;
  rareza: string;
  precio: number;
  coste: string;
  limite: string;
}

export function formDeAccesorio(a?: Json | null): FormAccesorio {
  return {
    nombre: a?.['nombre'] ?? '',
    descripcion: a?.['descripcion'] ?? '',
    rareza: a?.['rareza'] ?? 'comun',
    precio: a?.['precio'] ?? 0,
    coste: a?.['coste'] ?? '',
    limite: a?.['limite'] ?? 'none',
  };
}

export function accesorioDesdeForm(f: FormAccesorio, anterior?: Json | null): Json {
  const j = sinVacios({
    ...anterior,
    nombre: texto(f.nombre),
    descripcion: texto(f.descripcion),
    rareza: f.rareza,
    precio: Math.max(0, Math.round(Number(f.precio) || 0)),
    coste: f.coste || null,
    limite: f.limite === 'none' ? null : f.limite,
  });
  // El precio va siempre, también a cero: la app lo escribe así.
  j['precio'] = Math.max(0, Math.round(Number(f.precio) || 0));
  return j;
}

// ─────────────────────────────────────────────────────────────── ARMAS

export interface DanoExtra {
  die: number;
  element: string;
  attacks: number;
}

export interface FormArma {
  nombre: string;
  tipo: string;
  dado: number;
  ataques: number;
  dosManos: boolean;
  rareza: string;
  precio: number;
  propiedades: string[];
  /** Lo que suma mientras la llevas: «+1 a impactar», «+1 al daño». */
  alAtaque: number;
  alDano: number;
  extras: DanoExtra[];
  /** Lo que concede por llevarla: pasivas y habilidades enteras, como las guarda la app. */
  pasivas: Json[];
  habilidades: Json[];
}

/** La mejora de quien la usa que guardan las del catálogo («+1 a impactar»). */
export function esMejoraDelArma(e: Json): boolean {
  return e?.['tipo'] === 'MejoraAtaque' && e?.['aQuien'] === 'quienLaUsa';
}

export function claseDeArma(tipo: string) {
  return REGLAS.clasesDeArma.find((c) => c.tipo === tipo) ?? REGLAS.clasesDeArma[0];
}

export function rarezaDeArma(valor: string) {
  return REGLAS.rarezasDeArma.find((r) => r.valor === valor) ?? REGLAS.rarezasDeArma[0];
}

export function formDeArma(a?: Json | null): FormArma {
  const clase = claseDeArma(a?.['tipo'] ?? REGLAS.clasesDeArma[0].tipo);
  const mejora = ((a?.['efectos'] ?? []) as Json[]).find(esMejoraDelArma);
  // Una básica no se vende: se edita como la primera que sí.
  const rareza = !a?.['rareza'] || a['rareza'] === 'basica' ? 'comun' : a['rareza'];
  return {
    nombre: a?.['nombre'] ?? '',
    tipo: clase.tipo,
    dado: a?.['dado'] ?? clase.dado ?? 6,
    ataques: a?.['ataques'] ?? 1,
    dosManos: a?.['dosManos'] ?? clase.dosManos,
    rareza,
    precio: a?.['precio'] ?? rarezaDeArma(rareza).precioMin,
    propiedades: [...(a?.['propiedades'] ?? [])],
    alAtaque: mejora?.['sumaAlAtaque'] ?? 0,
    alDano: mejora?.['sumaAlDano'] ?? 0,
    extras: ((a?.['danoExtra'] ?? []) as Json[]).map((d) => ({
      die: d['die'] ?? 4,
      element: d['element'] ?? REGLAS.elementos[0].valor,
      attacks: d['attacks'] ?? 1,
    })),
    pasivas: [...(a?.['pasivas'] ?? [])],
    habilidades: [...(a?.['habilidades'] ?? [])],
  };
}

/** El arma como la guarda la app (ArmaPrincipal.toJson). */
export function armaDesdeForm(f: FormArma, anterior?: Json | null): Json {
  const clase = claseDeArma(f.tipo);
  const rareza = rarezaDeArma(f.rareza);
  const entero = (n: unknown, def: number) => Math.round(Number(n)) || def;

  // Los números del arma van en su mejora; el resto de efectos se quedan.
  const otros = ((anterior?.['efectos'] ?? []) as Json[]).filter((e) => !esMejoraDelArma(e));
  const antes = ((anterior?.['efectos'] ?? []) as Json[]).find(esMejoraDelArma) ?? {};
  const mejora = sinVacios({
    ...antes,
    tipo: 'MejoraAtaque',
    aQuien: 'quienLaUsa',
    sumaAlAtaque: entero(f.alAtaque, 0) || null,
    sumaAlDano: entero(f.alDano, 0) || null,
  });
  const sumaAlgo = Object.keys(mejora).some((k) => k !== 'tipo' && k !== 'aQuien');

  const j = sinVacios({
    ...anterior,
    tipo: clase.tipo,
    nombre: texto(f.nombre),
    dado: entero(f.dado, 6),
    ataques: Math.max(1, entero(f.ataques, 1)),
    modificador: clase.modificador,
    dosManos: !!f.dosManos,
    propiedades: f.propiedades.length ? [...f.propiedades] : null,
    danoExtra: rareza.elemento && f.extras.length
      ? f.extras.map((d) => sinVacios({ die: d.die, element: d.element, attacks: d.attacks === 1 ? null : d.attacks }))
      : null,
    efectos: [...(sumaAlgo ? [mejora] : []), ...otros],
    pasivas: [...(f.pasivas ?? [])],
    habilidades: [...(f.habilidades ?? [])],
    rareza: rareza.valor,
    precio: Math.max(0, entero(f.precio, 0)) || null,
  });
  return j;
}

/** Lo que se le puede poner a un arma así, dicho como en la app. */
export function loQueLleva(f: FormArma): string {
  const r = rarezaDeArma(f.rareza).loQueLleva;
  if (f.dosManos) return r.dosManos;
  return claseDeArma(f.tipo).secundaria ? r.secundaria : r.unaMano;
}

// ────────────────────────────────────────────────────────── CONDICIONES

export interface FormCondicion {
  name: string;
  description: string;
  type: string;
  duration: string;
  save: string | null;
  exitCondition: string;
  color: number;
  /** El punto de código del icono, como lo guarda la app. */
  icono: number;
  mecanica: MecanicaDeCondicion;
}

/**
 * «Lo que solo puede hacer una condición» (MecanicaDeCondicion en la app):
 * lo que el motor le aplica solo a quien la lleva.
 */
export interface MecanicaDeCondicion {
  /** El dado del daño por turno, o null si no hace daño. */
  dado: number | null;
  momento: 'start' | 'end';
  escudoAlEmpezar: number;
  margenAlRecibir: number;
  margenAlAtacar: number;
  sumaALasSalvaciones: number;
  teAtacanConVentaja: boolean;
  desventajaEnTodo: boolean;
  desventajaEnHabilidades: boolean;
  ventajaEnSalvaciones: boolean;
  desventajaEnSalvaciones: boolean;
  teCortaLaAccion: boolean;
}

/** Los contadores, con los topes del formulario de la app. */
export const CONTADORES_DE_MECANICA: {
  clave: 'escudoAlEmpezar' | 'margenAlRecibir' | 'margenAlAtacar' | 'sumaALasSalvaciones';
  etiqueta: string;
  min: number;
  max: number;
  ayuda?: string;
}[] = [
  { clave: 'escudoAlEmpezar', etiqueta: 'Escudo al empezar tu turno', min: -3, max: 3 },
  {
    clave: 'margenAlRecibir', etiqueta: 'Margen cuando te atacan', min: -2, max: 2,
    ayuda: 'En negativo te duele más. Nunca deja el margen por debajo de 1.',
  },
  {
    clave: 'margenAlAtacar', etiqueta: 'Margen cuando atacas', min: -2, max: 2,
    ayuda: 'En positivo pegas más flojo.',
  },
  {
    clave: 'sumaALasSalvaciones', etiqueta: 'Suma a tus salvaciones', min: -3, max: 3,
    ayuda: 'Mueve el número. No es lo mismo que la desventaja, que tira dos dados.',
  },
];

export const INTERRUPTORES_DE_MECANICA: {
  clave: 'teAtacanConVentaja' | 'desventajaEnTodo' | 'desventajaEnHabilidades'
    | 'ventajaEnSalvaciones' | 'desventajaEnSalvaciones' | 'teCortaLaAccion';
  etiqueta: string;
  ayuda: string;
}[] = [
  { clave: 'teAtacanConVentaja', etiqueta: 'Te atacan con ventaja', ayuda: 'Como «Derribado».' },
  { clave: 'desventajaEnTodo', etiqueta: 'Tiras todo con desventaja', ayuda: 'Como «Aturdido».' },
  {
    clave: 'desventajaEnHabilidades', etiqueta: 'Tus habilidades, con desventaja',
    ayuda: 'Como «Cegar»: estorba al conjuro, no al mandoble.',
  },
  { clave: 'ventajaEnSalvaciones', etiqueta: 'Ventaja en tus salvaciones', ayuda: 'Como «Inspirado».' },
  { clave: 'desventajaEnSalvaciones', etiqueta: 'Desventaja en tus salvaciones', ayuda: 'Como «Desprevenido».' },
  {
    clave: 'teCortaLaAccion', etiqueta: 'Te corta la acción',
    ayuda: 'Como «Parálisis»: hay que salvarse para hacer algo. Pide una salvación arriba.',
  },
];

export const DADOS_DE_DANO_POR_TURNO = [4, 6, 8, 10, 12];

/** Como MecanicaDeCondicion.fromJson: lo que no venga se queda en su valor de siempre. */
export function mecanicaDesdeJson(m: unknown): MecanicaDeCondicion {
  const j = (m && typeof m === 'object' ? m : {}) as Json;
  const n = (k: string) => Math.trunc(Number(j[k])) || 0;
  const dano = j['dano'] && typeof j['dano'] === 'object' ? j['dano'] : null;
  return {
    dado: dano ? Math.trunc(Number(dano['dado'])) || 6 : null,
    momento: dano && `${dano['momento']}` === 'start' ? 'start' : 'end',
    escudoAlEmpezar: n('escudoAlEmpezar'),
    margenAlRecibir: n('margenAlRecibir'),
    margenAlAtacar: n('margenAlAtacar'),
    sumaALasSalvaciones: n('sumaALasSalvaciones'),
    teAtacanConVentaja: j['teAtacanConVentaja'] === true,
    desventajaEnTodo: j['desventajaEnTodo'] === true,
    desventajaEnHabilidades: j['desventajaEnHabilidades'] === true,
    ventajaEnSalvaciones: j['ventajaEnSalvaciones'] === true,
    desventajaEnSalvaciones: j['desventajaEnSalvaciones'] === true,
    teCortaLaAccion: j['teCortaLaAccion'] === true,
  };
}

const CLAVES_DE_MECANICA = [
  'dano', 'escudoAlEmpezar', 'teAtacanConVentaja', 'desventajaEnTodo', 'desventajaEnHabilidades',
  'ventajaEnSalvaciones', 'desventajaEnSalvaciones', 'sumaALasSalvaciones', 'margenAlRecibir',
  'margenAlAtacar', 'teCortaLaAccion',
];

/**
 * Como MecanicaDeCondicion.toJson: solo lo que dice algo, o null si no dice
 * nada. Lo que trajera [antes] que la web no conoce (de una app más nueva) se
 * queda.
 */
export function mecanicaAJson(m: MecanicaDeCondicion, antes?: unknown): Json | null {
  const n = (v: number) => Math.trunc(Number(v)) || 0;
  const j: Json = {};
  if (antes && typeof antes === 'object') {
    for (const [k, v] of Object.entries(antes)) if (!CLAVES_DE_MECANICA.includes(k)) j[k] = v;
  }
  if (m.dado != null) j['dano'] = { dado: m.dado, momento: m.momento };
  if (n(m.escudoAlEmpezar)) j['escudoAlEmpezar'] = n(m.escudoAlEmpezar);
  if (m.teAtacanConVentaja) j['teAtacanConVentaja'] = true;
  if (m.desventajaEnTodo) j['desventajaEnTodo'] = true;
  if (m.desventajaEnHabilidades) j['desventajaEnHabilidades'] = true;
  if (m.ventajaEnSalvaciones) j['ventajaEnSalvaciones'] = true;
  if (m.desventajaEnSalvaciones) j['desventajaEnSalvaciones'] = true;
  if (n(m.sumaALasSalvaciones)) j['sumaALasSalvaciones'] = n(m.sumaALasSalvaciones);
  if (n(m.margenAlRecibir)) j['margenAlRecibir'] = n(m.margenAlRecibir);
  if (n(m.margenAlAtacar)) j['margenAlAtacar'] = n(m.margenAlAtacar);
  if (m.teCortaLaAccion) j['teCortaLaAccion'] = true;
  return Object.keys(j).length ? j : null;
}

export function formDeCondicion(c?: Json | null): FormCondicion {
  return {
    name: c?.['name'] ?? '',
    description: c?.['description'] ?? '',
    type: c?.['type'] ?? 'debilitation',
    duration: c?.['duration'] ?? 'temporal',
    save: c?.['save'] ?? null,
    exitCondition: c?.['exitCondition'] ?? '',
    color: c?.['gradientColors']?.[0] ?? REGLAS.coloresDeCondicion[0],
    icono: c?.['iconCodePoint'] ?? REGLAS.iconoDeCondicion,
    mecanica: mecanicaDesdeJson(c?.['mecanica']),
  };
}

/** La condición como la guarda la app (GameCondition.toJson). */
export function condicionDesdeForm(f: FormCondicion, anterior?: Json | null): Json {
  const colores = anterior?.['gradientColors'];
  return sinVacios({
    ...anterior,
    name: texto(f.name),
    description: texto(f.description),
    type: f.type,
    duration: f.duration,
    save: f.save,
    exitCondition: texto(f.exitCondition) || null,
    iconCodePoint: f.icono ?? REGLAS.iconoDeCondicion,
    gradientColors: Array.isArray(colores) && colores[0] === f.color ? colores : [f.color, f.color, f.color],
    mecanica: mecanicaAJson(f.mecanica, anterior?.['mecanica']),
  });
}

/** Si el nombre es el de una condición del juego: manda la oficial y la suya no haría nada. */
export function esCondicionOficial(nombre: string): boolean {
  const n = nombre.trim().toLowerCase();
  return REGLAS.condicionesOficiales.some((c) => c.toLowerCase() === n);
}

// ───────────────────────────────────────── PIEZAS DE ENEMIGO: HABILIDADES

export interface FormHabilidad {
  nombre: string;
  descripcion: string;
  familia: string;
  nivel: number;
  acciones: number;
  reaccion: number;
  energia: number;
  mana: number;
  limite: string;
  alcances: string[];
  formas: string[];
}

const valores = (l: { valor: string }[]) => new Set(l.map((x) => x.valor));

export function formDeHabilidad(h?: Json | null): FormHabilidad {
  const props: string[] = h?.['properties'] ?? [];
  const alcances = valores(REGLAS.alcances);
  const formas = valores(REGLAS.formasDePegar);
  return {
    nombre: h?.['nombre'] ?? '',
    descripcion: h?.['descripcion'] ?? '',
    familia: REGLAS.familiasDeEnemigo.includes(h?.['tipo']) ? h!['tipo'] : REGLAS.familiasDeEnemigo[0],
    nivel: h?.['nivel'] ?? 1,
    acciones: h?.['actionCost'] ?? 1,
    reaccion: h?.['reactionCost'] ?? 0,
    energia: h?.['energyCost'] ?? 0,
    mana: h?.['manaCost'] ?? 0,
    limite: h?.['restriction'] ?? 'none',
    alcances: props.filter((p) => alcances.has(p)),
    formas: props.filter((p) => formas.has(p)),
  };
}

/** El coste como se lee en una ficha: «🟢, 💧💧» (como _costeEscrito en la app). */
export function costeEscrito(f: FormHabilidad): string {
  const n = (v: unknown) => Math.max(0, Math.round(Number(v) || 0));
  const partes = [
    ...(n(f.acciones) > 0 ? ['🟢'.repeat(n(f.acciones))] : []),
    ...(n(f.reaccion) > 0 ? ['🔶'] : []),
    ...(n(f.energia) > 0 ? ['⚡'.repeat(n(f.energia))] : []),
    ...(n(f.mana) > 0 ? ['💧'.repeat(n(f.mana))] : []),
  ];
  return partes.length ? partes.join(', ') : '—';
}

/** La habilidad como la guarda la app (EnemyAbility.toJson). */
export function habilidadDesdeForm(f: FormHabilidad, anterior?: Json | null): Json {
  // Un cero es un cero (una reacción no cuesta acciones): el valor por defecto solo si no es un número.
  const n = (v: unknown, def = 0) => {
    const x = Number(v);
    return v === '' || v == null || !Number.isFinite(x) ? def : Math.max(0, Math.round(x));
  };
  const alcances = valores(REGLAS.alcances);
  const formas = valores(REGLAS.formasDePegar);
  // Las propiedades que el formulario no enseña se quedan como estaban.
  const otras = ((anterior?.['properties'] ?? []) as string[]).filter((p) => !alcances.has(p) && !formas.has(p));
  const j = sinVacios({
    ...anterior,
    nombre: texto(f.nombre),
    descripcion: texto(f.descripcion),
    tipo: f.familia,
    coste: costeEscrito(f),
    nivel: Math.max(1, n(f.nivel, 1)),
    actionCost: n(f.acciones, 1),
    reactionCost: n(f.reaccion),
    energyCost: n(f.energia) || null,
    manaCost: n(f.mana) || null,
    restriction: f.limite,
    properties: [...otras, ...f.alcances, ...f.formas],
  });
  // Los costes de acción y reacción van siempre, también a cero.
  j['actionCost'] = n(f.acciones, 1);
  j['reactionCost'] = n(f.reaccion);
  return j;
}

// ─────────────────────────────────────────────── PIEZAS DE ENEMIGO: PASIVAS

export interface FormPasiva {
  nombre: string;
  descripcion: string;
  familia: string;
  nivel: number;
}

export function formDePasiva(p?: Json | null): FormPasiva {
  return {
    nombre: p?.['nombre'] ?? '',
    descripcion: p?.['descripcion'] ?? '',
    familia: REGLAS.familiasDeEnemigo.includes(p?.['tipo']) ? p!['tipo'] : REGLAS.familiasDeEnemigo[0],
    nivel: p?.['nivel'] ?? 1,
  };
}

/** La pasiva como la guarda la app (EnemyPassive.toJson). */
export function pasivaDesdeForm(f: FormPasiva, anterior?: Json | null): Json {
  return sinVacios({
    ...anterior,
    nombre: texto(f.nombre),
    descripcion: texto(f.descripcion),
    nivel: Math.max(1, Math.round(Number(f.nivel) || 1)),
    tipo: f.familia,
  });
}

// ─────────────────────────────────────────────── PIEZAS DE ENEMIGO: ARMAS

export interface FormArmaDeEnemigo {
  nombre: string;
  /** La categoría (Armamento), por su valor. */
  categoria: string;
  dado: number;
  ataques: number;
  modificador: string;
  nivel: number;
  elemento: string;
  propiedades: string[];
  /** Lo que concede, por el nombre de tus pasivas y habilidades. */
  pasivas: string[];
  habilidades: string[];
}

export function formDeArmaDeEnemigo(a?: Json | null): FormArmaDeEnemigo {
  // La categoría se guarda por su etiqueta («Mediana»); se acepta también su valor.
  const cat = REGLAS.armamentos.find((x) => x.nombre === a?.['tipo'] || x.valor === a?.['tipo'])
    ?? REGLAS.armamentos.find((x) => x.valor === 'mediana') ?? REGLAS.armamentos[0];
  return {
    nombre: a?.['nombre'] ?? '',
    categoria: cat.valor,
    dado: a?.['dado'] ?? 6,
    ataques: a?.['ataques'] ?? 1,
    modificador: REGLAS.modificadores.includes(a?.['modificador']) ? a!['modificador'] : REGLAS.modificadores[0],
    nivel: a?.['nivel'] ?? 1,
    elemento: a?.['elemento'] ?? 'neutral',
    propiedades: [...(a?.['propiedades'] ?? [])],
    pasivas: ((a?.['pasivas'] ?? []) as Json[]).map((p) => `${p['nombre']}`),
    habilidades: ((a?.['habilidades'] ?? []) as Json[]).map((h) => `${h['nombre']}`),
  };
}

/**
 * El arma de enemigo como la guarda la app (EnemyWeapon.toJson). Lo que
 * concede va entero, copiado de tus pasivas y habilidades, como en la app.
 */
export function armaDeEnemigoDesdeForm(f: FormArmaDeEnemigo, copia: Copia, anterior?: Json | null): Json {
  const entero = (v: unknown, def: number) => Math.round(Number(v)) || def;
  const cat = REGLAS.armamentos.find((x) => x.valor === f.categoria) ?? REGLAS.armamentos[0];
  const deLaCopia = (tipo: string, nombres: string[], antes: Json[]) =>
    nombres
      .map((n) => (copia[tipo] ?? []).find((x) => x['nombre'] === n) ?? antes.find((x) => x['nombre'] === n))
      .filter((x): x is Json => !!x);
  return sinVacios({
    ...anterior,
    nombre: texto(f.nombre),
    tipo: cat.nombre,
    dado: entero(f.dado, 6),
    ataques: Math.max(1, entero(f.ataques, 1)),
    modificador: f.modificador,
    nivel: Math.max(1, entero(f.nivel, 1)),
    propiedades: f.propiedades.length ? [...f.propiedades] : null,
    elemento: f.elemento === 'neutral' ? null : f.elemento,
    pasivas: deLaCopia('passives', f.pasivas, anterior?.['pasivas'] ?? []),
    habilidades: deLaCopia('abilities', f.habilidades, anterior?.['habilidades'] ?? []),
  });
}

// ─────────────────────────────────────────────── PIEZAS DE ENEMIGO: TIPOS

export const ATRIBUTOS_DE_ENEMIGO: { clave: string; nombre: string }[] = [
  { clave: 'fuerza', nombre: 'Fuerza' },
  { clave: 'destreza', nombre: 'Destreza' },
  { clave: 'inteligencia', nombre: 'Inteligencia' },
  { clave: 'percepcion', nombre: 'Percepción' },
  { clave: 'constitucion', nombre: 'Constitución' },
  { clave: 'carisma', nombre: 'Carisma' },
];

const VELOCIDAD_DE_ENEMIGO = 30;

export interface FormTipoDeEnemigo {
  nombre: string;
  tier: string;
  atributos: Record<string, number>;
  armamento: string | null;
  familias: string[];
  facciones: string[];
  entornos: string[];
  velocidad: number;
}

export function formDeTipoDeEnemigo(t?: Json | null): FormTipoDeEnemigo {
  return {
    nombre: t?.['nombre'] ?? '',
    tier: t?.['tier'] ?? 'normal',
    atributos: Object.fromEntries(ATRIBUTOS_DE_ENEMIGO.map((a) => [a.clave, t?.['atributos']?.[a.clave] ?? 10])),
    armamento: t?.['armamento'] ?? null,
    familias: [...(t?.['familias'] ?? [])],
    // Uno nuevo sale en cualquier facción, como en la app.
    facciones: [...(t?.['facciones'] ?? ['todos'])],
    entornos: [...(t?.['entornos'] ?? [])],
    velocidad: t?.['velocidad'] ?? VELOCIDAD_DE_ENEMIGO,
  };
}

/** El tipo como lo guarda la app (TipoDeEnemigo.toJson). */
export function tipoDeEnemigoDesdeForm(f: FormTipoDeEnemigo, anterior?: Json | null): Json {
  const velocidad = Math.round(Number(f.velocidad)) || VELOCIDAD_DE_ENEMIGO;
  return sinVacios({
    ...anterior,
    nombre: texto(f.nombre),
    tier: f.tier,
    atributos: Object.fromEntries(
      ATRIBUTOS_DE_ENEMIGO.map((a) => {
        const x = Number(f.atributos[a.clave]);
        return [a.clave, f.atributos[a.clave] == null || !Number.isFinite(x) ? 10 : Math.round(x)];
      }),
    ),
    armamento: f.armamento,
    familias: f.familias,
    facciones: f.facciones,
    entornos: f.entornos,
    velocidad: velocidad === VELOCIDAD_DE_ENEMIGO ? null : velocidad,
    deUsuario: true,
  });
}

/** Marca o desmarca [valor] en una lista. */
export function alternar(lista: string[], valor: string): string[] {
  return lista.includes(valor) ? lista.filter((x) => x !== valor) : [...lista, valor];
}

// ─────────────────────────────────────────────────────────────── CLASES

export interface FormClase {
  nombre: string;
  rol: string;
  definicion: string;
  pv: number;
  escudo: number;
  ph: number;
  pasiva: string;
  hb1Nombre: string;
  hb1: string;
  hb2Nombre: string;
  hb2: string;
  /** Mágica gasta maná (💧); marcial, energía (⚡). */
  esMagica: boolean;
  color: number | null;
  icono: number | null;
}

export function formDeClase(c?: Json | null): FormClase {
  return {
    nombre: c?.['nombre'] ?? '',
    rol: c?.['rol'] ?? '',
    definicion: c?.['definicion'] ?? '',
    pv: c?.['pv'] ?? 2,
    escudo: c?.['escudo'] ?? 2,
    ph: c?.['ph'] ?? 5,
    pasiva: c?.['pasiva'] ?? '',
    hb1Nombre: c?.['hb1Nombre'] ?? '',
    hb1: c?.['hb1'] ?? '',
    hb2Nombre: c?.['hb2Nombre'] ?? '',
    hb2: c?.['hb2'] ?? '',
    esMagica: c?.['esMagica'] ?? false,
    color: c?.['colorValue'] ?? null,
    icono: c?.['iconCodePoint'] ?? null,
  };
}

/** La clase como la guarda la app (Clase.toJson). Sus subclases propias se conservan. */
export function claseDesdeForm(f: FormClase, anterior?: Json | null): Json {
  const entero = (v: unknown) => Math.round(Number(v)) || 0;
  return {
    ...sinVacios({
      ...anterior,
      nombre: texto(f.nombre),
      rol: texto(f.rol),
      definicion: texto(f.definicion),
      pv: entero(f.pv),
      escudo: entero(f.escudo),
      ph: entero(f.ph),
      pasiva: texto(f.pasiva),
      hb1: texto(f.hb1),
      hb2: texto(f.hb2),
      hb1Nombre: texto(f.hb1Nombre) || null,
      hb2Nombre: texto(f.hb2Nombre) || null,
      esMagica: !!f.esMagica,
      iconCodePoint: f.icono,
      colorValue: f.color,
    }),
    // Va siempre, aunque esté vacía: Clase.toJson la escribe así.
    subclases: anterior?.['subclases'] ?? [],
  };
}

// ───────────────────────────────────────────────────────────── SUBCLASES

/** Los huecos de habilidad de una subclase (Subclase.kAbilityKeys). */
export type Hueco = 'hap1' | 'hap2' | 'hap3' | 'hap4' | 'has1' | 'has2' | 'had';

/** Cómo cuesta cada hueco: con energía y acciones, como reacción o fijo (la definitiva). */
export const HUECOS: { hueco: Hueco; nombre: string; coste: 'normal' | 'reaccion' | 'definitiva';
  dosManos: boolean | null; obligatoria: boolean; pista: string }[] = [
  { hueco: 'hap1', nombre: 'HAP 1', coste: 'normal', dosManos: null, obligatoria: true,
    pista: 'Describe la primera habilidad activa principal...' },
  { hueco: 'hap2', nombre: 'HAP 2', coste: 'normal', dosManos: null, obligatoria: true,
    pista: 'Describe la segunda habilidad activa principal...' },
  { hueco: 'hap3', nombre: 'HAP 3', coste: 'normal', dosManos: true, obligatoria: false,
    pista: 'Describe la tercera habilidad activa principal...' },
  { hueco: 'hap4', nombre: 'HAP 4 (Reacción)', coste: 'reaccion', dosManos: true, obligatoria: false,
    pista: 'Describe la reacción...' },
  { hueco: 'has1', nombre: 'HAS 1', coste: 'normal', dosManos: false, obligatoria: false,
    pista: 'Describe la primera habilidad activa secundaria...' },
  { hueco: 'has2', nombre: 'HAS 2 (Reacción)', coste: 'reaccion', dosManos: false, obligatoria: false,
    pista: 'Describe la reacción...' },
  { hueco: 'had', nombre: 'HAD (definitiva)', coste: 'definitiva', dosManos: null, obligatoria: true,
    pista: 'Describe la habilidad definitiva...' },
];

export interface HabilidadDeSubclase {
  nombre: string;
  texto: string;
  energia: number;
  acciones: number;
}

export interface ArmaDeSubclase {
  tipo: string;
  nombre: string;
  dado: number;
  ataques: number;
  modificador: string;
}

export interface FormSubclase {
  padre: string;
  nombre: string;
  dosManos: boolean;
  arma: ArmaDeSubclase;
  armaSecundaria: ArmaDeSubclase;
  huecos: Record<Hueco, HabilidadDeSubclase>;
}

/** Las clases del juego y las tuyas, con si gastan maná. */
export function clasesPadre(copia: Copia): { nombre: string; esMagica: boolean }[] {
  const tuyas = (copia['classes'] ?? []).map((c) => ({ nombre: `${c['nombre']}`, esMagica: !!c['esMagica'] }));
  // La lista corta del catálogo: la de las clases enteras pesa mucho para traerla solo por sus nombres.
  const delJuego = [
    ...MARTIAL_CLASSES.map((c) => ({ nombre: c.name, esMagica: false })),
    ...MAGIC_CLASSES.map((c) => ({ nombre: c.name, esMagica: true })),
  ];
  const vistas = new Set<string>();
  return [...tuyas, ...delJuego].filter((c) => !vistas.has(c.nombre) && !!vistas.add(c.nombre));
}

const ENERGIA = /^(?:⚡|💧)/u;

/**
 * Separa el coste que la app escribe delante de cada habilidad
 * («⚡, 🟢. Golpea...», «🔶. Responde...», «🚫💧, 🟢🟢🟢. ...») del texto.
 * Sin coste reconocible, todo es texto.
 */
export function separarCoste(conCoste: string): { energia: number; acciones: number; texto: string } {
  const m = /^(🚫)?((?:⚡|💧)*)(?:, )?((?:🟢)+|🔶)?\.\s*/u.exec(conCoste ?? '');
  if (!m || (!m[1] && !m[2] && !m[3])) return { energia: 0, acciones: 0, texto: conCoste ?? '' };
  const energia = [...(m[2] ?? '')].filter((c) => ENERGIA.test(c)).length;
  const acciones = m[3] === '🔶' ? 0 : [...(m[3] ?? '')].filter((c) => c === '🟢').length;
  return { energia, acciones, texto: conCoste.slice(m[0].length) };
}

/** El coste como lo escribe el creador de subclases de la app. */
export function costeDeHueco(hueco: Hueco, h: HabilidadDeSubclase, esMagica: boolean): string {
  const e = esMagica ? '💧' : '⚡';
  const tipo = HUECOS.find((x) => x.hueco === hueco)!.coste;
  const n = (v: unknown) => Math.max(0, Math.round(Number(v) || 0));
  if (tipo === 'definitiva') return `🚫${e}, 🟢🟢🟢.`;
  if (tipo === 'reaccion') return n(h.energia) > 0 ? `${e.repeat(n(h.energia))}, 🔶.` : '🔶.';
  const ep = e.repeat(n(h.energia));
  const ap = '🟢'.repeat(n(h.acciones));
  if (ep && ap) return `${ep}, ${ap}.`;
  if (ep) return `${ep}.`;
  if (ap) return `${ap}.`;
  return '';
}

export function huecosEnUso(dosManos: boolean): Hueco[] {
  return HUECOS.filter((h) => h.dosManos === null || h.dosManos === dosManos).map((h) => h.hueco);
}

function armaDeSubclaseDesde(a: Json | null | undefined, def: ArmaDeSubclase): ArmaDeSubclase {
  return {
    tipo: a?.['tipo'] ?? def.tipo,
    nombre: a?.['nombre'] ?? def.nombre,
    dado: a?.['dado'] ?? def.dado,
    ataques: a?.['ataques'] ?? def.ataques,
    modificador: a?.['modificador'] ?? def.modificador,
  };
}

export function formDeSubclase(e?: Json | null): FormSubclase {
  const s = e?.['subclass'] ?? {};
  const huecos = {} as Record<Hueco, HabilidadDeSubclase>;
  for (const { hueco } of HUECOS) {
    const sep = s[hueco] ? separarCoste(s[hueco]) : null;
    huecos[hueco] = {
      nombre: s[`${hueco}Nombre`] ?? '',
      texto: sep?.texto ?? '',
      // Sin nada escrito, lo de la app: una de energía y una acción.
      energia: sep ? sep.energia : hueco === 'hap4' || hueco === 'has2' ? 0 : 1,
      acciones: sep ? sep.acciones : 1,
    };
  }
  return {
    padre: e?.['parentClassName'] ?? '',
    nombre: s['nombre'] ?? '',
    dosManos: s['usaDosManos'] ?? false,
    arma: armaDeSubclaseDesde(s['armas']?.['armaPrincipal'],
      { tipo: 'Espada', nombre: 'Espada Corta', dado: 8, ataques: 1, modificador: 'Fuerza' }),
    armaSecundaria: armaDeSubclaseDesde(s['armas']?.['armaSecundaria'],
      { tipo: 'Daga', nombre: 'Daga corta', dado: 4, ataques: 1, modificador: 'Destreza' }),
    huecos,
  };
}

function armaDeSubclaseJson(a: ArmaDeSubclase, dosManos: boolean, antes?: Json | null): Json {
  return sinVacios({
    ...antes,
    tipo: texto(a.tipo),
    nombre: texto(a.nombre),
    dado: Math.round(Number(a.dado)) || 6,
    ataques: Math.max(1, Math.round(Number(a.ataques)) || 1),
    modificador: a.modificador,
    dosManos,
  });
}

/**
 * La entrada como la guarda la app: `{parentClassName, subclass}`. Los
 * huecos que no se usan van a null y no a ausentes, que es como los escribe
 * Subclase.toJson; las mejoradas, sus propiedades y lo que hace cada hueco se
 * conservan.
 */
export function subclaseDesdeForm(f: FormSubclase, esMagica: boolean, anterior?: Json | null): Json {
  const antes: Json = anterior?.['subclass'] ?? {};
  const enUso = new Set(huecosEnUso(f.dosManos));
  const s: Json = { ...antes, nombre: texto(f.nombre) };
  s['armas'] = {
    armaPrincipal: armaDeSubclaseJson(f.arma, f.dosManos, antes['armas']?.['armaPrincipal']),
    armaSecundaria: f.dosManos ? null
      : armaDeSubclaseJson(f.armaSecundaria, false, antes['armas']?.['armaSecundaria']),
    dosManos: f.dosManos,
  };
  s['usaDosManos'] = f.dosManos;

  for (const { hueco } of HUECOS) {
    const h = f.huecos[hueco];
    const descripcion = texto(h.texto);
    const usado = enUso.has(hueco) && !!descripcion;
    const obligatorio = hueco === 'hap1' || hueco === 'hap2' || hueco === 'had';
    s[hueco] = usado ? `${costeDeHueco(hueco, h, esMagica)} ${descripcion}` : obligatorio ? '' : null;
    const nombre = enUso.has(hueco) ? texto(h.nombre) : '';
    if (nombre) s[`${hueco}Nombre`] = nombre;
    else delete s[`${hueco}Nombre`];
    // Las mejoradas van siempre, aunque sean null.
    s[`${hueco}Mejorada`] = antes[`${hueco}Mejorada`] ?? null;
  }

  // Lo que hace cada hueco, solo de los que se usan (como _huecoEnUso).
  const efectos = antes['efectos'];
  if (efectos && typeof efectos === 'object') {
    const quedan = Object.fromEntries(Object.entries(efectos).filter(([k]) => enUso.has(k as Hueco)));
    if (Object.keys(quedan).length) s['efectos'] = quedan;
    else delete s['efectos'];
  }
  return { parentClassName: f.padre, subclass: s };
}

// ──────────────────────────────────────────────────────────── ENEMIGOS

/**
 * Lo que se puede elegir al montar un enemigo (Generador → Avanzada). Lo
 * oficial viene de enemy-pieces.json tal cual lo guarda un enemigo; lo tuyo,
 * de tu copia.
 */
export interface PiezasDeEnemigo {
  tipos: Json[];
  habilidades: Json[];
  pasivas: Json[];
  /** Cada arma con su armamento (natural, ligera...), que es lo que piden las piezas. */
  armas: { arma: Json; armamento: string | null }[];
}

/** El armamento de un arma por su clase escrita («Ligeras», «A distancia»...), como Armamento.desde. */
export function armamentoDe(tipoDeArma: unknown): string | null {
  const plano = (v: string) => v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  if (typeof tipoDeArma !== 'string') return null;
  return REGLAS.armamentos.find((a) => plano(a.nombre) === plano(tipoDeArma))?.valor ?? null;
}

/**
 * Lo oficial con lo tuyo detrás, como generatorAbilities y compañía: sin las
 * exclusivas, y un tipo tuyo que se llame como uno oficial no cuenta (manda
 * el oficial, igual que en la app).
 */
export function piezasConLasTuyas(oficiales: PiezasDeEnemigo, copia: Copia): PiezasDeEnemigo {
  const nombresOficiales = new Set(oficiales.tipos.map((t) => t['nombre']));
  const tiposTuyos = (copia['enemyTypes'] ?? [])
    .filter((t) => !nombresOficiales.has(t['nombre']))
    .map((t) => {
      const familias: string[] = t['familias'] ?? [];
      return {
        ...t,
        familiasQuePide: familias.includes('Completo') ? [] : familias,
        armasQuePide: t['armamento'] ? [t['armamento']] : [],
      };
    });
  const comunes = (l: Json[] | undefined) => (l ?? []).filter((x) => !x['unique']);
  return {
    tipos: [...oficiales.tipos, ...tiposTuyos],
    habilidades: [...oficiales.habilidades, ...comunes(copia['abilities'])],
    pasivas: [...oficiales.pasivas, ...comunes(copia['passives'])],
    armas: [
      ...oficiales.armas,
      ...(copia['enemyWeapons'] ?? []).map((a) => ({ arma: a, armamento: armamentoDe(a['tipo']) })),
    ],
  };
}

export interface FormEnemigo {
  nombre: string;
  tipo: string;
  tier: string;
  atributos: Record<string, number>;
  /** Las piezas enteras, como van en el enemigo: así una que ya no esté en el catálogo no se pierde. */
  habilidades: Json[];
  pasivas: Json[];
  arma: Json | null;
}

export const ATRIBUTO_MIN = 4;
export const ATRIBUTO_MAX = 18;

/** Los atributos de serie de un tipo, desde los que se cuenta lo gastado. */
export function baseDelTipo(tipo: string, piezas: PiezasDeEnemigo): Record<string, number> {
  const de = piezas.tipos.find((t) => t['nombre'] === tipo)?.['atributos'] ?? {};
  return Object.fromEntries(ATRIBUTOS_DE_ENEMIGO.map((a) => [a.clave, de[a.clave] ?? 10]));
}

export function formDeEnemigo(e: Json | null | undefined, piezas: PiezasDeEnemigo): FormEnemigo {
  if (e) {
    return {
      nombre: e['nombre'] ?? '',
      tipo: e['tipo'] ?? '',
      tier: e['tier'] ?? 'normal',
      atributos: Object.fromEntries(ATRIBUTOS_DE_ENEMIGO.map((a) => [a.clave, e['stats']?.[a.clave] ?? 10])),
      habilidades: [...(e['habilidades'] ?? [])],
      pasivas: [...(e['pasivas'] ?? [])],
      arma: e['arma'] ?? null,
    };
  }
  // Como Avanzada: empieza en Goblin, Normal.
  const tipo = piezas.tipos.some((t) => t['nombre'] === 'Goblin') ? 'Goblin' : (piezas.tipos[0]?.['nombre'] ?? '');
  return {
    nombre: '', tipo, tier: 'normal', atributos: baseDelTipo(tipo, piezas), habilidades: [], pasivas: [], arma: null,
  };
}

/** Lo que da cada tier: 10 + su modificador (EnemyTier.cost). */
export function presupuestoDe(tier: string): number {
  return 10 + ({ minion: -5, normal: 0, miniBoss: 5, boss: 10 }[tier] ?? 0);
}

/** Lo gastado en cada cosa. Cada punto sobre la base cuesta uno y cada uno por debajo lo devuelve. */
export function puntosDe(f: FormEnemigo, piezas: PiezasDeEnemigo) {
  const base = baseDelTipo(f.tipo, piezas);
  const nivel = (l: Json[]) => l.reduce((n, x) => n + (Number(x['nivel']) || 0), 0);
  const atributos = ATRIBUTOS_DE_ENEMIGO.reduce((n, a) => n + (Number(f.atributos[a.clave]) || 0) - base[a.clave], 0);
  const habilidades = nivel(f.habilidades);
  const pasivas = nivel(f.pasivas);
  const arma = Number(f.arma?.['nivel']) || 0;
  return { atributos, habilidades, pasivas, arma, total: atributos + habilidades + pasivas + arma };
}

/** Por qué una pieza no pega con este enemigo, o null. No impide elegirla: es un aviso, como en la app. */
export function reparoDe(pieza: Json, f: FormEnemigo, piezas: PiezasDeEnemigo): string | null {
  const tipo = piezas.tipos.find((t) => t['nombre'] === f.tipo);
  const entornosDelTipo: string[] = tipo?.['entornos'] ?? [];
  const entorno: string[] = pieza['entorno'] ?? [];
  const nombreDe = (l: { valor: string; nombre: string }[], v: string) => l.find((x) => x.valor === v)?.nombre ?? v;
  if (entorno.length && !entorno.some((e) => entornosDelTipo.includes(e))) {
    const donde = entorno.map((e) => nombreDe(REGLAS.entornos, e).toLowerCase()).join(' o ');
    return `Es de enemigo ${donde} y «${f.tipo}» no lo es`;
  }
  const armamento: string[] = pieza['armamento'] ?? [];
  const lleva = f.arma ? armamentoDe(f.arma['tipo']) : null;
  if (armamento.length && lleva && !armamento.includes(lleva)) {
    const pide = armamento.map((a) => nombreDe(REGLAS.armamentos, a).toLowerCase()).join(' o ');
    return `Pide un arma ${pide} y lleva ${f.arma!['nombre']}`;
  }
  return null;
}

/** La vida y el escudo que salen de la Constitución, con la misma cuenta que el generador. */
export function vidaYEscudo(constitucion: number): { pv: number; escudo: number } {
  const mod = constitucion - 10;
  if (mod >= 0) return { pv: 2 + mod, escudo: 1 };
  const pen = Math.abs(mod);
  if (pen <= 1) return { pv: 2 - pen, escudo: 1 };
  return { pv: 1, escudo: Math.min(1, Math.max(0, 1 - (pen - 1))) };
}

/**
 * El enemigo como lo guarda la app (GeneratedEnemy.toJson). Sin retrato
 * propio lleva uno de los de su tipo, como Avanzada; al editarlo conserva el
 * suyo mientras no cambie de tipo, y también sus afinidades y su velocidad.
 */
export function enemigoDesdeForm(
  f: FormEnemigo, piezas: PiezasDeEnemigo, anterior?: Json | null, azar: () => number = Math.random,
): Json {
  const p = puntosDe(f, piezas);
  const stats = Object.fromEntries(
    ATRIBUTOS_DE_ENEMIGO.map((a) => {
      const v = Math.round(Number(f.atributos[a.clave]));
      // Sin recortar a 4-18: un enemigo del generador puede pasarse, y abrirlo no debe cambiarlo.
      return [a.clave, Number.isFinite(v) ? v : 10];
    }),
  );
  const { pv, escudo } = vidaYEscudo(stats['constitucion']);
  const imagenes: string[] = piezas.tipos.find((t) => t['nombre'] === f.tipo)?.['images'] ?? [];
  const image = anterior && anterior['tipo'] === f.tipo && anterior['image'] !== undefined
    ? anterior['image']
    : imagenes.length ? imagenes[Math.floor(azar() * imagenes.length)] : null;
  return {
    ...anterior,
    nombre: texto(f.nombre),
    tipo: f.tipo,
    tier: f.tier,
    puntosAsignados: p.total,
    puntosEstadisticas: p.atributos,
    puntosHabilidades: p.habilidades,
    puntosPasivas: p.pasivas,
    puntosArmas: p.arma,
    stats,
    habilidades: f.habilidades,
    pasivas: f.pasivas,
    arma: f.arma,
    pv,
    escudo,
    // Va siempre, aunque sea null: toJson la escribe así.
    image,
  };
}

// ──────────────────────────────────────────────────────────── CAMPAÑAS

export interface SeccionDeCampana { id: string; title: string; content: string }
export interface EncuentroDeCampana {
  id: string;
  name: string;
  location: string;
  description: string;
  objectives: string;
  rewards: string;
  /** Separados por comas, como en la app. */
  enemigos: string;
  aliados: string;
}
export interface NpcDeCampana { id: string; name: string; role: string; description: string; notes: string }

export interface FormCampana {
  name: string;
  shortDescription: string;
  fullDescription: string;
  setting: string;
  toneAndStyle: string;
  notes: string;
  recommendedPlayers: number;
  estimatedSessions: number;
  nivel: { desde: number; hasta: number } | null;
  tags: string[];
  sections: SeccionDeCampana[];
  encounters: EncuentroDeCampana[];
  npcs: NpcDeCampana[];
  possibleEndings: string[];
}

/** Las franjas de nivel de un toque (NivelRecomendado.franjas); también se puede poner a mano, de 0 a 12. */
export const FRANJAS_DE_NIVEL = [
  { nombre: 'Bajo', desde: 1, hasta: 3 },
  { nombre: 'Medio', desde: 4, hasta: 8 },
  { nombre: 'Alto', desde: 9, hasta: 12 },
];
export const NIVEL_MIN = 0;
export const NIVEL_MAX = 12;

/** Un id como los de la app para lo que va dentro de una campaña. */
export function idNuevo(ahora = Date.now()): string {
  return `${ahora}_${Math.floor(Math.random() * 9999)}`;
}

export function formDeCampana(c?: Json | null): FormCampana {
  const nivel = c?.['nivelRecomendado'];
  return {
    name: c?.['name'] ?? '',
    shortDescription: c?.['shortDescription'] ?? '',
    fullDescription: c?.['fullDescription'] ?? '',
    setting: c?.['setting'] ?? '',
    toneAndStyle: c?.['toneAndStyle'] ?? '',
    notes: c?.['notes'] ?? '',
    recommendedPlayers: c?.['recommendedPlayers'] ?? 4,
    estimatedSessions: c?.['estimatedSessions'] ?? 1,
    nivel: nivel && typeof nivel['desde'] === 'number'
      ? { desde: nivel['desde'], hasta: typeof nivel['hasta'] === 'number' ? nivel['hasta'] : nivel['desde'] }
      : null,
    tags: [...(c?.['tags'] ?? [])],
    sections: [...(c?.['sections'] ?? [])]
      .sort((a, b) => (a['order'] ?? 0) - (b['order'] ?? 0))
      .map((x) => ({ id: x['id'], title: x['title'] ?? '', content: x['content'] ?? '' })),
    encounters: [...(c?.['encounters'] ?? [])]
      .sort((a, b) => (a['order'] ?? 0) - (b['order'] ?? 0))
      .map((x) => ({
        id: x['id'], name: x['name'] ?? '', location: x['location'] ?? '', description: x['description'] ?? '',
        objectives: x['objectives'] ?? '', rewards: x['rewards'] ?? '',
        enemigos: (x['enemyNames'] ?? []).join(', '), aliados: (x['allyNames'] ?? []).join(', '),
      })),
    npcs: (c?.['npcs'] ?? []).map((x: Json) => ({
      id: x['id'], name: x['name'] ?? '', role: x['role'] ?? '', description: x['description'] ?? '',
      notes: x['notes'] ?? '',
    })),
    possibleEndings: [...(c?.['possibleEndings'] ?? [])],
  };
}

/** La fecha como la escribe Dart (toIso8601String de una hora local): sin zona y con milisegundos. */
export function fechaComoDart(d: Date): string {
  const n = (v: number, l = 2) => `${v}`.padStart(l, '0');
  return `${d.getFullYear()}-${n(d.getMonth() + 1)}-${n(d.getDate())}T${n(d.getHours())}:${n(d.getMinutes())}:`
    + `${n(d.getSeconds())}.${n(d.getMilliseconds(), 3)}`;
}

const entre = (v: unknown, min: number, max: number, def: number) => {
  const x = Math.round(Number(v));
  return Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : def;
};

const lista = (v: string) => v.split(',').map((x) => x.trim()).filter(Boolean);

/**
 * La campaña como la guarda la app (UserCampaign.toJson). Lo que no tiene
 * nombre o título se queda fuera, como en sus diálogos; el orden se vuelve a
 * numerar y la fecha de cambio es la de ahora. El banner se conserva.
 */
export function campanaDesdeForm(f: FormCampana, anterior?: Json | null, ahora = new Date()): Json {
  const c: Json = {
    ...anterior,
    id: anterior?.['id'] ?? `${ahora.getTime()}`,
    name: texto(f.name),
    shortDescription: texto(f.shortDescription),
    fullDescription: texto(f.fullDescription),
    setting: texto(f.setting),
    toneAndStyle: texto(f.toneAndStyle),
    notes: texto(f.notes),
    recommendedPlayers: entre(f.recommendedPlayers, 1, 10, 4),
    estimatedSessions: entre(f.estimatedSessions, 1, 99, 1),
    tags: f.tags.map(texto).filter(Boolean),
    sections: f.sections
      .filter((x) => texto(x.title))
      .map((x, i) => ({ id: x.id || idNuevo(), title: texto(x.title), content: texto(x.content), order: i })),
    encounters: f.encounters
      .filter((x) => texto(x.name))
      .map((x, i) => ({
        id: x.id || idNuevo(), name: texto(x.name), location: texto(x.location), description: texto(x.description),
        objectives: texto(x.objectives), rewards: texto(x.rewards),
        enemyNames: lista(x.enemigos), allyNames: lista(x.aliados), order: i,
      })),
    npcs: f.npcs
      .filter((x) => texto(x.name))
      .map((x) => ({
        id: x.id || idNuevo(), name: texto(x.name), role: texto(x.role), description: texto(x.description),
        notes: texto(x.notes),
      })),
    possibleEndings: f.possibleEndings.map(texto).filter(Boolean),
    createdAt: anterior?.['createdAt'] ?? fechaComoDart(ahora),
    updatedAt: fechaComoDart(ahora),
  };
  if (f.nivel) {
    const desde = entre(f.nivel.desde, NIVEL_MIN, NIVEL_MAX, NIVEL_MIN);
    const hasta = entre(f.nivel.hasta, NIVEL_MIN, NIVEL_MAX, desde);
    c['nivelRecomendado'] = { desde: Math.min(desde, hasta), hasta: Math.max(desde, hasta) };
  } else {
    delete c['nivelRecomendado'];
  }
  return c;
}

/** Sube o baja un elemento de una lista. */
export function mover<T>(l: T[], i: number, paso: -1 | 1): T[] {
  const j = i + paso;
  if (j < 0 || j >= l.length) return l;
  const copia = [...l];
  [copia[i], copia[j]] = [copia[j], copia[i]];
  return copia;
}

// ──────────────────────────────────────────────────────────── IMÁGENES

/** La forma de la imagen de cada tipo, como el SelectorDeImagen de su creador en la app. */
export const IMAGEN_DE: Partial<Record<TipoEditable, { formato: FormatoDeImagen['nombre']; titulo: string }>> = {
  classes: { formato: 'icono', titulo: 'Imagen (opcional)' },
  subclasses: { formato: 'icono', titulo: 'Imagen (opcional)' },
  races: { formato: 'icono', titulo: 'Imagen (opcional)' },
  subrazas: { formato: 'icono', titulo: 'Imagen (opcional)' },
  accessories: { formato: 'icono', titulo: 'Imagen (opcional)' },
  weapons: { formato: 'icono', titulo: 'Imagen (opcional)' },
  enemies: { formato: 'retrato', titulo: 'Retrato (opcional)' },
  campaigns: { formato: 'banner', titulo: 'Banner (opcional)' },
};

/** La imagen que lleva [j], esté donde la guarde su tipo. */
export function imagenDe(tipo: TipoEditable, j: Json | null | undefined): string | null {
  if (!j) return null;
  const v = tipo === 'subrazas' ? j['subraza']?.['imagen']
    : tipo === 'subclasses' ? j['subclass']?.['imagen']
      : tipo === 'enemies' ? j['image']
        : j['imagen'];
  return typeof v === 'string' && v ? v : null;
}

/**
 * [j] con [url] de imagen, en su sitio. Sin imagen la clave no va, como la
 * escribe la app; un enemigo sin retrato lleva uno de su tipo
 * (advanced_enemy_form), que se elige con [azar].
 */
export function conImagen(
  tipo: TipoEditable, j: Json, url: string | null, piezas?: PiezasDeEnemigo | null, azar = Math.random,
): Json {
  const poner = (o: Json, clave: string): Json => {
    const { [clave]: _, ...sin } = o;
    return url ? { ...sin, [clave]: url } : sin;
  };
  switch (tipo) {
    case 'subrazas':
      return { ...j, subraza: poner(j['subraza'] ?? {}, 'imagen') };
    case 'subclasses':
      return { ...j, subclass: poner(j['subclass'] ?? {}, 'imagen') };
    case 'enemies': {
      if (url) return { ...j, image: url };
      const del: string[] = piezas?.tipos.find((t) => t['nombre'] === j['tipo'])?.['images'] ?? [];
      return { ...j, image: del.length ? del[Math.floor(azar() * del.length)] : null };
    }
    default:
      return poner(j, 'imagen');
  }
}

// ───────────────────────────────────────────────── LO QUE HACE (EFECTOS)

/**
 * La creación con lo tocado en el editor de efectos puesto en su sitio, como
 * lo guarda cada creador de la app. [editados] va por ranura: «pasiva» en
 * razas, subrazas y clases; el hueco en subclases; «efecto» o «efectos» en lo
 * demás. Una lista vacía quita la clave, que es como la escribe la app.
 */
export function conEfectosEditados(
  tipo: TipoEditable, j: Json, editados: Record<string, Json[]>, enUso: string[] = [],
): Json {
  const tocados = Object.entries(editados);
  if (!tocados.length) return j;
  const poner = (o: Json, clave: string, l: Json[]) => {
    if (l.length) o[clave] = l;
    else delete o[clave];
  };
  for (const [clave, l] of tocados) {
    switch (tipo) {
      case 'races':
        poner(j, 'efectosDeLaPasiva', l);
        // La estándar es la raza misma, así que hace lo mismo (como en la app).
        if (j['subrazas']?.[0]) {
          j['subrazas'] = [{ ...j['subrazas'][0] }, ...j['subrazas'].slice(1)];
          poner(j['subrazas'][0], 'efectosDeLaPasiva', l);
        }
        break;
      case 'classes':
        poner(j, 'efectosDeLaPasiva', l);
        break;
      case 'subrazas':
        j['subraza'] = { ...j['subraza'] };
        poner(j['subraza'], 'efectosDeLaPasiva', l);
        break;
      case 'subclasses': {
        const sub = { ...j['subclass'] };
        sub['efectos'] = { ...(sub['efectos'] ?? {}), [clave]: l };
        j['subclass'] = sub;
        break;
      }
      case 'weapons':
        poner(j, 'efectos', [...((j['efectos'] ?? []) as Json[]).filter(esMejoraDelArma), ...l]);
        break;
      case 'enemyWeapons':
        poner(j, 'efectos', l);
        break;
      default:
        poner(j, 'efecto', l);
    }
  }
  if (tipo === 'subclasses') {
    // Solo de los huecos que se usan y con algo dentro, como _huecoEnUso en la app.
    const sub = j['subclass'];
    const usados = new Set<string>(enUso);
    const quedan = Object.fromEntries(
      Object.entries((sub['efectos'] ?? {}) as Record<string, Json[]>).filter(([k, l]) => usados.has(k) && l.length),
    );
    if (Object.keys(quedan).length) sub['efectos'] = quedan;
    else delete sub['efectos'];
  }
  return j;
}
