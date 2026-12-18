import { describe, expect, it } from 'vitest';
import { FORMATOS_DE_IMAGEN, ImagenNoValida, recorteDe } from './creator-image';
import { conImagen, imagenDe } from './my-creations';

const { icono, banner, retrato } = FORMATOS_DE_IMAGEN;

// Las mismas cuentas que prepararImagen en la app.
describe('cómo se recorta una imagen', () => {
  it('coge el cuadrado central de una foto apaisada y lo deja a 256', () => {
    expect(recorteDe(1000, 600, icono)).toEqual({ x: 200, y: 0, w: 600, h: 600, salidaAncho: 256, salidaAlto: 256 });
  });

  it('coge la franja central de una foto vertical para un banner', () => {
    expect(recorteDe(2000, 3000, banner)).toEqual({ x: 0, y: 1125, w: 2000, h: 750, salidaAncho: 1280, salidaAlto: 480 });
  });

  it('no agranda una imagen pequeña', () => {
    expect(recorteDe(200, 150, retrato)).toEqual({ x: 25, y: 0, w: 150, h: 150, salidaAncho: 150, salidaAlto: 150 });
  });

  it('rechaza las que son demasiado pequeñas', () => {
    expect(() => recorteDe(100, 300, retrato)).toThrow(ImagenNoValida);
  });
});

describe('dónde va la imagen de cada tipo', () => {
  const url = 'https://x/creator-images/u/iconos/1.png';

  it('en subrazas y subclases va dentro', () => {
    const s = conImagen('subrazas', { parentRaceName: 'Elfo', subraza: { nombre: 'Alto' } }, url);
    expect(s['subraza']['imagen']).toBe(url);
    expect(imagenDe('subrazas', s)).toBe(url);
    const c = conImagen('subclasses', { parentClassName: 'Mago', subclass: { nombre: 'X' } }, url);
    expect(c['subclass']['imagen']).toBe(url);
  });

  it('quitarla borra la clave, como la escribe la app', () => {
    expect('imagen' in conImagen('races', { nombre: 'R', imagen: url }, null)).toBe(false);
    expect('imagen' in conImagen('subrazas', { subraza: { nombre: 'S', imagen: url } }, null)['subraza']).toBe(false);
  });

  it('un enemigo va en «image» y sin retrato lleva uno de su tipo', () => {
    expect(conImagen('enemies', { tipo: 'Goblin' }, url)['image']).toBe(url);
    const piezas = { tipos: [{ nombre: 'Goblin', images: ['assets/a.webp', 'assets/b.webp'] }], habilidades: [], pasivas: [], armas: [] };
    expect(conImagen('enemies', { tipo: 'Goblin', image: url }, null, piezas, () => 0.9)['image']).toBe('assets/b.webp');
  });

  it('una campaña lo lleva en «imagen»', () => {
    expect(conImagen('campaigns', { id: '1', name: 'C' }, url)['imagen']).toBe(url);
  });
});
