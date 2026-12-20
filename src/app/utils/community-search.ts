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
 * Busca un trozo del título, del autor o de una etiqueta. Las etiquetas se
 * buscan en `tags_text`, que las tiene todas juntas y en minúsculas
 * (supabase/social_posts_tags_search.sql en la app): en la lista el servidor
 * no sabe buscar trozos. El «#» de delante sobra.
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
  return `title.ilike.*${texto}*,username.ilike.*${texto}*,tags_text.ilike.*${texto}*`;
}
