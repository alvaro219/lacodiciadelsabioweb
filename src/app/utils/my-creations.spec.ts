import {
  accesorioDesdeForm, armaDesdeForm, borrarDe, claveDe, condicionDesdeForm, Copia, esCondicionOficial,
  formDeAccesorio, formDeArma, formDeCondicion, formDeRaza, formDeSubraza, guardarEn, loQueLleva,
  puedeCrear, razaDesdeForm, subrazaDesdeForm,
} from './my-creations';
import { REGLAS } from '../data/creation-rules.data';

describe('crear desde la web', () => {
  it('una raza nueva sale como la guarda la app, con su subraza estándar', () => {
    const raza = razaDesdeForm({
      ...formDeRaza(), nombre: ' Cristálida ', definicion: 'Seres de cristal', pasiva: 'Brillan',
      mas: 'CON', menos: 'DES', color: REGLAS.coloresDeRaza[0],
    });
    expect(raza).toEqual({
      nombre: 'Cristálida', definicion: 'Seres de cristal', pasiva: 'Brillan', velocidad: 30,
      tamano: 'mediano', colorValue: REGLAS.coloresDeRaza[0],
      subrazas: [{ nombre: 'Cristálida', definicion: 'Seres de cristal', pasiva: 'Brillan',
        rasgos: ['+1 CON', '-1 DES'] }],
    });
  });

  it('editar una raza conserva lo que la web no edita: efectos, imagen y otras subrazas', () => {
    const efectos = [{ tipo: 'Manual', porQue: 'x' }];
    const antes = {
      nombre: 'Elfo', definicion: 'a', pasiva: 'b', velocidad: 35, tamano: 'mediano', imagen: 'https://x/y.webp',
      efectosDeLaPasiva: efectos, iconCodePoint: 1234,
      subrazas: [{ nombre: 'Elfo', definicion: 'a', pasiva: 'b', rasgos: ['+1 DES'] }, { nombre: 'Alto', rasgos: [] }],
    };
    const f = formDeRaza(antes);
    expect(f.mas).toBe('DES');
    const despues = razaDesdeForm({ ...f, pasiva: 'nueva' }, antes);
    expect(despues['imagen']).toBe('https://x/y.webp');
    expect(despues['iconCodePoint']).toBe(1234);
    expect(despues['subrazas'][0]['efectosDeLaPasiva']).toEqual(efectos);
    expect(despues['subrazas'][1]).toEqual({ nombre: 'Alto', rasgos: [] });
    expect(despues['pasiva']).toBe('nueva');
  });

  it('una raza sin rasgos los escribe vacíos, como la app', () => {
    const raza = razaDesdeForm({ ...formDeRaza(), nombre: 'A', definicion: 'b', pasiva: 'c' });
    expect(raza['subrazas'][0]['rasgos']).toEqual([]);
  });

  it('renombrar una raza lleva sus subrazas al nombre nuevo', () => {
    const copia: Copia = {
      races: [{ nombre: 'Elfo' }],
      subrazas: [{ parentRaceName: 'Elfo', subraza: { nombre: 'Alto' } }, { parentRaceName: 'Humano', subraza: { nombre: 'X' } }],
    };
    const nueva = guardarEn(copia, 'races', { nombre: 'Elfa' }, 'Elfo');
    expect(nueva['races']).toEqual([{ nombre: 'Elfa' }]);
    expect(nueva['subrazas'].map((s) => s['parentRaceName'])).toEqual(['Elfa', 'Humano']);
  });

  it('no deja dos con el mismo nombre, pero sí guardar la misma', () => {
    const copia: Copia = { weapons: [{ nombre: 'Aguja' }, { nombre: 'Maza' }] };
    expect(() => guardarEn(copia, 'weapons', { nombre: 'Maza' }, null)).toThrowError(/Maza/);
    expect(() => guardarEn(copia, 'weapons', { nombre: 'Maza' }, 'Aguja')).toThrowError(/Maza/);
    expect(guardarEn(copia, 'weapons', { nombre: 'Maza', dado: 8 }, 'Maza')['weapons'][1]).toEqual({ nombre: 'Maza', dado: 8 });
  });

  it('editar algo que han borrado desde otro sitio avisa en vez de crearlo otra vez', () => {
    expect(() => guardarEn({ weapons: [] }, 'weapons', { nombre: 'Maza' }, 'Maza')).toThrowError(/borrado/);
  });

  it('las subrazas se distinguen por su raza padre', () => {
    const e = subrazaDesdeForm({ ...formDeSubraza(), padre: 'Elfo', nombre: 'Sombra', definicion: 'd', pasiva: 'p' });
    expect(e).toEqual({ parentRaceName: 'Elfo', subraza: { nombre: 'Sombra', definicion: 'd', pasiva: 'p', rasgos: [] } });
    expect(claveDe('subrazas', e)).toBe('Elfo/Sombra');
    const otra = guardarEn({ subrazas: [e] }, 'subrazas', { ...e, parentRaceName: 'Enano' }, null);
    expect(otra['subrazas']).toHaveLength(2);
  });

  it('un accesorio sin coste ni límite no los escribe, y el precio siempre', () => {
    expect(accesorioDesdeForm({ ...formDeAccesorio(), nombre: 'Amuleto', descripcion: 'Brilla' })).toEqual({
      nombre: 'Amuleto', descripcion: 'Brilla', rareza: 'comun', precio: 0,
    });
    const conTodo = accesorioDesdeForm(
      { ...formDeAccesorio(), nombre: 'A', descripcion: 'B', coste: '🔶', limite: 'oncePerCombat' },
      { nombre: 'A', efecto: [{ tipo: 'Manual', porQue: 'x' }] },
    );
    expect(conTodo['coste']).toBe('🔶');
    expect(conTodo['limite']).toBe('oncePerCombat');
    expect(conTodo['efecto']).toEqual([{ tipo: 'Manual', porQue: 'x' }]);
  });

  it('un arma lleva su «+1 a impactar» como las del catálogo y conserva sus pasivas', () => {
    const clase = REGLAS.clasesDeArma.find((c) => !c.secundaria)!;
    const pasivas = [{ nombre: 'Filo', descripcion: 'x' }];
    const antes = { nombre: 'Aguja', pasivas, imagen: 'https://x/a.webp' };
    const arma = armaDesdeForm(
      { ...formDeArma(antes), tipo: clase.tipo, rareza: 'raro', precio: 130, alAtaque: 1, alDano: 1 },
      antes,
    );
    expect(arma['modificador']).toBe(clase.modificador);
    expect(arma['efectos']).toEqual([{ tipo: 'MejoraAtaque', aQuien: 'quienLaUsa', sumaAlAtaque: 1, sumaAlDano: 1 }]);
    expect(arma['pasivas']).toEqual(pasivas);
    expect(arma['imagen']).toBe('https://x/a.webp');
    expect(arma['rareza']).toBe('raro');
    expect(formDeArma(arma).alAtaque).toBe(1);
  });

  it('el daño elemental solo se guarda en las rarezas que pueden llevarlo', () => {
    const extras = [{ die: 6, element: 'fuego', attacks: 1 }];
    expect(armaDesdeForm({ ...formDeArma(), nombre: 'A', rareza: 'comun', extras })['danoExtra']).toBeUndefined();
    expect(armaDesdeForm({ ...formDeArma(), nombre: 'A', rareza: 'epico', extras })['danoExtra'])
      .toEqual([{ die: 6, element: 'fuego' }]);
  });

  it('dice lo que lleva un arma según cuántas manos ocupa', () => {
    const f = { ...formDeArma(), rareza: 'raro', dosManos: true };
    expect(loQueLleva(f)).toBe(REGLAS.rarezasDeArma.find((r) => r.valor === 'raro')!.loQueLleva.dosManos);
  });

  it('una condición nueva lleva el icono por defecto y su color en el degradado', () => {
    const c = condicionDesdeForm({ ...formDeCondicion(), name: 'Escarcha', description: 'Frío' });
    expect(c['iconCodePoint']).toBe(REGLAS.iconoDeCondicion);
    expect(c['gradientColors']).toEqual([REGLAS.coloresDeCondicion[0], REGLAS.coloresDeCondicion[0], REGLAS.coloresDeCondicion[0]]);
    expect(c['save']).toBeUndefined();
    expect(c['exitCondition']).toBeUndefined();
  });

  it('editar una condición conserva su mecánica y sus efectos', () => {
    const antes = { name: 'Escarcha', mecanica: { margen: 1 }, efecto: [{ tipo: 'Manual', porQue: 'x' }], iconCodePoint: 7 };
    const c = condicionDesdeForm({ ...formDeCondicion(antes), save: 'fortaleza' }, antes);
    expect(c['mecanica']).toEqual({ margen: 1 });
    expect(c['efecto']).toEqual(antes.efecto);
    expect(c['iconCodePoint']).toBe(7);
    expect(c['save']).toBe('fortaleza');
  });

  it('sabe qué condiciones son del juego', () => {
    expect(esCondicionOficial(` ${REGLAS.condicionesOficiales[0].toUpperCase()} `)).toBe(true);
    expect(esCondicionOficial('Una que no existe')).toBe(false);
  });

  it('sin Premium, una de cada tipo', () => {
    expect(puedeCrear({}, 'races', false)).toBe(true);
    expect(puedeCrear({ races: [{}] }, 'races', false)).toBe(false);
    expect(puedeCrear({ races: [{}] }, 'weapons', false)).toBe(true);
    expect(puedeCrear({ races: [{}, {}] }, 'races', true)).toBe(true);
  });

  it('borrar quita solo esa', () => {
    expect(borrarDe({ weapons: [{ nombre: 'A' }, { nombre: 'B' }] }, 'weapons', 'A')).toEqual({ weapons: [{ nombre: 'B' }] });
  });
});
