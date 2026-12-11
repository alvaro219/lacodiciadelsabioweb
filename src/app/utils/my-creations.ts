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

export type Json = Record<string, any>;
export type Copia = Record<string, Json[]>;

/** Los tipos que se pueden crear desde la web, con su clave en la copia. */
export type TipoEditable = 'races' | 'subrazas' | 'accessories' | 'weapons' | 'conditions';

export const TIPOS_EDITABLES: { tipo: TipoEditable; nombre: string; plural: string; icono: string }[] = [
  { tipo: 'races', nombre: 'raza', plural: 'Razas', icono: '🌍' },
  { tipo: 'subrazas', nombre: 'subraza', plural: 'Subrazas', icono: '🧬' },
  { tipo: 'accessories', nombre: 'accesorio', plural: 'Accesorios', icono: '💍' },
  { tipo: 'weapons', nombre: 'arma', plural: 'Armas', icono: '⚔️' },
  { tipo: 'conditions', nombre: 'condición', plural: 'Condiciones', icono: '🌀' },
];

/** Todo lo que puede llevar la copia, en el orden en que se enseña. */
export const TIPOS_DE_LA_COPIA: { tipo: string; plural: string; icono: string }[] = [
  ...TIPOS_EDITABLES,
  { tipo: 'classes', plural: 'Clases', icono: '🎯' },
  { tipo: 'subclasses', plural: 'Subclases', icono: '⚡' },
  { tipo: 'abilities', plural: 'Habilidades', icono: '✨' },
  { tipo: 'passives', plural: 'Pasivas', icono: '🔮' },
  { tipo: 'enemies', plural: 'Enemigos', icono: '👹' },
  { tipo: 'enemyTypes', plural: 'Tipos de enemigo', icono: '🐉' },
  { tipo: 'enemyWeapons', plural: 'Armas de enemigo', icono: '🗡️' },
  { tipo: 'campaigns', plural: 'Campañas', icono: '📜' },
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
  return Object.values(copia).reduce((n, l) => n + l.length, 0);
}

/**
 * Si se puede crear otra de ese tipo. Como en la app: sin Premium, una de
 * cada tipo; con Premium, las que quieras.
 */
export function puedeCrear(copia: Copia, tipo: TipoEditable, premium: boolean): boolean {
  return premium || (copia[tipo]?.length ?? 0) < 1;
}

/**
 * La copia con [item] guardado: sustituye al que tenía [claveAnterior] o, si
 * es nuevo, se añade al final. Falla si ya hay otro con el mismo nombre.
 *
 * Renombrar una raza lleva sus subrazas al nombre nuevo, igual que en la app
 * (updateCustomRace): si no, se quedarían colgando de una raza que no existe.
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
}

/** La mejora de quien la usa que guardan las del catálogo («+1 a impactar»). */
function esMejoraDelArma(e: Json): boolean {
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
    iconCodePoint: anterior?.['iconCodePoint'] ?? REGLAS.iconoDeCondicion,
    gradientColors: Array.isArray(colores) && colores[0] === f.color ? colores : [f.color, f.color, f.color],
  });
}

/** Si el nombre es el de una condición del juego: manda la oficial y la suya no haría nada. */
export function esCondicionOficial(nombre: string): boolean {
  const n = nombre.trim().toLowerCase();
  return REGLAS.condicionesOficiales.some((c) => c.toLowerCase() === n);
}
