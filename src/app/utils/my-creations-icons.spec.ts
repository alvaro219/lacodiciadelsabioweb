import { describe, expect, it } from 'vitest';
import ICONOS from '../data/game/material-icons.json';
import { REGLAS } from '../data/creation-rules.data';
import { claseDesdeForm, condicionDesdeForm, formDeClase, formDeCondicion, formDeRaza, razaDesdeForm } from './my-creations';

describe('iconos', () => {
  it('cada icono que ofrece la app tiene su dibujo en la web', () => {
    const todos = [...REGLAS.iconosDeRaza, ...REGLAS.iconosDeClase, ...REGLAS.iconosDeCondicion];
    for (const cp of todos) expect((ICONOS as Record<string, unknown>)[cp], `icono ${cp.toString(16)}`).toBeTruthy();
    expect(REGLAS.iconosDeCondicion[0]).toBe(REGLAS.iconoDeCondicion);
  });

  it('raza y clase guardan el icono elegido y sin elegir no lo escriben', () => {
    const cp = REGLAS.iconosDeRaza[3];
    const r = razaDesdeForm({ ...formDeRaza(), nombre: 'R', icono: cp });
    expect(r['iconCodePoint']).toBe(cp);
    expect(formDeRaza(r).icono).toBe(cp);
    expect('iconCodePoint' in razaDesdeForm({ ...formDeRaza(), nombre: 'R' })).toBe(false);

    const c = claseDesdeForm({ ...formDeClase(), nombre: 'C', icono: REGLAS.iconosDeClase[0] });
    expect(c['iconCodePoint']).toBe(REGLAS.iconosDeClase[0]);
    expect(formDeClase(c).icono).toBe(REGLAS.iconosDeClase[0]);
  });

  it('una condición conserva su icono al editarla', () => {
    const cp = REGLAS.iconosDeCondicion[5];
    const antes = { name: 'X', iconCodePoint: cp };
    expect(condicionDesdeForm(formDeCondicion(antes), antes)['iconCodePoint']).toBe(cp);
  });
});
