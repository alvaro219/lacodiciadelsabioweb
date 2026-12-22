import { recortarDescripcion } from './recortar-descripcion';

describe('recortarDescripcion', () => {
  it('deja igual lo que ya cabe', () => {
    expect(recortarDescripcion('Un país de fuego.')).toBe('Un país de fuego.');
  });

  it('no parte palabras y acaba en «…»', () => {
    const texto = 'Pyranthia es la tierra de los forjadores, donde cada familia dedica su vida a ' +
      'perfeccionar el arte elevado en templos de piedra volcánica junto a los ríos de lava.';
    const r = recortarDescripcion(texto);
    expect(r.length).toBeLessThanOrEqual(155);
    expect(r.endsWith('…')).toBe(true);
    const sinPuntos = r.slice(0, -1);
    expect(texto.startsWith(sinPuntos)).toBe(true);
    expect(texto.charAt(sinPuntos.length)).toBe(' ');
  });

  it('quita la coma o el punto de antes de los «…»', () => {
    expect(recortarDescripcion('uno dos, tres cuatro', 10)).toBe('uno dos…');
  });

  it('corta a pelo si no hay espacios', () => {
    expect(recortarDescripcion('a'.repeat(200)).length).toBe(155);
  });
});
