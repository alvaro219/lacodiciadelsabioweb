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
import { Copia, Json, esCondicionOficial, fechaComoDart } from './my-creations';

export interface Anadido {
  copia: Copia;
  /** Las que han entrado. */
  nuevas: number;
  /** Las que ya tenías y se han dejado como estaban. */
  yaEstaban: number;
  errores: string[];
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
  return { [clave]: [tipo === 'campana' ? { ...d, name: d['name'] ?? titulo } : { ...d, nombre: titulo }] };
}

/** [copia] con lo que trae [contenido] añadido, sin pisar nada de lo que ya hay. */
export function anadirALaCopia(copia: Copia, contenido: Copia, ahora = new Date()): Anadido {
  const nueva: Copia = { ...copia };
  let nuevas = 0;
  let yaEstaban = 0;
  const errores: string[] = [];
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
        nuevas++;
      } catch (e: any) {
        errores.push(e?.message ?? 'algo no se pudo leer');
      }
    }
    if (suyas.length) nueva[tipo] = suyas;
  }
  return { copia: nueva, nuevas, yaEstaban, errores };
}
