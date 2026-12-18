import { Novedad } from '../models/novedad.model';

/** Una imagen ya usada en alguna novedad, para volver a elegirla sin subirla otra vez. */
export interface ImagenUsada {
  /** La dirección que se usará: la de la novedad más reciente que la lleva. */
  url: string;
  /** Las novedades que la llevan, de la más reciente a la más antigua. */
  titulos: string[];
  /** Las etiquetas de esas novedades, sin repetir. */
  tags: string[];
  /** Cuándo salió la última novedad que la lleva (ms). */
  ultima: number;
  /** Cuántas etiquetas comparte con las de la novedad que se está escribiendo. */
  coincidencias: number;
}

const cuando = (n: Novedad) => {
  const t = new Date(n.published_at ?? n.created_at ?? 0).getTime();
  return isNaN(t) ? 0 : t;
};

const normaliza = (t: string) =>
  t.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/**
 * Las imágenes de las novedades, una por dirección. Si se conoce lo que pesa
 * cada archivo, las que pesan exactamente lo mismo se tratan como la misma
 * imagen: así una imagen que se subió varias veces sale una sola vez.
 *
 * Van primero las que comparten más etiquetas con la novedad que se está
 * escribiendo (la del Grimorio para una del Grimorio) y, a igualdad, la
 * usada más recientemente.
 */
export function imagenesUsadas(
  novedades: Novedad[],
  etiquetas: string[] = [],
  pesos: ReadonlyMap<string, number> = new Map(),
): ImagenUsada[] {
  const grupos = new Map<string, Novedad[]>();
  for (const n of [...novedades].sort((a, b) => cuando(b) - cuando(a))) {
    const url = n.image_url?.trim();
    if (!url) continue;
    const peso = pesos.get(url);
    const clave = peso ? `peso:${peso}` : `url:${url}`;
    grupos.set(clave, [...(grupos.get(clave) ?? []), n]);
  }

  const buscadas = new Set(etiquetas.map(normaliza).filter(Boolean));
  return [...grupos.values()]
    .map((ns) => {
      const tags = [...new Set(ns.flatMap((n) => n.tags ?? []))];
      return {
        url: ns[0].image_url!.trim(),
        titulos: ns.map((n) => n.title),
        tags,
        ultima: cuando(ns[0]),
        coincidencias: tags.filter((t) => buscadas.has(normaliza(t))).length,
      };
    })
    .sort((a, b) => b.coincidencias - a.coincidencias || b.ultima - a.ultima);
}

/**
 * Lo que pesa una imagen pública, sin descargarla: el tamaño de la respuesta
 * a una petición HEAD. Null si no se puede saber.
 */
export async function pesoDeLaImagen(url: string): Promise<number | null> {
  try {
    const res = await fetch(url, { method: 'HEAD' });
    const peso = Number(res.headers.get('content-length'));
    return res.ok && peso > 0 ? peso : null;
  } catch {
    return null;
  }
}
