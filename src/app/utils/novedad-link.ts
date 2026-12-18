import { Novedad } from '../models/novedad.model';

/** La web publicada: los enlaces de las alertas abren aquí, también desde la app. */
export const WEB_URL = 'https://alvaro219.github.io/lacodiciadelsabioweb';

/** La dirección de una novedad: su título y el principio de su id («mi-titulo-1a2b3c4d»). */
export function novedadSlug(title: string, id: string): string {
  const base = title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${base}-${id.slice(0, 8)}`;
}

/** El enlace completo a una novedad en la web publicada. */
export function novedadUrl(nov: Pick<Novedad, 'title' | 'id'>): string {
  return `${WEB_URL}/novedades/${novedadSlug(nov.title, nov.id!)}`;
}

/**
 * Si una dirección es la de esta novedad. Basta con que acabe en el principio
 * de su id: así un enlace sigue valiendo aunque luego se cambie el título.
 */
export function esLaNovedad(slug: string, nov: Pick<Novedad, 'title' | 'id'>): boolean {
  if (!nov.id || !slug) return false;
  const corto = nov.id.slice(0, 8);
  return slug === nov.id || slug === corto || slug.endsWith(`-${corto}`);
}

/** La novedad a la que lleva un enlace de la web, o undefined si no lleva a ninguna. */
export function novedadDelEnlace<T extends Pick<Novedad, 'title' | 'id'>>(
  enlace: string | null | undefined,
  novedades: T[],
): T | undefined {
  const m = /\/novedades\/([^/?#]+)/.exec(enlace ?? '');
  return m ? novedades.find((n) => esLaNovedad(decodeURIComponent(m[1]), n)) : undefined;
}
