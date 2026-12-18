import casos from '../data/game/effect-recipes-cases.json';
import datos from '../data/game/effect-recipes.json';
import {
  DatosDeRecetas, Json, construir, construirRequisito, paraEditar, paraEditarRequisito, porDefectoDe,
} from './effect-recipes';

// Los requisitos llegan con el motor de la 5ª Temporada: con los datos de una app anterior no hay.
const D0 = datos as unknown as Partial<DatosDeRecetas>;
const D = { ...D0, requisitos: D0.requisitos ?? [] } as DatosDeRecetas;
const TODOS = casos as unknown as { receta: string; datos: Json; resultado: Json | null; esRequisito?: boolean }[];
const CASOS = TODOS.filter((c) => !c.esRequisito);
const REQUISITOS = TODOS.filter((c) => c.esRequisito);

describe('las recetas de efectos de la web', () => {
  it('hay una versión web de cada receta de la app', () => {
    const sinVersion = D.recetas
      .filter((r) => CASOS.some((c) => c.receta === r.nombre && c.resultado !== null))
      .filter((r) => !CASOS.some((c) => c.receta === r.nombre && construir(r.nombre, c.datos) !== null))
      .map((r) => r.nombre);
    expect(sinVersion).toEqual([]);
  });

  it('cada receta da exactamente lo mismo que en la app', () => {
    const fallos = CASOS.filter((c) => {
      const web = construir(c.receta, c.datos);
      return JSON.stringify(web === null ? null : ordena(web)) !== JSON.stringify(c.resultado === null ? null : ordena(c.resultado));
    }).map((c) => ({ receta: c.receta, datos: c.datos, app: c.resultado, web: construir(c.receta, c.datos) }));
    expect(fallos.slice(0, 5)).toEqual([]);
    expect(fallos.length).toBe(0);
    expect(CASOS.filter((c) => c.resultado).length).toBeGreaterThan(500);
  });

  it('lo que sale de una receta con sus valores por defecto se puede volver a editar', () => {
    const noSeEditan = CASOS
      .filter((c) => c.resultado && paraEditar(c.resultado, D.recetas) === null)
      .map((c) => c.resultado);
    // Como en la app, solo lo que vuelve igual: si algo no vuelve, que sea a propósito.
    expect(noSeEditan.slice(0, 5)).toEqual([]);
  });

  it('cada requisito da exactamente lo mismo que en la app', () => {
    const fallos = REQUISITOS.filter((c) => {
      const web = construirRequisito(c.receta, c.datos);
      return JSON.stringify(web === null ? null : ordena(web)) !== JSON.stringify(c.resultado === null ? null : ordena(c.resultado));
    }).map((c) => ({ receta: c.receta, datos: c.datos, app: c.resultado, web: construirRequisito(c.receta, c.datos) }));
    expect(fallos.slice(0, 5)).toEqual([]);
    if (D.requisitos.length) expect(REQUISITOS.filter((c) => c.resultado).length).toBeGreaterThan(50);
  });

  it('lo que sale de un requisito se puede volver a editar', () => {
    const noSeEditan = REQUISITOS
      .filter((c) => c.resultado && paraEditarRequisito(c.resultado, D.requisitos) === null)
      .map((c) => c.resultado);
    expect(noSeEditan.slice(0, 5)).toEqual([]);
  });

  it('los ejemplos usan recetas que existen y valores de sus opciones', () => {
    for (const p of D.plantillas) {
      for (const paso of p.pasos) {
        const r = D.recetas.find((x) => x.nombre === paso.receta)!;
        expect(r).toBeTruthy();
        expect(construir(r.nombre, { ...porDefectoDe(r), ...paso.valores })).not.toBeNull();
      }
    }
  });
});

function ordena(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(ordena);
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordena((v as Json)[k])]));
  }
  return v;
}
