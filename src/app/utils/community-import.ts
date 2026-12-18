// Añadir a tus creaciones lo publicado en la Comunidad, sin bajar ningún
// archivo: va directo a tu copia en la nube, que la app sincroniza sola (y al
// momento, si está abierta). Es lo que hace «Descargar» en la app.
//
// Las reglas son las de la importación de la app (importContent en
// custom_content_service.dart y community_import.dart), tipo por tipo: lo que
// ya tienes con ese nombre no se pisa, lo que se llama como algo del juego no
// entra (mandaría lo oficial) y las subrazas y subclases se colocan bajo su
// raza o clase.

import { REGLAS } from '../data/creation-rules.data';
import { CREATION_TYPE_INFO, CreationType } from '../models/social.model';
import { Copia, Json, claveDe, esCondicionOficial, fechaComoDart } from './my-creations';

export interface Anadido {
  copia: Copia;
  /** Las que han entrado. */
  nuevas: number;
  /** Las que ya tenías y se han dejado como estaban. */
  yaEstaban: number;
  errores: string[];
  /** Las que han entrado, por tipo de la copia y su clave (la de la sincronización). */
  piezas: PiezaDescargada[];
}

/**
 * La lista de la copia donde se apunta de qué publicación viene lo añadido.
 * Viaja con la copia como un tipo más, así que la app la guarda y la
 * sincroniza igual, pero no es una creación: no cuenta ni se enseña.
 */
export const DESCARGAS = 'descargas';

export interface PiezaDescargada {
  tipo: string;
  clave: string;
  /** La huella de la pieza tal como se publicó ([huellaDe]): si cambia, el autor la ha cambiado. */
  huella?: string;
}

/** Un json escrito siempre igual (claves en orden, enteros sin «.0»), como _huellaCanonica en la app. */
function canonico(v: unknown): string {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'number') return Number.isInteger(v) ? `${v}` : JSON.stringify(v);
  if (typeof v === 'string' || typeof v === 'boolean') return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(canonico).join(',')}]`;
  if (typeof v === 'object') {
    const o = v as Record<string, unknown>;
    const claves = Object.keys(o).filter((k) => o[k] !== undefined).sort();
    return `{${claves.map((k) => `${JSON.stringify(k)}:${canonico(o[k])}`).join(',')}}`;
  }
  return 'null';
}

/**
 * La huella de una pieza tal como viene en la publicación: FNV-1a de 32 bits
 * sobre su json canónico. La app (huellaDe en community_downloads.dart)
 * calcula la misma, así que da igual dónde se bajó.
 */
export function huellaDe(pieza: unknown): string {
  const s = canonico(pieza);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/** De qué publicación viene. */
export interface Procedencia {
  postId: string;
  tipo: CreationType;
  titulo: string;
  autor: string;
  autorId: string;
  version?: string | null;
  /** Cuándo cambió por última vez lo que trae (updated_at), si se sabe. */
  actualizada?: string | null;
}

const texto = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : `${v}`);
const entero = (v: unknown): number | null => {
  const n = typeof v === 'string' ? Number(v.trim()) : v;
  return typeof n === 'number' && Number.isFinite(n) ? Math.trunc(n) : null;
};
const rasgos = (v: unknown) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);
const imagen = (v: unknown) => (typeof v === 'string' && v ? v : null);
const efectos = (v: unknown) => (Array.isArray(v) && v.length ? v : null);

function sinNulos(j: Json): Json {
  return Object.fromEntries(Object.entries(j).filter(([, v]) => v != null));
}

/** CommunityImport.subraza: la web vieja la guardaba con velocidadOverride y tamanoOverride. */
export function subrazaDeLaComunidad(d: Json): Json {
  const nombre = texto(d['nombre']).trim();
  if (!nombre) throw new Error('la subraza no tiene nombre');
  const tamano = texto(d['tamano'] ?? d['tamanoOverride']).trim();
  return sinNulos({
    nombre,
    definicion: texto(d['definicion']),
    pasiva: texto(d['pasiva']),
    rasgos: rasgos(d['rasgos']),
    imagen: imagen(d['imagen']),
    velocidad: entero(d['velocidad'] ?? d['velocidadOverride']),
    tamano: tamano || null,
    efectosDeLaPasiva: efectos(d['efectosDeLaPasiva']),
  });
}

/**
 * CommunityImport.race: la publicada desde la app trae sus subrazas (la
 * primera, la estándar, con los rasgos); la de la web vieja, los rasgos
 * sueltos, y se le crea la estándar con ellos.
 */
export function razaDeLaComunidad(d: Json): Json {
  const nombre = texto(d['nombre']).trim();
  if (!nombre) throw new Error('la raza no tiene nombre');
  const suyas = Array.isArray(d['subrazas']) ? d['subrazas'].filter((s) => s && typeof s === 'object') : [];
  const subrazas = suyas.length
    ? suyas.map(subrazaDeLaComunidad)
    : [sinNulos({
      nombre,
      definicion: texto(d['definicion']),
      pasiva: texto(d['pasiva']),
      rasgos: rasgos(d['rasgos']),
      efectosDeLaPasiva: efectos(d['efectosDeLaPasiva']),
    })];
  const tamano = texto(d['tamano']).trim();
  return sinNulos({
    nombre,
    definicion: texto(d['definicion']),
    pasiva: texto(d['pasiva']),
    velocidad: entero(d['velocidad']) ?? 30,
    tamano: tamano || 'mediano',
    efectosDeLaPasiva: efectos(d['efectosDeLaPasiva']),
    subrazas,
    iconCodePoint: entero(d['iconCodePoint']),
    imagen: imagen(d['imagen']),
    colorValue: entero(d['colorValue']),
  });
}

/** CommunityImport.subrazaEntry: `{parentRaceName, subraza}`, venga como venga. */
export function entradaDeSubraza(d: Json): Json {
  const dentro = d['subraza'] && typeof d['subraza'] === 'object' ? d['subraza'] : d;
  const padre = texto(d['parentRaceName'] ?? d['razaPadre']).trim();
  if (!padre) throw new Error('la subraza no indica a qué raza pertenece');
  return { parentRaceName: padre, subraza: subrazaDeLaComunidad(dentro) };
}

/** _importSubclasses: `{parentClassName, subclass}`; la Comunidad la publica con «clasePadre» dentro. */
export function entradaDeSubclase(d: Json): Json {
  if (d['subclass'] && typeof d['subclass'] === 'object') {
    return { parentClassName: d['parentClassName'] ?? 'Desconocida', subclass: d['subclass'] };
  }
  const { clasePadre, ...subclass } = d;
  return { parentClassName: texto(clasePadre).trim() || 'Desconocida', subclass };
}

type Regla = {
  /** Cómo se reconoce una repetida. */
  clave: (j: Json) => string;
  /** La forma con la que la guarda la app; lanza si no vale. */
  forma?: (j: Json, ahora: Date) => Json;
  /** Por qué no entra aunque no esté repetida (se llama como algo del juego). */
  reparo?: (j: Json) => string | null;
};

const porNombre = (j: Json) => texto(j['nombre']).trim();
const sinMayusculas = (j: Json) => porNombre(j).toLowerCase();
const delJuego = (lista: string[], que: string) => (j: Json) => {
  const n = porNombre(j);
  return lista.some((o) => o.toLowerCase() === n.toLowerCase()) ? `«${n}» ya es ${que} del juego` : null;
};
const conNombre = (que: string) => (j: Json) => {
  if (!porNombre(j)) throw new Error(`${que} no tiene nombre`);
  return j;
};

const REGLAS_DE_IMPORTAR: Record<string, Regla> = {
  races: { clave: porNombre, forma: razaDeLaComunidad },
  classes: { clave: porNombre },
  subclasses: { clave: (j) => texto(j['subclass']?.['nombre']), forma: entradaDeSubclase },
  subrazas: {
    clave: (j) => `${j['parentRaceName']}|${j['subraza']?.['nombre']}`,
    forma: entradaDeSubraza,
  },
  accessories: { clave: porNombre },
  weapons: { clave: porNombre },
  enemies: { clave: porNombre },
  campaigns: {
    clave: (j) => texto(j['name']).trim(),
    // Con el id que traiga o con uno nuevo: sin id, dos descargas serían la misma campaña.
    forma: (j, ahora) => {
      if (!texto(j['name']).trim()) throw new Error('una campaña no tiene nombre');
      return {
        ...j,
        id: j['id'] ?? `${ahora.getTime() * 1000 + Math.floor(Math.random() * 1000)}`,
        createdAt: j['createdAt'] ?? fechaComoDart(ahora),
        updatedAt: fechaComoDart(ahora),
      };
    },
  },
  conditions: {
    clave: (j) => texto(j['name']).trim().toLowerCase(),
    forma: (j) => {
      if (!texto(j['name']).trim()) throw new Error('una condición no tiene nombre');
      return j;
    },
    reparo: (j) => (esCondicionOficial(texto(j['name']))
      ? `«${texto(j['name']).trim()}» ya es una condición del juego`
      : null),
  },
  abilities: {
    clave: sinMayusculas, forma: conNombre('una habilidad'),
    reparo: delJuego(REGLAS.habilidadesOficiales, 'una habilidad'),
  },
  passives: {
    clave: sinMayusculas, forma: conNombre('una pasiva'),
    reparo: delJuego(REGLAS.pasivasOficiales, 'una pasiva'),
  },
  enemyTypes: { clave: sinMayusculas },
  enemyWeapons: { clave: sinMayusculas },
};

/** Lo que trae una publicación, por clave de la copia: como buildDownloadPayload en la app. */
export function contenidoDe(tipo: CreationType, titulo: string, data: Json | null | undefined): Copia {
  const d = data ?? {};
  if (tipo === 'coleccion') {
    return Object.fromEntries(
      Object.entries(d).filter(([k, v]) => k in REGLAS_DE_IMPORTAR && Array.isArray(v)),
    ) as Copia;
  }
  const clave = CREATION_TYPE_INFO[tipo]?.exportKey;
  if (!clave) return {};
  // La campaña se llama como la publicación, igual que en la app.
  return { [clave]: [tipo === 'campana' ? { ...d, name: titulo } : { ...d, nombre: titulo }] };
}

/** [copia] con lo que trae [contenido] añadido, sin pisar nada de lo que ya hay. */
export function anadirALaCopia(copia: Copia, contenido: Copia, ahora = new Date()): Anadido {
  const nueva: Copia = { ...copia };
  let nuevas = 0;
  let yaEstaban = 0;
  const errores: string[] = [];
  const piezas: PiezaDescargada[] = [];
  for (const [tipo, lista] of Object.entries(contenido)) {
    const regla = REGLAS_DE_IMPORTAR[tipo];
    if (!regla || !Array.isArray(lista)) continue;
    const suyas = [...(nueva[tipo] ?? [])];
    const estan = new Set(suyas.map(regla.clave));
    for (const cruda of lista) {
      if (!cruda || typeof cruda !== 'object') continue;
      try {
        const reparo = regla.reparo?.(cruda);
        if (reparo) {
          errores.push(reparo);
          continue;
        }
        const j = regla.forma ? regla.forma(cruda, ahora) : cruda;
        const clave = regla.clave(j);
        if (estan.has(clave)) {
          yaEstaban++;
          continue;
        }
        estan.add(clave);
        suyas.push(j);
        piezas.push({ tipo, clave: claveDe(tipo, j), huella: huellaDe(cruda) });
        nuevas++;
      } catch (e: any) {
        errores.push(e?.message ?? 'algo no se pudo leer');
      }
    }
    if (suyas.length) nueva[tipo] = suyas;
  }
  return { copia: nueva, nuevas, yaEstaban, errores, piezas };
}

/**
 * [copia] con apuntado que [piezas] vienen de [de]. Una publicación tiene un
 * solo apunte: si se vuelve a añadir algo de ella (otra pieza de la
 * colección), se le suman las piezas y se pone al día.
 */
export function apuntarDescarga(
  copia: Copia, de: Procedencia, piezas: PiezaDescargada[], ahora = new Date(),
): Copia {
  if (!piezas.length) return copia;
  const lista = [...(copia[DESCARGAS] ?? [])];
  const i = lista.findIndex((r) => r['postId'] === de.postId);
  const antes = i < 0 ? null : lista[i];
  const todas: PiezaDescargada[] = [...(Array.isArray(antes?.['piezas']) ? antes['piezas'] : [])];
  for (const p of piezas) {
    const i = todas.findIndex((t) => t.tipo === p.tipo && t.clave === p.clave);
    if (i < 0) todas.push(p);
    else if (p.huella) todas[i] = p;
  }
  const registro: Json = {
    postId: de.postId,
    tipo: de.tipo,
    titulo: de.titulo,
    autor: de.autor,
    autorId: de.autorId,
    ...(de.version ? { version: de.version } : {}),
    ...(de.actualizada ? { actualizadaEl: de.actualizada } : {}),
    anadidaEl: ahora.toISOString(),
    piezas: todas,
  };
  if (i < 0) lista.push(registro);
  else lista[i] = registro;
  return { ...copia, [DESCARGAS]: lista };
}

/**
 * Si el autor ha cambiado lo que trae la publicación (su [actualizada])
 * después de que la añadieras. Se compara con la fecha del servidor que se
 * apuntó al añadirla; los apuntes de antes de tenerla, con cuándo se añadió.
 */
export function hayVersionNueva(apunte: Json | null, actualizada: string | null | undefined): boolean {
  if (!apunte || !actualizada) return false;
  const desde = Date.parse(`${apunte['actualizadaEl'] ?? apunte['anadidaEl'] ?? ''}`);
  const ahora = Date.parse(actualizada);
  return Number.isFinite(desde) && Number.isFinite(ahora) && ahora > desde;
}

/** Lo que ha pasado al traer la versión nueva. */
export interface Traido extends Anadido {
  /** Las que tenías y han cambiado: entran con «(copia)» al lado de la tuya. */
  copias: number;
  /** Las que no han cambiado desde que las bajaste: no se tocan. */
  iguales: number;
}

/** Lo que se le pone a la versión nueva cuando ya tienes una con ese nombre (sufijoDeCopia en la app). */
export function sufijoDeCopia(n: number): string {
  return n === 1 ? ' (copia)' : ` (copia ${n})`;
}

function renombrar(tipo: string, j: Json, n: number): Json {
  const suf = sufijoDeCopia(n);
  const dentro = tipo === 'subclasses' ? 'subclass' : tipo === 'subrazas' ? 'subraza' : null;
  if (dentro) return { ...j, [dentro]: { ...j[dentro], nombre: `${j[dentro]['nombre']}${suf}` } };
  if (tipo === 'campaigns') {
    return { ...j, name: `${j['name']}${suf}`, id: `${j['id']}_copia${n === 1 ? '' : n}` };
  }
  const campo = 'nombre' in j ? 'nombre' : 'name';
  return { ...j, [campo]: `${j[campo]}${suf}` };
}

/** Las razas y clases antes que lo demás: si van como copia, sus subrazas y subclases van con ellas. */
const PRIMERO = ['races', 'classes'];

/**
 * Trae lo que trae ahora una publicación que ya bajaste, sin pisar lo tuyo:
 *  · lo que no ha cambiado desde que lo bajaste (misma huella) se deja;
 *  · lo que ha cambiado y tienes, entra al lado como «(copia)»;
 *  · lo que no tienes (es nuevo o lo borraste), entra tal cual.
 * Las subrazas y subclases de una raza o clase que entra como copia van
 * bajo la copia. [apunte] es el de la publicación, con las huellas de lo
 * que bajaste; los de antes de tener huellas cuentan todo como cambiado.
 */
export function traerVersionNueva(
  copia: Copia, contenido: Copia, apunte: Json | null, ahora = new Date(),
): Traido {
  const nueva: Copia = { ...copia };
  let nuevas = 0;
  let copias = 0;
  let iguales = 0;
  const errores: string[] = [];
  const piezas: PiezaDescargada[] = [];
  const bajadas: PiezaDescargada[] = Array.isArray(apunte?.['piezas']) ? apunte!['piezas'] : [];
  const padres: Record<string, Map<string, string>> = { races: new Map(), classes: new Map() };
  const tipos = Object.keys(contenido).sort((a, b) => +!PRIMERO.includes(a) - +!PRIMERO.includes(b));

  for (const tipo of tipos) {
    const regla = REGLAS_DE_IMPORTAR[tipo];
    const lista = contenido[tipo];
    if (!regla || !Array.isArray(lista)) continue;
    const suyas = [...(nueva[tipo] ?? [])];
    const choca = (x: Json) =>
      suyas.some((s) => claveDe(tipo, s) === claveDe(tipo, x) || regla.clave(s) === regla.clave(x));
    for (const cruda of lista) {
      if (!cruda || typeof cruda !== 'object') continue;
      try {
        const reparo = regla.reparo?.(cruda);
        if (reparo) {
          errores.push(reparo);
          continue;
        }
        let j = regla.forma ? regla.forma(cruda, ahora) : cruda;
        const clave = claveDe(tipo, j);
        const huella = huellaDe(cruda);
        if (bajadas.some((p) => p.tipo === tipo && p.clave === clave && p.huella === huella)) {
          iguales++;
          // Se apunta igual: así el apunte queda al día y deja de avisar.
          piezas.push({ tipo, clave, huella });
          continue;
        }
        if (tipo === 'subrazas' && padres['races'].has(j['parentRaceName'])) {
          j = { ...j, parentRaceName: padres['races'].get(j['parentRaceName']) };
        }
        if (tipo === 'subclasses' && padres['classes'].has(j['parentClassName'])) {
          j = { ...j, parentClassName: padres['classes'].get(j['parentClassName']) };
        }
        if (choca(j)) {
          let n = 1;
          let otra = renombrar(tipo, j, n);
          while (choca(otra)) otra = renombrar(tipo, j, ++n);
          padres[tipo]?.set(`${j['nombre']}`, `${otra['nombre']}`);
          j = otra;
          copias++;
          piezas.push({ tipo, clave: claveDe(tipo, j) });
        } else {
          nuevas++;
        }
        suyas.push(j);
        piezas.push({ tipo, clave, huella });
      } catch (e: any) {
        errores.push(e?.message ?? 'algo no se pudo leer');
      }
    }
    if (suyas.length) nueva[tipo] = suyas;
  }
  return { copia: nueva, nuevas, copias, iguales, yaEstaban: 0, errores, piezas };
}

/** El apunte de [postId] en [copia], o null. */
export function descargaDe(copia: Copia | null, postId: string): Json | null {
  return copia?.[DESCARGAS]?.find((r) => r['postId'] === postId) ?? null;
}

/**
 * Si lo que trae [contenido] está en tu copia y algo de ello vino de
 * [postId]: lo que ya tenías por tu cuenta, o borraste, no lo convierte en
 * tuyo de esa publicación.
 */
export function laTienes(copia: Copia | null, postId: string, contenido: Copia): boolean {
  if (!copia || !descargaDe(copia, postId)) return false;
  const hay = (tipo: string, clave: string) => (copia[tipo] ?? []).some((j) => claveDe(tipo, j) === clave);
  let alguna = false;
  for (const [tipo, lista] of Object.entries(contenido)) {
    const regla = REGLAS_DE_IMPORTAR[tipo];
    if (!regla) continue;
    for (const cruda of lista) {
      if (!cruda || typeof cruda !== 'object' || regla.reparo?.(cruda)) continue;
      let j: Json;
      try {
        j = regla.forma ? regla.forma(cruda, new Date(0)) : cruda;
      } catch {
        continue;
      }
      // Las campañas se apuntan con el id que se les da al entrar: van por el apunte.
      if (tipo === 'campaigns') continue;
      if (!hay(tipo, claveDe(tipo, j))) return false;
      alguna = true;
    }
  }
  if (alguna) return true;
  // Solo campañas (o nada que se pueda comprobar): basta con que siga alguna de las apuntadas.
  const piezas = descargaDe(copia, postId)!['piezas'];
  return Array.isArray(piezas) && piezas.some((p: PiezaDescargada) => hay(p.tipo, p.clave));
}

/** Las publicaciones de las que sigue habiendo algo en tu copia: para marcarlas en la lista. */
export function publicacionesQueTienes(copia: Copia | null): Set<string> {
  const out = new Set<string>();
  for (const r of copia?.[DESCARGAS] ?? []) {
    const piezas = Array.isArray(r['piezas']) ? r['piezas'] : [];
    const sigue = piezas.some((p: PiezaDescargada) =>
      (copia![p.tipo] ?? []).some((j) => claveDe(p.tipo, j) === p.clave));
    if (sigue && typeof r['postId'] === 'string') out.add(r['postId']);
  }
  return out;
}
