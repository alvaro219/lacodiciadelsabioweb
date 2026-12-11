import { Component, HostListener, OnDestroy, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LORE, WORLD, outlinePath } from '../../data/world.data';
import { ICONO_DE_LUGAR, Lugar, REGIONS } from '../../data/region.data';
import { AppRelato } from '../../models/app-data.model';
import { SeoService } from '../../services/seo.service';

interface Caja {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Cuánto tarda el mapa en acercarse a un país o alejarse. */
const ZOOM_MS = 550;

@Component({
  selector: 'app-world',
  imports: [RouterLink],
  templateUrl: './world.html',
  styleUrl: './world.scss',
})
export class World implements OnDestroy {
  protected readonly world = WORLD;
  protected readonly lore = LORE;
  protected readonly countries = WORLD.paises.map((p) => ({ ...p, path: outlinePath(p.contornos), caja: cajaDe(p.contornos) }));
  protected readonly islands = WORLD.islas.map((i) => ({
    ...i,
    countries: this.countries.filter((c) => c.isla === i.nombre),
  }));
  protected readonly iconoDeLugar = ICONO_DE_LUGAR;

  protected readonly selectedId = signal<string | null>(null);
  protected readonly selected = computed(() => this.countries.find((c) => c.id === this.selectedId()) ?? null);
  protected readonly selectedLore = computed(() => {
    const country = this.selected();
    return country ? LORE.filter((e) => country.lore.includes(e.id)) : [];
  });
  /** El detalle del país elegido, si lo tiene (hoy solo Numa). */
  protected readonly region = computed(() => {
    const id = this.selectedId();
    return id ? (REGIONS[id] ?? null) : null;
  });
  protected readonly lugar = signal<Lugar | null>(null);
  protected readonly reading = signal<AppRelato | null>(null);

  // ── Zoom ──
  private readonly todo: Caja = { x: 0, y: 0, w: WORLD.ancho, h: WORLD.alto };
  protected readonly vista = signal<Caja>(this.todo);
  protected readonly viewBox = computed(() => {
    const v = this.vista();
    return `${v.x} ${v.y} ${v.w} ${v.h}`;
  });
  /** Cuánto se ha acercado el mapa: los textos y los bordes se dividen por esto. */
  protected readonly zoom = computed(() => WORLD.ancho / this.vista().w);
  private animacion = 0;

  constructor(seo: SeoService) {
    seo.setPage({
      title: 'El mundo de Magna',
      description: `Mapamundi de Magna con sus ${WORLD.paises.length} países y el lore del mundo de La Codicia del Sabio: relatos, trasfondo y las Cartas del Sabio.`,
      path: '/mundo',
    });
  }

  ngOnDestroy() {
    cancelAnimationFrame(this.animacion);
  }

  protected select(id: string) {
    const next = this.selectedId() === id ? null : id;
    this.selectedId.set(next);
    this.lugar.set(null);
    const country = next ? this.countries.find((c) => c.id === next) : null;
    this.irA(country ? this.encuadre(country.caja) : this.todo);
  }

  protected verTodo() {
    this.selectedId.set(null);
    this.lugar.set(null);
    this.irA(this.todo);
  }

  protected verLugar(l: Lugar) {
    this.lugar.set(this.lugar() === l ? null : l);
  }

  /** Un tamaño en píxeles de pantalla, en unidades del mapa con el zoom actual. */
  protected px(n: number): number {
    return n / this.zoom();
  }

  /** La caja del país con margen y la forma del mapa, para que no se deforme. */
  private encuadre(caja: Caja): Caja {
    const margen = Math.max(caja.w, caja.h) * 0.35 + 8;
    let w = caja.w + margen * 2;
    let h = caja.h + margen * 2;
    const ratio = WORLD.ancho / WORLD.alto;
    if (w / h > ratio) h = w / ratio;
    else w = h * ratio;
    const cx = caja.x + caja.w / 2;
    const cy = caja.y + caja.h / 2;
    return { x: cx - w / 2, y: cy - h / 2, w, h };
  }

  /** Lleva la vista a la caja, con una transición suave (o de golpe si el sistema pide menos movimiento). */
  private irA(destino: Caja) {
    cancelAnimationFrame(this.animacion);
    const reducido = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducido || typeof requestAnimationFrame === 'undefined') {
      this.vista.set(destino);
      return;
    }
    const origen = this.vista();
    const inicio = performance.now();
    const paso = (ahora: number) => {
      const t = Math.min(1, (ahora - inicio) / ZOOM_MS);
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      const mezcla = (a: number, b: number) => a + (b - a) * e;
      this.vista.set({
        x: mezcla(origen.x, destino.x),
        y: mezcla(origen.y, destino.y),
        w: mezcla(origen.w, destino.w),
        h: mezcla(origen.h, destino.h),
      });
      if (t < 1) this.animacion = requestAnimationFrame(paso);
    };
    this.animacion = requestAnimationFrame(paso);
  }

  protected read(entry: AppRelato) {
    this.reading.set(entry);
  }

  @HostListener('document:keydown.escape')
  protected closeReading() {
    this.reading.set(null);
  }
}

/** La caja que ocupan los contornos de un país. */
function cajaDe(contornos: number[][]): Caja {
  let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const c of contornos) {
    for (let i = 0; i + 1 < c.length; i += 2) {
      minX = Math.min(minX, c[i]);
      maxX = Math.max(maxX, c[i]);
      minY = Math.min(minY, c[i + 1]);
      maxY = Math.max(maxY, c[i + 1]);
    }
  }
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}
