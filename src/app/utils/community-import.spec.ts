import { describe, expect, it } from 'vitest';
import { REGLAS } from '../data/creation-rules.data';
import { anadirALaCopia, contenidoDe, entradaDeSubclase, entradaDeSubraza, razaDeLaComunidad } from './community-import';

describe('Añadir lo de la Comunidad a la copia', () => {
  it('una subclase publicada con clasePadre se coloca bajo su clase', () => {
    expect(entradaDeSubclase({ clasePadre: 'Brujo', nombre: 'Pacto' })).toEqual({
      parentClassName: 'Brujo',
      subclass: { nombre: 'Pacto' },
    });
    expect(entradaDeSubclase({ nombre: 'Suelta' })['parentClassName']).toBe('Desconocida');
  });

  it('una subraza sin raza no entra', () => {
    expect(() => entradaDeSubraza({ nombre: 'Huérfana' })).toThrow();
    const r = entradaDeSubraza({ razaPadre: 'Elfo', nombre: 'Alto', velocidadOverride: 35 });
    expect(r).toEqual({
      parentRaceName: 'Elfo',
      subraza: { nombre: 'Alto', definicion: '', pasiva: '', rasgos: [], velocidad: 35 },
    });
  });

  it('una raza con los rasgos sueltos estrena su subraza estándar, con lo que hace su pasiva', () => {
    const efectos = [{ tipo: 'curar' }];
    const r = razaDeLaComunidad({ nombre: 'Gnomo', rasgos: ['Astuto'], efectosDeLaPasiva: efectos });
    expect(r['velocidad']).toBe(30);
    expect(r['tamano']).toBe('mediano');
    expect(r['efectosDeLaPasiva']).toEqual(efectos);
    expect(r['subrazas']).toEqual([
      { nombre: 'Gnomo', definicion: '', pasiva: '', rasgos: ['Astuto'], efectosDeLaPasiva: efectos },
    ]);
  });

  it('lo que ya tienes con ese nombre se deja como está', () => {
    const copia = { weapons: [{ nombre: 'Espada', dano: '1d8' }] };
    const r = anadirALaCopia(copia, contenidoDe('arma', 'Espada', { dano: '2d6' }));
    expect(r.nuevas).toBe(0);
    expect(r.yaEstaban).toBe(1);
    expect(r.copia['weapons']).toEqual([{ nombre: 'Espada', dano: '1d8' }]);
    // Y la copia que se pasó no se toca.
    const otra = anadirALaCopia(copia, contenidoDe('arma', 'Hacha', {}));
    expect(otra.nuevas).toBe(1);
    expect(copia.weapons).toHaveLength(1);
  });

  it('lo que se llama como algo del juego no entra', () => {
    const oficial = REGLAS.habilidadesOficiales[0];
    const r = anadirALaCopia({}, contenidoDe('habilidad', oficial.toUpperCase(), {}));
    expect(r.nuevas).toBe(0);
    expect(r.errores[0]).toContain('del juego');
    expect(r.copia['abilities']).toBeUndefined();
    const c = anadirALaCopia({}, { conditions: [{ name: ' miedo ' }] });
    expect(c.nuevas).toBe(0);
    expect(c.errores).toHaveLength(1);
  });

  it('una campaña entra con id y fechas', () => {
    const ahora = new Date(2026, 0, 2, 3, 4, 5);
    const r = anadirALaCopia({}, contenidoDe('campana', 'La cripta', { capitulos: [] }), ahora);
    const c = r.copia['campaigns']![0];
    expect(c['name']).toBe('La cripta');
    expect(c['id']).toMatch(/^\d+$/);
    expect(c['createdAt']).toBe(c['updatedAt']);
  });

  it('una colección trae solo lo que la copia sabe guardar', () => {
    const contenido = contenidoDe('coleccion', 'Pack', {
      passives: [{ nombre: 'Tenaz' }],
      subclasses: [{ clasePadre: 'Mago', nombre: 'Runas' }],
      cosaRara: [{ nombre: 'x' }],
      weapons: 'no es una lista',
    });
    expect(Object.keys(contenido).sort()).toEqual(['passives', 'subclasses']);
    const r = anadirALaCopia({}, contenido);
    expect(r.nuevas).toBe(2);
    expect(r.copia['subclasses']).toEqual([{ parentClassName: 'Mago', subclass: { nombre: 'Runas' } }]);
  });
});
