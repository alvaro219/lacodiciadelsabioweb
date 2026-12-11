import {
  Copia, claseDesdeForm, costeDeHueco, formDeClase, formDeSubclase, guardarEn, separarCoste, subclaseDesdeForm,
} from './my-creations';

describe('crear clases y subclases desde la web', () => {
  it('una clase nueva sale como Clase.toJson, con sus subclases vacías', () => {
    const c = claseDesdeForm({
      ...formDeClase(), nombre: ' Brujo ', rol: 'DPS', definicion: 'd', pasiva: 'p', hb1: 'a', hb2: 'b', esMagica: true,
    });
    expect(c).toEqual({
      nombre: 'Brujo', rol: 'DPS', definicion: 'd', pv: 2, escudo: 2, ph: 5, pasiva: 'p', hb1: 'a', hb2: 'b',
      esMagica: true, subclases: [],
    });
  });

  it('editar una clase conserva sus efectos y su imagen, y quita el nombre de una básica si se borra', () => {
    const antes = {
      nombre: 'Brujo', rol: 'DPS', definicion: 'd', pv: 3, escudo: 1, ph: 4, pasiva: 'p', hb1: 'a', hb2: 'b',
      hb1Nombre: 'Rayo', esMagica: true, subclases: [], imagen: 'https://x/b.webp',
      efectosDeLaPasiva: [{ tipo: 'Manual', porQue: 'x' }],
    };
    const despues = claseDesdeForm({ ...formDeClase(antes), hb1Nombre: '' }, antes);
    expect(despues['hb1Nombre']).toBeUndefined();
    expect(despues['imagen']).toBe('https://x/b.webp');
    expect(despues['efectosDeLaPasiva']).toEqual(antes.efectosDeLaPasiva);
    expect(despues['pv']).toBe(3);
  });

  it('renombrar una clase lleva sus subclases al nombre nuevo', () => {
    const copia: Copia = {
      classes: [{ nombre: 'Brujo' }],
      subclasses: [{ parentClassName: 'Brujo', subclass: { nombre: 'A' } }, { parentClassName: 'Mago', subclass: { nombre: 'B' } }],
    };
    const nueva = guardarEn(copia, 'classes', { nombre: 'Hechicero' }, 'Brujo');
    expect(nueva['subclasses'].map((s) => s['parentClassName'])).toEqual(['Hechicero', 'Mago']);
  });

  it('escribe el coste como el creador de la app', () => {
    const h = (energia: number, acciones: number) => ({ nombre: '', texto: 'x', energia, acciones });
    expect(costeDeHueco('hap1', h(2, 1), false)).toBe('⚡⚡, 🟢.');
    expect(costeDeHueco('hap1', h(1, 0), true)).toBe('💧.');
    expect(costeDeHueco('hap1', h(0, 2), true)).toBe('🟢🟢.');
    expect(costeDeHueco('has2', h(0, 0), true)).toBe('🔶.');
    expect(costeDeHueco('hap4', h(1, 0), false)).toBe('⚡, 🔶.');
    expect(costeDeHueco('had', h(0, 0), true)).toBe('🚫💧, 🟢🟢🟢.');
  });

  it('al editar separa el coste del texto, para no ponérselo dos veces', () => {
    expect(separarCoste('💧💧, 🟢. Lanza un rayo.')).toEqual({ energia: 2, acciones: 1, texto: 'Lanza un rayo.' });
    expect(separarCoste('⚡, 🔶. Responde.')).toEqual({ energia: 1, acciones: 0, texto: 'Responde.' });
    expect(separarCoste('🔶. Responde.')).toEqual({ energia: 0, acciones: 0, texto: 'Responde.' });
    expect(separarCoste('🚫⚡, 🟢🟢🟢. Final.')).toEqual({ energia: 1, acciones: 3, texto: 'Final.' });
    expect(separarCoste('Sin coste. Nada más.')).toEqual({ energia: 0, acciones: 0, texto: 'Sin coste. Nada más.' });
  });

  it('una subclase de una mano sale como Subclase.toJson y vuelve igual al editarla', () => {
    const f = formDeSubclase();
    f.padre = 'Mago';
    f.nombre = 'Pirómano';
    f.huecos.hap1 = { nombre: 'Chispa', texto: 'Quema.', energia: 1, acciones: 1 };
    f.huecos.hap2 = { nombre: '', texto: 'Arde.', energia: 0, acciones: 2 };
    f.huecos.has2 = { nombre: '', texto: 'Esquiva.', energia: 0, acciones: 0 };
    f.huecos.hap3 = { nombre: 'No', texto: 'No se usa con una mano.', energia: 1, acciones: 1 };
    f.huecos.had = { nombre: '', texto: 'Explota.', energia: 0, acciones: 0 };
    const e = subclaseDesdeForm(f, true);
    expect(e['parentClassName']).toBe('Mago');
    const s = e['subclass'];
    expect(s['hap1']).toBe('💧, 🟢. Quema.');
    expect(s['hap1Nombre']).toBe('Chispa');
    expect(s['hap2']).toBe('🟢🟢. Arde.');
    expect(s['hap3']).toBeNull();
    expect(s['hap3Nombre']).toBeUndefined();
    expect(s['has1']).toBeNull();
    expect(s['has2']).toBe('🔶. Esquiva.');
    expect(s['had']).toBe('🚫💧, 🟢🟢🟢. Explota.');
    expect(s['hadMejorada']).toBeNull();
    expect(s['armas']['armaSecundaria']).toEqual(
      { tipo: 'Daga', nombre: 'Daga corta', dado: 4, ataques: 1, modificador: 'Destreza', dosManos: false });

    // Abrirla otra vez y guardarla sin tocar nada no cambia nada.
    expect(subclaseDesdeForm(formDeSubclase(e), true, e)).toEqual(e);
  });

  it('a dos manos no lleva arma secundaria y solo guarda lo que hacen los huecos que usa', () => {
    const antes = {
      parentClassName: 'Guerrero',
      subclass: {
        nombre: 'Berserker', hap1: '⚡, 🟢. a', hap2: '⚡, 🟢. b', had: '🚫⚡, 🟢🟢🟢. c', has1: '⚡, 🟢. d',
        hap1Mejorada: 'mejor', efectos: { hap1: [{ tipo: 'Manual' }], has1: [{ tipo: 'Manual' }] },
        armas: { armaPrincipal: { tipo: 'Hacha', nombre: 'Gran hacha', dado: 12, ataques: 1, modificador: 'Fuerza', dosManos: false } },
      },
    };
    const e = subclaseDesdeForm({ ...formDeSubclase(antes), dosManos: true }, false, antes);
    const s = e['subclass'];
    expect(s['armas']['armaSecundaria']).toBeNull();
    expect(s['armas']['armaPrincipal']['dosManos']).toBe(true);
    expect(s['usaDosManos']).toBe(true);
    expect(s['has1']).toBeNull();
    expect(s['hap1Mejorada']).toBe('mejor');
    expect(s['efectos']).toEqual({ hap1: [{ tipo: 'Manual' }] });
  });
});
