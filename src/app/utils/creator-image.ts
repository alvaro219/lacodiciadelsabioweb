// Las imágenes que pone quien crea contenido, preparadas como las prepara la
// app (creator_image_service.dart): recortadas al centro con la forma que les
// toca, nunca agrandadas, y subidas al bucket «creator-images», a la carpeta
// de quien las sube. Así una imagen puesta aquí se ve igual en el móvil.

export interface FormatoDeImagen {
  nombre: 'icono' | 'retrato' | 'banner';
  ancho: number;
  alto: number;
  /** El lado más corto que admite: por debajo se vería borroso. */
  minimo: number;
  png: boolean;
  carpeta: string;
  consejo: string;
}

export const FORMATOS_DE_IMAGEN: Record<FormatoDeImagen['nombre'], FormatoDeImagen> = {
  icono: {
    nombre: 'icono', ancho: 256, alto: 256, minimo: 64, png: true, carpeta: 'iconos',
    consejo: 'Cuadrada; se verá a 256×256. Mejor con el fondo transparente.',
  },
  retrato: {
    nombre: 'retrato', ancho: 512, alto: 512, minimo: 128, png: false, carpeta: 'retratos',
    consejo: 'Cuadrada; se verá a 512×512.',
  },
  banner: {
    nombre: 'banner', ancho: 1280, alto: 480, minimo: 320, png: false, carpeta: 'banners',
    consejo: 'Apaisada; se recorta a 1280×480.',
  },
};

export const MAX_BYTES_DE_ENTRADA = 15 * 1024 * 1024;

/** Por qué no se ha podido poner una imagen, dicho para quien juega. */
export class ImagenNoValida extends Error {}

export function extensionDe(f: FormatoDeImagen): string {
  return f.png ? 'png' : 'jpg';
}

export function mimeDe(f: FormatoDeImagen): string {
  return f.png ? 'image/png' : 'image/jpeg';
}

/**
 * El trozo central más grande con la forma de [f] y el tamaño al que se deja.
 * Es la cuenta de prepararImagen en la app; pura, para probarla sin canvas.
 */
export function recorteDe(ancho: number, alto: number, f: FormatoDeImagen) {
  if (Math.min(ancho, alto) < f.minimo) {
    throw new ImagenNoValida(`La imagen es demasiado pequeña: mínimo ${f.minimo} píxeles por lado `
      + `(tiene ${ancho}×${alto}).`);
  }
  const forma = f.ancho / f.alto;
  let w = ancho;
  let h = Math.round(w / forma);
  if (h > alto) {
    h = alto;
    w = Math.round(h * forma);
  }
  // Nunca se agranda: una pequeña se queda como está, con su forma.
  const encoge = w > f.ancho;
  return {
    x: Math.trunc((ancho - w) / 2),
    y: Math.trunc((alto - h) / 2),
    w,
    h,
    salidaAncho: encoge ? f.ancho : w,
    salidaAlto: encoge ? f.alto : h,
  };
}

/** Lee [archivo], lo recorta y lo deja listo para subir. */
export async function prepararImagen(archivo: Blob, f: FormatoDeImagen): Promise<Blob> {
  if (archivo.size > MAX_BYTES_DE_ENTRADA) throw new ImagenNoValida('La imagen pesa demasiado (máximo 15 MB).');
  let bitmap: ImageBitmap;
  try {
    // Gira la foto como dice su EXIF, igual que bakeOrientation en la app.
    bitmap = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
  } catch {
    throw new ImagenNoValida('No se ha podido leer la imagen.');
  }
  try {
    const r = recorteDe(bitmap.width, bitmap.height, f);
    const canvas = document.createElement('canvas');
    canvas.width = r.salidaAncho;
    canvas.height = r.salidaAlto;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (!f.png) {
      // El JPEG no tiene transparencia: lo transparente sale negro si no se pinta debajo.
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(bitmap, r.x, r.y, r.w, r.h, 0, 0, r.salidaAncho, r.salidaAlto);
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, mimeDe(f), f.png ? undefined : 0.82));
    if (!blob) throw new ImagenNoValida('No se ha podido preparar la imagen.');
    return blob;
  } finally {
    bitmap.close();
  }
}
