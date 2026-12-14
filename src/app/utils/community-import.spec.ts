import { describe, expect, it } from 'vitest';
import { REGLAS } from '../data/creation-rules.data';
import { cuantas } from './my-creations';
import {
  Procedencia, anadirALaCopia, apuntarDescarga, contenidoDe, descargaDe, entradaDeSubclase, entradaDeSubraza,
  hayVersionNueva, huellaDe, laTienes, traerVersionNueva,
  publicacionesQueTienes, razaDeLaComunidad,
} from './community-import';

/** La huella de una pieza de ejemplo: la app tiene que dar la misma. */
const HUELLA_DE_REFERENCIA = '5d61de57';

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

  describe('de qué publicación viene', () => {
    const de: Procedencia = {
      postId: 'p1', tipo: 'coleccion', titulo: 'Pack', autor: 'Ana', autorId: 'u1', version: '1.0',
    };
    const pack = contenidoDe('coleccion', 'Pack', {
      passives: [{ nombre: 'Tenaz' }],
      subclasses: [{ clasePadre: 'Mago', nombre: 'Runas' }],
    });

    it('se apunta con las piezas que entraron, y no cuenta como creación', () => {
      const r = anadirALaCopia({ passives: [{ nombre: 'tenaz' }] }, pack);
      expect(r.piezas).toEqual([{ tipo: 'subclasses', clave: 'Mago/Runas', huella: expect.any(String) }]);
      const copia = apuntarDescarga(r.copia, de, r.piezas, new Date('2026-03-01T10:00:00Z'));
      expect(descargaDe(copia, 'p1')).toEqual({
        postId: 'p1', tipo: 'coleccion', titulo: 'Pack', autor: 'Ana', autorId: 'u1', version: '1.0',
        anadidaEl: '2026-03-01T10:00:00.000Z',
        piezas: [{ tipo: 'subclasses', clave: 'Mago/Runas', huella: expect.any(String) }],
      });
      expect(cuantas(copia)).toBe(2);
    });

    it('volver a añadir de la misma publicación suma piezas en el mismo apunte', () => {
      let copia = apuntarDescarga({}, de, [{ tipo: 'passives', clave: 'Tenaz' }]);
      const dos = [{ tipo: 'passives', clave: 'Tenaz' }, { tipo: 'weapons', clave: 'Hacha' }];
      copia = apuntarDescarga(copia, de, dos);
      expect(copia['descargas']).toHaveLength(1);
      expect(descargaDe(copia, 'p1')!['piezas']).toHaveLength(2);
      expect(apuntarDescarga(copia, de, [])).toBe(copia);
    });

    it('la tienes mientras siga en tu copia lo que trae', () => {
      const r = anadirALaCopia({}, pack);
      const copia = apuntarDescarga(r.copia, de, r.piezas);
      expect(laTienes(copia, 'p1', pack)).toBe(true);
      expect(publicacionesQueTienes(copia)).toEqual(new Set(['p1']));
      // De otra publicación no.
      expect(laTienes(copia, 'p2', pack)).toBe(false);
      // Borrada una pieza, la colección ya no está entera, pero sigue marcada.
      const sinRunas = { ...copia, subclasses: [] };
      expect(laTienes(sinRunas, 'p1', pack)).toBe(false);
      expect(publicacionesQueTienes(sinRunas).has('p1')).toBe(true);
      // Borrado todo, ni lo uno ni lo otro.
      expect(publicacionesQueTienes({ ...sinRunas, passives: [] }).size).toBe(0);
    });

    it('una campaña se reconoce por el id que se le dio al entrar', () => {
      const campana = contenidoDe('campana', 'La cripta', {});
      const r = anadirALaCopia({}, campana);
      const copia = apuntarDescarga(r.copia, { ...de, tipo: 'campana' }, r.piezas);
      expect(laTienes(copia, 'p1', campana)).toBe(true);
      expect(laTienes({ ...copia, campaigns: [] }, 'p1', campana)).toBe(false);
    });

    it('avisa si el autor la cambió después de añadirla', () => {
      const pieza = [{ tipo: 'weapons', clave: 'Hacha' }];
      const conFecha = apuntarDescarga({}, { ...de, actualizada: '2026-03-01T10:00:00Z' }, pieza);
      const apunte = descargaDe(conFecha, 'p1');
      expect(apunte!['actualizadaEl']).toBe('2026-03-01T10:00:00Z');
      expect(hayVersionNueva(apunte, '2026-03-01T10:00:00+00:00')).toBe(false);
      expect(hayVersionNueva(apunte, '2026-03-02T08:00:00+00:00')).toBe(true);
      // Sin la columna en el servidor no se sabe: no se avisa.
      expect(hayVersionNueva(apunte, undefined)).toBe(false);
      // Los apuntes de antes de tenerla se comparan con cuándo se añadieron.
      const viejo = { postId: 'p1', anadidaEl: '2026-03-05T00:00:00.000Z' };
      expect(hayVersionNueva(viejo, '2026-03-01T00:00:00+00:00')).toBe(false);
      expect(hayVersionNueva(viejo, '2026-03-06T00:00:00+00:00')).toBe(true);
    });
  });

  describe('traer la versión nueva', () => {
    it('la huella no depende del orden de las claves y coincide con la de la app', () => {
      expect(huellaDe({ b: [1, 2.5, 'ñ'], a: { y: null, x: true } }))
        .toBe(huellaDe({ a: { x: true, y: null }, b: [1, 2.5, 'ñ'] }));
      // El mismo valor fijo está en test/community_downloads_test.dart.
      expect(huellaDe({ nombre: 'Hacha', dano: '1d8', peso: 3, precio: 2.5, tags: ['ñ', '\n'] }))
        .toBe(HUELLA_DE_REFERENCIA);
    });

    const de: Procedencia = { postId: 'p1', tipo: 'coleccion', titulo: 'Pack', autor: 'Ana', autorId: 'u1' };
    const v1 = contenidoDe('coleccion', 'Pack', {
      races: [{ nombre: 'Gnomo', definicion: 'v1' }],
      subrazas: [{ razaPadre: 'Gnomo', nombre: 'Del bosque' }],
      weapons: [{ nombre: 'Hacha', dano: '1d8' }, { nombre: 'Maza', dano: '1d6' }],
    });
    const r1 = anadirALaCopia({}, v1);
    const bajada = apuntarDescarga(r1.copia, de, r1.piezas);

    it('sin cambios no trae nada', () => {
      const r = traerVersionNueva(bajada, v1, descargaDe(bajada, 'p1'));
      expect(r.iguales).toBe(4);
      expect(r.copias + r.nuevas).toBe(0);
      expect(r.copia).toEqual(bajada);
      // Pero el apunte se pone al día, para que deje de avisar.
      const alDia = apuntarDescarga(r.copia, { ...de, actualizada: '2026-05-01T00:00:00Z' }, r.piezas);
      expect(hayVersionNueva(descargaDe(alDia, 'p1'), '2026-05-01T00:00:00Z')).toBe(false);
    });

    it('lo cambiado entra como copia, lo nuevo tal cual y lo borrado sin cambios no vuelve', () => {
      const sinMaza = { ...bajada, weapons: bajada['weapons'].filter((w) => w['nombre'] !== 'Maza') };
      const v2 = contenidoDe('coleccion', 'Pack', {
        races: [{ nombre: 'Gnomo', definicion: 'v2' }],
        subrazas: [{ razaPadre: 'Gnomo', nombre: 'Del bosque', pasiva: 'nueva' }],
        weapons: [{ nombre: 'Hacha', dano: '1d10' }, { nombre: 'Maza', dano: '1d6' },
          { nombre: 'Arco', dano: '1d6' }],
      });
      const r = traerVersionNueva(sinMaza, v2, descargaDe(sinMaza, 'p1'));
      expect([r.copias, r.nuevas, r.iguales]).toEqual([2, 2, 1]);
      expect(r.copia['races'].map((x) => x['nombre'])).toEqual(['Gnomo', 'Gnomo (copia)']);
      // La subraza cambiada va bajo la raza copia (allí no choca: entra con su nombre).
      expect(r.copia['subrazas'].map((x) => `${x['parentRaceName']}/${x['subraza']['nombre']}`))
        .toEqual(['Gnomo/Del bosque', 'Gnomo (copia)/Del bosque']);
      expect(r.copia['weapons'].map((x) => [x['nombre'], x['dano']])).toEqual([
        ['Hacha', '1d8'], ['Hacha (copia)', '1d10'], ['Arco', '1d6'],
      ]);
      // Y la próxima vez lo traído cuenta como bajado.
      const despues = apuntarDescarga(r.copia, de, r.piezas);
      const otra = traerVersionNueva(despues, v2, descargaDe(despues, 'p1'));
      expect(otra.copias + otra.nuevas).toBe(0);
    });

    it('una segunda copia se numera', () => {
      const conCopia = { ...bajada, weapons: [...bajada['weapons'], { nombre: 'Hacha (copia)' }] };
      const v2 = contenidoDe('coleccion', 'Pack', { weapons: [{ nombre: 'Hacha', dano: '2d6' }] });
      const r = traerVersionNueva(conCopia, v2, descargaDe(conCopia, 'p1'));
      expect(r.copia['weapons'].at(-1)!['nombre']).toBe('Hacha (copia 2)');
    });
  });
});
