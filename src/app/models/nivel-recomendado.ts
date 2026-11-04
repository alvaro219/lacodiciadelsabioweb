/**
 * El nivel recomendado de una campaña (como NivelRecomendado en la app).
 * Es una recomendación, no una regla: sirve para elegir.
 */
export interface NivelRecomendado {
  desde: number;
  hasta: number;
}

export const NIVEL_MINIMO = 0;
export const NIVEL_MAXIMO = 12;

/** Las tres franjas habituales de los oneshots. */
export const FRANJAS_DE_NIVEL: { nombre: string; nivel: NivelRecomendado }[] = [
  { nombre: 'Bajo', nivel: { desde: 1, hasta: 3 } },
  { nombre: 'Medio', nivel: { desde: 4, hasta: 8 } },
  { nombre: 'Alto', nivel: { desde: 9, hasta: 12 } },
];

/** Lo que venga guardado, o null si no vale. Igual que fromJson en la app. */
export function leerNivel(json: unknown): NivelRecomendado | null {
  if (!json || typeof json !== 'object') return null;
  const { desde, hasta } = json as { desde?: unknown; hasta?: unknown };
  if (typeof desde !== 'number' || !isFinite(desde)) return null;
  const acotar = (n: number) => Math.min(NIVEL_MAXIMO, Math.max(NIVEL_MINIMO, Math.round(n)));
  const x = acotar(desde);
  const y = typeof hasta === 'number' && isFinite(hasta) ? acotar(hasta) : x;
  return x <= y ? { desde: x, hasta: y } : { desde: y, hasta: x };
}

/** «Nivel 2» o «Nivel 1–3». */
export function textoDeNivel(n: NivelRecomendado | null | undefined): string | null {
  if (!n) return null;
  return n.desde === n.hasta ? `Nivel ${n.desde}` : `Nivel ${n.desde}–${n.hasta}`;
}
