// Las reglas para crear desde la web: las mismas opciones y límites que los
// creadores de la app. Las saca el exportador de la app
// (tool/export_web_data_test.dart) y se actualizan con `npm run sync-app`.

import rules from './game/creation-rules.json';

export interface Opcion {
  valor: string;
  nombre: string;
}

export interface ClaseDeArma {
  tipo: string;
  modificador: string;
  /** Sin dado principal: se lleva en la mano mala (Tomo, Escudo...). */
  secundaria: boolean;
  dado: number | null;
  ataques: number;
  dosManos: boolean;
}

export interface RarezaDeArma extends Opcion {
  color: string;
  precioMin: number;
  precioMax: number;
  /** Si puede llevar daño elemental de más (épicas y legendarias). */
  elemento: boolean;
  loQueLleva: { unaMano: string; secundaria: string; dosManos: string };
}

export interface ReglasDeCreacion {
  atributos: string[];
  tamanos: string[];
  velocidades: number[];
  coloresDeRaza: number[];
  coloresDeClase: number[];
  /** Los iconos que ofrece cada creador de la app, por punto de código. */
  iconosDeRaza: number[];
  iconosDeClase: number[];
  iconosDeCondicion: number[];
  rarezasDeAccesorio: (Opcion & { color: string })[];
  costes: Record<string, string>;
  limites: Opcion[];
  clasesDeArma: ClaseDeArma[];
  rarezasDeArma: RarezaDeArma[];
  dados: number[];
  elementos: Opcion[];
  familiasDeCondicion: Opcion[];
  duracionesDeCondicion: Opcion[];
  salvaguardas: Opcion[];
  coloresDeCondicion: number[];
  iconoDeCondicion: number;
  condicionesOficiales: string[];
  familiasDeEnemigo: string[];
  modificadores: string[];
  tiers: Opcion[];
  armamentos: Opcion[];
  facciones: Opcion[];
  entornos: Opcion[];
  todosLosElementos: Opcion[];
  alcances: Opcion[];
  formasDePegar: Opcion[];
  cadaCuanto: Opcion[];
  subclasesOficiales: string[];
  habilidadesOficiales: string[];
  pasivasOficiales: string[];
  accesoriosOficiales: string[];
}

export const REGLAS = rules as ReglasDeCreacion;

/** Un color guardado como en Flutter (ARGB) a CSS. */
export function colorCss(argb: number | null | undefined): string {
  if (argb == null) return 'transparent';
  return `#${(argb & 0xffffff).toString(16).padStart(6, '0')}`;
}
