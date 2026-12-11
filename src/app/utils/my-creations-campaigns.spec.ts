import {
  campanaDesdeForm, claveDe, fechaComoDart, formDeCampana, guardarEn, mover, nombreDe, puedeCrear,
} from './my-creations';

describe('escribir campañas desde la web', () => {
  const ahora = new Date(2026, 11, 11, 18, 5, 7, 42);

  it('una campaña nueva sale como UserCampaign.toJson', () => {
    const f = formDeCampana();
    f.name = ' La cripta ';
    f.sections = [{ id: '', title: 'Acto I', content: ' Empieza ' }, { id: 'x', title: '  ', content: 'sin título' }];
    f.encounters = [{
      id: 'e1', name: 'Emboscada', location: '', description: '', objectives: '', rewards: '',
      enemigos: 'Goblin x3, , Orco Líder', aliados: '',
    }];
    f.possibleEndings = ['Huyen', '  '];
    const c = campanaDesdeForm(f, null, ahora);
    expect(c['id']).toBe(`${ahora.getTime()}`);
    expect(c['name']).toBe('La cripta');
    expect(c['recommendedPlayers']).toBe(4);
    expect(c['estimatedSessions']).toBe(1);
    expect(c['nivelRecomendado']).toBeUndefined();
    expect(c['sections']).toHaveLength(1);
    expect(c['sections'][0]).toMatchObject({ title: 'Acto I', content: 'Empieza', order: 0 });
    expect(c['sections'][0]['id']).toMatch(/^\d+_\d+$/);
    expect(c['encounters'][0]).toEqual({
      id: 'e1', name: 'Emboscada', location: '', description: '', objectives: '', rewards: '',
      enemyNames: ['Goblin x3', 'Orco Líder'], allyNames: [], order: 0,
    });
    expect(c['possibleEndings']).toEqual(['Huyen']);
    expect(c['createdAt']).toBe('2026-12-11T18:05:07.042');
    expect(c['updatedAt']).toBe(c['createdAt']);
    expect(claveDe('campaigns', c)).toBe(c['id']);
    expect(nombreDe('campaigns', c)).toBe('La cripta');
  });

  it('editarla conserva su id, su banner y su fecha de creación, y el nivel se ordena', () => {
    const antes = {
      id: '123', name: 'A', imagen: 'https://x/b.webp', createdAt: '2025-01-01T10:00:00.000000',
      nivelRecomendado: { desde: 4, hasta: 8 }, encounters: [{ id: 'b', name: 'Dos', order: 1 }, { id: 'a', name: 'Uno', order: 0 }],
    };
    const f = formDeCampana(antes);
    expect(f.encounters.map((e) => e.name)).toEqual(['Uno', 'Dos']);
    f.nivel = { desde: 9, hasta: 2 };
    f.encounters = mover(f.encounters, 0, 1);
    const c = campanaDesdeForm(f, antes, ahora);
    expect(c['id']).toBe('123');
    expect(c['imagen']).toBe('https://x/b.webp');
    expect(c['createdAt']).toBe('2025-01-01T10:00:00.000000');
    expect(c['nivelRecomendado']).toEqual({ desde: 2, hasta: 9 });
    expect(c['encounters'].map((e: { name: string; order: number }) => [e.name, e.order])).toEqual([['Dos', 0], ['Uno', 1]]);

    f.nivel = null;
    expect(campanaDesdeForm(f, antes, ahora)['nivelRecomendado']).toBeUndefined();
  });

  it('dos campañas pueden llamarse igual: se distinguen por su id', () => {
    const una = campanaDesdeForm({ ...formDeCampana(), name: 'Igual' }, null, new Date(1));
    const otra = campanaDesdeForm({ ...formDeCampana(), name: 'Igual' }, null, new Date(2));
    expect(guardarEn({ campaigns: [una] }, 'campaigns', otra, null)['campaigns']).toHaveLength(2);
  });

  it('como en la app, no tienen tope sin Premium', () => {
    expect(puedeCrear({ campaigns: [{}, {}, {}] }, 'campaigns', false)).toBe(true);
  });

  it('la fecha va como la escribe Dart, sin zona', () => {
    expect(fechaComoDart(new Date(2026, 0, 2, 3, 4, 5, 6))).toBe('2026-01-02T03:04:05.006');
  });
});
