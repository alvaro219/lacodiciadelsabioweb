import { Novedad } from '../models/novedad.model';
import { imagenesUsadas } from './novedad-images';

const nov = (title: string, image_url: string | null, published_at: string, tags: string[] = []): Novedad => ({
  title,
  body: '',
  image_url,
  published_at,
  tags,
});

describe('imagenesUsadas', () => {
  const novedades = [
    nov('El Grimorio - El Explorador', 'https://x/grimorio-1.png', '2026-07-27', ['Grimorio', 'Escaramuzador']),
    nov('Taberna - Rumores', 'https://x/taberna-1.png', '2026-08-08', ['Taberna Wyverna']),
    nov('El Grimorio - El Ladrón', 'https://x/grimorio-2.png', '2026-08-03', ['Grimorio', 'Ladrón']),
    nov('Sin imagen', null, '2026-09-01', ['Guía']),
    nov('Guía de condiciones', 'https://x/guia.png', '2026-06-19', ['Guía']),
  ];

  it('deja fuera las novedades sin imagen y saca una por dirección', () => {
    const imgs = imagenesUsadas(novedades);
    expect(imgs.map((i) => i.url)).toEqual([
      'https://x/taberna-1.png',
      'https://x/grimorio-2.png',
      'https://x/grimorio-1.png',
      'https://x/guia.png',
    ]);
  });

  it('junta las copias de una misma imagen (mismo peso) y usa la dirección más reciente', () => {
    const pesos = new Map([
      ['https://x/grimorio-1.png', 931188],
      ['https://x/grimorio-2.png', 931188],
      ['https://x/taberna-1.png', 1104332],
    ]);
    const imgs = imagenesUsadas(novedades, [], pesos);
    expect(imgs.length).toBe(3);
    const grimorio = imgs.find((i) => i.titulos.length === 2)!;
    expect(grimorio.url).toBe('https://x/grimorio-2.png');
    expect(grimorio.titulos).toEqual(['El Grimorio - El Ladrón', 'El Grimorio - El Explorador']);
    expect(grimorio.tags).toEqual(['Grimorio', 'Ladrón', 'Escaramuzador']);
  });

  it('pone primero la que comparte etiquetas con la novedad que se escribe, sin mirar tildes ni mayúsculas', () => {
    const imgs = imagenesUsadas(novedades, ['grimorio', 'Luchador'], new Map());
    expect(imgs[0].url).toBe('https://x/grimorio-2.png');
    expect(imgs[0].coincidencias).toBe(1);
    expect(imagenesUsadas(novedades, ['GUIA'])[0].url).toBe('https://x/guia.png');
  });
});
