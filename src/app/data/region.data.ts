// El detalle de los países que lo tienen (game/regions.json, se actualiza con
// `npm run sync-app`; hoy solo Numa): lugares, terreno y asentamientos, en las
// coordenadas del mapamundi. Se dibuja igual que en la app
// (region_map_screen.dart): árboles, picos, surcos y caminos a trazos, a la
// misma escala.

import appRegions from './game/regions.json';

export type TipoDeLugar = 'capital' | 'ciudad' | 'pueblo' | 'sitio' | 'templo';
export type TipoDeTerreno = 'camino' | 'sendero' | 'rio' | 'montanas' | 'bosque' | 'campos';

export interface Lugar {
  nombre: string;
  tipo: TipoDeLugar;
  etiqueta: string;
  punto: [number, number];
  descripcion: string;
  fuentes: string[];
  aproximado: boolean;
}

interface TerrenoDeLaApp {
  nombre: string;
  tipo: TipoDeTerreno;
  etiqueta: string;
  ancho: number;
  /** x, y, x, y… */
  puntos: number[];
  fuente: string | null;
}

interface RegionDeLaApp {
  nota: string;
  lugares: Lugar[];
  terreno: TerrenoDeLaApp[];
  sinNombre: [number, number][];
  vecinos: { nombre: string; punto: [number, number]; nota: string }[];
}

/** Un trozo de terreno ya preparado para dibujar en el SVG. */
export interface TerrenoDibujado {
  nombre: string;
  tipo: TipoDeTerreno;
  /** Trazado de la línea o del borde de la zona. */
  d: string;
  ancho: number;
  /** Bosques: dónde va cada árbol. */
  arboles: [number, number][];
  /** Cordilleras: dónde va cada pico. */
  picos: [number, number][];
}

export interface Region {
  nota: string;
  lugares: Lugar[];
  terreno: TerrenoDibujado[];
  sinNombre: [number, number][];
  vecinos: { nombre: string; punto: [number, number]; nota: string }[];
}

/** El icono de cada tipo de lugar (los mismos que la app: castillo, ciudad…). */
export const ICONO_DE_LUGAR: Record<TipoDeLugar, string> = {
  capital: '🏰',
  ciudad: '🏙️',
  pueblo: '🏠',
  sitio: '📍',
  templo: '🌳',
};

const pares = (puntos: number[]): [number, number][] => {
  const out: [number, number][] = [];
  for (let i = 0; i + 1 < puntos.length; i += 2) out.push([puntos[i], puntos[i + 1]]);
  return out;
};

/** Si un punto está dentro de un polígono (regla del rayo). */
function dentro([x, y]: [number, number], poligono: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i++) {
    const [xi, yi] = poligono[i];
    const [xj, yj] = poligono[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Árboles en una rejilla torcida, como en la app: en filas rectas parecería un huerto. */
function arbolesDe(zona: [number, number][]): [number, number][] {
  const xs = zona.map((p) => p[0]);
  const ys = zona.map((p) => p[1]);
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const out: [number, number][] = [];
  let fila = 0;
  for (let y = top + 1.5; y < bottom; y += 2.6, fila++) {
    for (let x = left + 1.5 + (fila % 2 ? 1.3 : 0); x < right; x += 2.8) {
      const p: [number, number] = [x + ((x * 7 + y * 3) % 1) * 0.6, y];
      if (dentro(p, zona)) out.push(p);
    }
  }
  return out;
}

/** Picos a lo largo de la línea cada 2,6 unidades, a un lado y a otro, como en la app. */
function picosDe(linea: [number, number][]): [number, number][] {
  const out: [number, number][] = [];
  let lado = 1;
  let resto = 0;
  for (let i = 1; i < linea.length; i++) {
    const [x0, y0] = linea[i - 1];
    const [x1, y1] = linea[i];
    const largo = Math.hypot(x1 - x0, y1 - y0);
    for (let d = resto; d < largo; d += 2.6) {
      const t = d / largo;
      out.push([x0 + (x1 - x0) * t + lado * 1.1, y0 + (y1 - y0) * t]);
      lado = -lado;
    }
    resto = (resto - largo) % 2.6;
    if (resto < 0) resto += 2.6;
  }
  return out;
}

/** Una línea suave por los puntos (curvas por los puntos medios). */
function curva(puntos: [number, number][]): string {
  if (puntos.length < 3) return puntos.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('');
  let d = `M${puntos[0][0]} ${puntos[0][1]}`;
  for (let i = 1; i < puntos.length - 1; i++) {
    const [x, y] = puntos[i];
    const [nx, ny] = puntos[i + 1];
    d += `Q${x} ${y} ${(x + nx) / 2} ${(y + ny) / 2}`;
  }
  const [lx, ly] = puntos[puntos.length - 1];
  return d + `L${lx} ${ly}`;
}

function preparar(region: RegionDeLaApp): Region {
  return {
    ...region,
    terreno: region.terreno
      .filter((t) => t.puntos.length >= 4)
      .map((t) => {
        const p = pares(t.puntos);
        const esZona = t.tipo === 'bosque' || t.tipo === 'campos';
        return {
          nombre: t.nombre,
          tipo: t.tipo,
          ancho: t.ancho,
          d: esZona ? p.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('') + 'Z' : curva(p),
          arboles: t.tipo === 'bosque' ? arbolesDe(p) : [],
          picos: t.tipo === 'montanas' ? picosDe(p) : [],
        };
      }),
  };
}

/** Los países con detalle, por su id del mapamundi. */
export const REGIONS: Record<string, Region> = Object.fromEntries(
  Object.entries(appRegions as unknown as Record<string, RegionDeLaApp>).map(([id, r]) => [id, preparar(r)]),
);
