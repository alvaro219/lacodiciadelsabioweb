import {
  armaDeEnemigoDesdeForm, costeEscrito, formDeArmaDeEnemigo, formDeHabilidad, formDePasiva, formDeTipoDeEnemigo,
  habilidadDesdeForm, pasivaDesdeForm, puedeCrear, tipoDeEnemigoDesdeForm,
} from './my-creations';

describe('piezas de enemigo desde la web', () => {
  it('una habilidad sale como la guarda la app, con su coste escrito', () => {
    const f = { ...formDeHabilidad(), nombre: 'Zarpazo', descripcion: 'Araña', acciones: 1, mana: 2,
      alcances: ['range5'], formas: ['melee'] };
    expect(costeEscrito(f)).toBe('🟢, 💧💧');
    expect(habilidadDesdeForm(f)).toEqual({
      nombre: 'Zarpazo', descripcion: 'Araña', tipo: 'Luchador', coste: '🟢, 💧💧', nivel: 1,
      actionCost: 1, reactionCost: 0, manaCost: 2, restriction: 'none', properties: ['range5', 'melee'],
    });
  });

  it('una reacción gratis se escribe con 🔶 y conserva lo que no enseña el formulario', () => {
    const antes = { nombre: 'X', properties: ['secondaryAttack', 'range10'], efecto: [{ tipo: 'Manual', porQue: 'y' }], unique: true };
    const f = { ...formDeHabilidad(antes), acciones: 0, reaccion: 1 };
    expect(f.alcances).toEqual(['range10']);
    const h = habilidadDesdeForm(f, antes);
    expect(h['coste']).toBe('🔶');
    expect(h['actionCost']).toBe(0);
    expect(h['properties']).toEqual(['secondaryAttack', 'range10']);
    expect(h['efecto']).toEqual(antes.efecto);
    expect(h['unique']).toBe(true);
  });

  it('una pasiva', () => {
    expect(pasivaDesdeForm({ ...formDePasiva(), nombre: 'Piel dura', descripcion: 'Aguanta', nivel: 2 }))
      .toEqual({ nombre: 'Piel dura', descripcion: 'Aguanta', nivel: 2, tipo: 'Luchador' });
  });

  it('un arma de enemigo guarda su categoría por la etiqueta y lo que concede entero', () => {
    const pasiva = { nombre: 'Filo', descripcion: 'Corta', nivel: 1, tipo: 'Luchador' };
    const copia = { passives: [pasiva], abilities: [] };
    const f = { ...formDeArmaDeEnemigo(), nombre: 'Garfio', categoria: 'ligera', pasivas: ['Filo'] };
    const a = armaDeEnemigoDesdeForm(f, copia);
    expect(a['tipo']).toBe('Ligeras');
    expect(a['pasivas']).toEqual([pasiva]);
    expect(a['elemento']).toBeUndefined();
    expect(formDeArmaDeEnemigo(a).categoria).toBe('ligera');
  });

  it('un tipo de enemigo nuevo sale en todas las facciones y sin velocidad si es la de siempre', () => {
    const t = tipoDeEnemigoDesdeForm({ ...formDeTipoDeEnemigo(), nombre: 'Gólem' });
    expect(t['facciones']).toEqual(['todos']);
    expect(t['velocidad']).toBeUndefined();
    expect(t['deUsuario']).toBe(true);
    expect(t['atributos']).toEqual({ fuerza: 10, destreza: 10, inteligencia: 10, percepcion: 10, constitucion: 10, carisma: 10 });
    expect(tipoDeEnemigoDesdeForm({ ...formDeTipoDeEnemigo(t), velocidad: 40 }, t)['velocidad']).toBe(40);
  });

  it('sin Premium, una habilidad y una pasiva; las armas y tipos de enemigo, sin límite', () => {
    expect(puedeCrear({ abilities: [{}] }, 'abilities', false)).toBe(false);
    expect(puedeCrear({ enemyWeapons: [{}, {}] }, 'enemyWeapons', false)).toBe(true);
    expect(puedeCrear({ enemyTypes: [{}, {}] }, 'enemyTypes', false)).toBe(true);
  });
});
