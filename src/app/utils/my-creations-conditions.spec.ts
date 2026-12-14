import { describe, expect, it } from 'vitest';
import { condicionDesdeForm, formDeCondicion, mecanicaAJson, mecanicaDesdeJson } from './my-creations';

// Lo que se espera es lo que escribe MecanicaDeCondicion.toJson en la app.
describe('mecánica de una condición', () => {
  it('sin nada marcado no escribe mecánica', () => {
    const c = condicionDesdeForm({ ...formDeCondicion(), name: 'Escarcha', description: 'Frío' });
    expect('mecanica' in c).toBe(false);
  });

  it('escribe solo lo que dice algo, con el daño como {dado, momento}', () => {
    const f = formDeCondicion();
    f.mecanica = {
      ...f.mecanica, dado: 8, momento: 'start', margenAlRecibir: -1, teCortaLaAccion: true,
    };
    expect(condicionDesdeForm({ ...f, name: 'X' })['mecanica']).toEqual({
      dano: { dado: 8, momento: 'start' },
      margenAlRecibir: -1,
      teCortaLaAccion: true,
    });
  });

  it('lee lo que guarda la app y vuelve a dar lo mismo', () => {
    const j = {
      dano: { dado: 4, momento: 'end' },
      escudoAlEmpezar: -2,
      teAtacanConVentaja: true,
      desventajaEnTodo: true,
      desventajaEnHabilidades: true,
      ventajaEnSalvaciones: true,
      desventajaEnSalvaciones: true,
      sumaALasSalvaciones: 3,
      margenAlRecibir: 2,
      margenAlAtacar: -2,
      teCortaLaAccion: true,
    };
    expect(mecanicaAJson(mecanicaDesdeJson(j))).toEqual(j);
  });

  it('un daño sin dado es 1d6 al acabar, como en la app', () => {
    const m = mecanicaDesdeJson({ dano: {} });
    expect(m.dado).toBe(6);
    expect(m.momento).toBe('end');
  });

  it('quitarlo todo al editar borra la mecánica', () => {
    const antes = { name: 'Escarcha', mecanica: { desventajaEnTodo: true } };
    const f = formDeCondicion(antes);
    f.mecanica.desventajaEnTodo = false;
    expect('mecanica' in condicionDesdeForm(f, antes)).toBe(false);
  });

  it('conserva lo que no conoce de una app más nueva', () => {
    const antes = { name: 'Escarcha', mecanica: { algoNuevo: 3, teCortaLaAccion: true } };
    const f = formDeCondicion(antes);
    f.mecanica.teCortaLaAccion = false;
    expect(condicionDesdeForm(f, antes)['mecanica']).toEqual({ algoNuevo: 3 });
  });

  it('guarda el icono elegido', () => {
    expect(condicionDesdeForm({ ...formDeCondicion(), name: 'X', icono: 0xe123 })['iconCodePoint']).toBe(0xe123);
  });
});

describe('lo que concede un arma', () => {
  it('guarda las pasivas y habilidades enteras, y sin ninguna no escribe la clave', async () => {
    const { armaDesdeForm, formDeArma } = await import('./my-creations');
    const pasiva = { nombre: 'Sed de sangre', descripcion: 'x', tipo: 'Apoyo', nivel: 1 };
    const f = { ...formDeArma(), nombre: 'Colmillo', pasivas: [pasiva] };
    const a = armaDesdeForm(f);
    expect(a['pasivas']).toEqual([pasiva]);
    expect('habilidades' in a).toBe(false);

    const editada = formDeArma(a);
    expect(editada.pasivas).toEqual([pasiva]);
    expect('pasivas' in armaDesdeForm({ ...editada, pasivas: [] }, a)).toBe(false);
  });
});
