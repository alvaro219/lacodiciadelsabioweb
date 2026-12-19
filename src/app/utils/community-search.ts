// La búsqueda y el orden de la Comunidad. Lo mismo que hace la app
// (filtroDeBusqueda y OrdenDeLaComunidad, en social_service.dart).

/** Qué va primero en la Comunidad. A igualdad, lo más nuevo. */
export type OrdenDeLaComunidad = 'recientes' | 'valorados' | 'descargados';

export const ORDENES: { id: OrdenDeLaComunidad; nombre: string; columna: string | null }[] = [
  { id: 'recientes', nombre: 'Recientes', columna: null },
  { id: 'valorados', nombre: 'Más valorados', columna: 'likes_count' },
  { id: 'descargados', nombre: 'Más descargados', columna: 'downloads_count' },
];

export function columnaDeOrden(orden: OrdenDeLaComunidad): string | null {
  return ORDENES.find(o => o.id === orden)?.columna ?? null;
}

/**
 * El filtro de la búsqueda, para `.or()` de PostgREST.
 *
 * Busca un trozo del título o del autor, y una etiqueta entera: las etiquetas
 * son una lista y el servidor no sabe buscar trozos dentro sin distinguir
 * mayúsculas, así que se prueba lo escrito en las formas en que la gente las
 * escribe («melee», «Melee», «Daño Explosivo»). El «#» de delante sobra.
 *
 * Fuera lo que rompería la sintaxis del filtro. Sin nada que buscar, null.
 */
export function filtroDeBusqueda(escrito: string | null | undefined): string | null {
  const texto = (escrito ?? '')
    .replace(/[,(){}"*\\]/g, ' ')
    .replace(/^\s*#+/, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!texto) return null;

  const mayuscula = (p: string) => (p ? p[0].toUpperCase() + p.slice(1).toLowerCase() : p);
  const formas = new Set([
    texto,
    texto.toLowerCase(),
    texto.toUpperCase(),
    mayuscula(texto),
    texto.split(' ').map(mayuscula).join(' '),
  ]);
  const etiquetas = [...formas].map(f => `"${f}"`).join(',');
  return `title.ilike.*${texto}*,username.ilike.*${texto}*,tags.ov.{${etiquetas}}`;
}
