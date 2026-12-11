import piezasJson from '../data/game/enemy-pieces.json';
import {
  PiezasDeEnemigo, armamentoDe, avisoDeLimite, enemigoDesdeForm, formDeEnemigo, piezasConLasTuyas, presupuestoDe,
  puedeCrear, puntosDe, reparoDe, vidaYEscudo,
} from './my-creations';

const oficiales = piezasJson as unknown as PiezasDeEnemigo;

describe('montar enemigos desde la web', () => {
  it('empieza como Avanzada: Goblin, Normal y los atributos de su tipo sin gastar nada', () => {
    const f = formDeEnemigo(null, oficiales);
    expect(f.tipo).toBe('Goblin');
    expect(f.tier).toBe('normal');
    expect(puntosDe(f, oficiales).total).toBe(0);
    expect(presupuestoDe('normal')).toBe(10);
    expect(presupuestoDe('minion')).toBe(5);
    expect(presupuestoDe('boss')).toBe(20);
  });

  it('cuenta lo gastado: atributos sobre la base y el nivel de cada pieza', () => {
    const f = formDeEnemigo(null, oficiales);
    f.atributos['fuerza'] += 2;
    f.atributos['carisma'] -= 1;
    f.habilidades = [oficiales.habilidades[0]];
    f.arma = oficiales.armas[0].arma;
    const p = puntosDe(f, oficiales);
    expect(p.atributos).toBe(1);
    expect(p.habilidades).toBe(oficiales.habilidades[0]['nivel']);
    expect(p.arma).toBe(oficiales.armas[0].arma['nivel']);
  });

  it('la vida y el escudo salen de la Constitución como en el generador', () => {
    expect(vidaYEscudo(10)).toEqual({ pv: 2, escudo: 1 });
    expect(vidaYEscudo(13)).toEqual({ pv: 5, escudo: 1 });
    expect(vidaYEscudo(9)).toEqual({ pv: 1, escudo: 1 });
    expect(vidaYEscudo(8)).toEqual({ pv: 1, escudo: 0 });
  });

  it('sale como GeneratedEnemy.toJson, con un retrato de su tipo, y abrirlo y guardarlo no lo cambia', () => {
    const f = formDeEnemigo(null, oficiales);
    f.nombre = ' Grishnak ';
    f.arma = oficiales.armas[0].arma;
    f.pasivas = [oficiales.pasivas[0]];
    const e = enemigoDesdeForm(f, oficiales, null, () => 0);
    const goblin = oficiales.tipos.find((t) => t['nombre'] === 'Goblin')!;
    expect(e['nombre']).toBe('Grishnak');
    expect(e['image']).toBe(goblin['images']?.[0] ?? null);
    expect(Object.keys(e['stats'])).toEqual(['fuerza', 'destreza', 'inteligencia', 'percepcion', 'constitucion', 'carisma']);
    expect(e['habilidades']).toEqual([]);
    expect(e['puntosPasivas']).toBe(oficiales.pasivas[0]['nivel']);

    const otraVez = enemigoDesdeForm(formDeEnemigo(e, oficiales), oficiales, e, () => 0.99);
    expect(otraVez).toEqual(e);
  });

  it('editar uno del generador conserva sus afinidades, su velocidad y atributos fuera de 4-18', () => {
    const antes = {
      nombre: 'Jefe', tipo: 'Goblin', tier: 'boss', stats: { fuerza: 20 }, habilidades: [], pasivas: [],
      arma: oficiales.armas[0].arma, pv: 2, escudo: 1, image: null, afinidades: [{ elemento: 'fuego' }], velocidad: 40,
    };
    const e = enemigoDesdeForm(formDeEnemigo(antes, oficiales), oficiales, antes);
    expect(e['stats']['fuerza']).toBe(20);
    expect(e['afinidades']).toEqual(antes.afinidades);
    expect(e['velocidad']).toBe(40);
    expect(e['image']).toBeNull();
  });

  it('lo tuyo entra detrás de lo oficial, sin lo exclusivo ni tipos que pisen uno oficial', () => {
    const piezas = piezasConLasTuyas(oficiales, {
      enemyTypes: [{ nombre: 'Goblin' }, { nombre: 'Gólem', armamento: 'pesada', familias: ['Completo'] }],
      abilities: [{ nombre: 'Mía', nivel: 1 }, { nombre: 'Solo suya', unique: true }],
      enemyWeapons: [{ nombre: 'Martillo', tipo: 'Pesadas', nivel: 2 }],
    });
    expect(piezas.tipos.filter((t) => t['nombre'] === 'Goblin')).toHaveLength(1);
    const golem = piezas.tipos.find((t) => t['nombre'] === 'Gólem')!;
    expect(golem['familiasQuePide']).toEqual([]);
    expect(golem['armasQuePide']).toEqual(['pesada']);
    expect(piezas.habilidades.at(-1)!['nombre']).toBe('Mía');
    expect(piezas.armas.at(-1)).toEqual({ arma: { nombre: 'Martillo', tipo: 'Pesadas', nivel: 2 }, armamento: 'pesada' });
    expect(armamentoDe('a distancia')).toBe('distancia');
  });

  it('avisa de lo que no encaja sin impedirlo', () => {
    const f = formDeEnemigo(null, oficiales);
    f.arma = oficiales.armas.find((a) => a.armamento === 'natural')!.arma;
    expect(reparoDe({ armamento: ['magica'] }, f, oficiales)).toMatch(/^Pide un arma mágicas y lleva/);
    expect(reparoDe({ armamento: ['natural'] }, f, oficiales)).toBeNull();
    expect(reparoDe({}, f, oficiales)).toBeNull();
  });

  it('sin Premium, hasta 10 enemigos', () => {
    const nueve = { enemies: Array.from({ length: 9 }, () => ({})) };
    expect(puedeCrear(nueve, 'enemies', false)).toBe(true);
    expect(puedeCrear({ enemies: [...nueve.enemies, {}] }, 'enemies', false)).toBe(false);
    expect(avisoDeLimite('enemies')).toContain('hasta 10 enemigos');
  });
});
