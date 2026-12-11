import { conEfectosEditados } from './my-creations';

const dano = { tipo: 'Damage', amount: 1, die: 6 };
const manual = { tipo: 'Manual', porQue: 'x' };

describe('lo que hace cada creación, puesto donde lo guarda la app', () => {
  it('sin tocar nada, la creación queda igual', () => {
    const j = { nombre: 'A', efecto: [manual] };
    expect(conEfectosEditados('accessories', j, {})).toEqual({ nombre: 'A', efecto: [manual] });
  });

  it('la pasiva de una raza va también en su subraza estándar, y no en las demás', () => {
    const j = { nombre: 'Elfo', subrazas: [{ nombre: 'Elfo' }, { nombre: 'Alto', efectosDeLaPasiva: [manual] }] };
    const r = conEfectosEditados('races', j, { pasiva: [dano] });
    expect(r['efectosDeLaPasiva']).toEqual([dano]);
    expect(r['subrazas'][0]['efectosDeLaPasiva']).toEqual([dano]);
    expect(r['subrazas'][1]['efectosDeLaPasiva']).toEqual([manual]);
  });

  it('vaciar lo que hace quita la clave, como la app', () => {
    const r = conEfectosEditados('classes', { nombre: 'A', efectosDeLaPasiva: [dano] }, { pasiva: [] });
    expect('efectosDeLaPasiva' in r).toBe(false);
    expect('efecto' in conEfectosEditados('conditions', { name: 'X', efecto: [dano] }, { efecto: [] })).toBe(false);
  });

  it('un arma conserva su «+ a impactar» y pone lo demás detrás', () => {
    const mejora = { tipo: 'MejoraAtaque', aQuien: 'quienLaUsa', sumaAlAtaque: 1 };
    const r = conEfectosEditados('weapons', { nombre: 'A', efectos: [mejora, manual] }, { efectos: [dano] });
    expect(r['efectos']).toEqual([mejora, dano]);
  });

  it('una subclase guarda lo de cada hueco, solo de los que usa y con algo dentro', () => {
    const j = { parentClassName: 'Mago', subclass: { nombre: 'B', efectos: { hap1: [manual], hap3: [manual] } } };
    const r = conEfectosEditados('subclasses', j, { hap2: [dano], had: [] }, ['hap1', 'hap2', 'has1', 'has2', 'had']);
    expect(r['subclass']['efectos']).toEqual({ hap1: [manual], hap2: [dano] });
  });

  it('las habilidades, pasivas y armas de enemigo usan su propia clave', () => {
    expect(conEfectosEditados('abilities', { nombre: 'A' }, { efecto: [dano] })['efecto']).toEqual([dano]);
    expect(conEfectosEditados('passives', { nombre: 'A' }, { efecto: [dano] })['efecto']).toEqual([dano]);
    expect(conEfectosEditados('enemyWeapons', { nombre: 'A' }, { efectos: [dano] })['efectos']).toEqual([dano]);
    expect(conEfectosEditados('subrazas', { subraza: { nombre: 'S' } }, { pasiva: [dano] })['subraza'])
      .toEqual({ nombre: 'S', efectosDeLaPasiva: [dano] });
  });
});
