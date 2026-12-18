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
  /** Lo más que se acerca: un país pequeño llena el mapa. */
  protected readonly zoomMaximo = 14;

  protected readonly selectedId = signal<string | null>(null);
  protected readonly selected = computed(() => this.countries.find((c) => c.id === this.selectedId()) ?? null);
  protected readonly selectedLore = computed(() => {
    const country = this.selected();
    return country ? LORE.filter((e) => country.lore.includes(e.id)) : [];
  });
  /** Los países en el orden de pintarlos: el elegido el último, por encima de sus vecinos. */
  protected readonly ordenados = computed(() => {
    const id = this.selectedId();
    if (!id) return this.countries;
    return [...this.countries.filter((c) => c.id !== id), ...this.countries.filter((c) => c.id === id)];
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

  // ── Arrastrar y pellizcar ──
  protected readonly arrastrando = signal(false);
  private punteros = new Map<number, { x: number; y: number }>();
  private movido = 0;
  /** Si el último gesto fue un arrastre: entonces soltar no cuenta como pulsar un país. */
  private fueArrastre = false;

  constructor(seo: SeoService) {
    seo.setPage({
      title: 'El mundo de Magna',
      description: `Mapamundi de Magna con sus ${WORLD.paises.length} países y el lore del mundo de La Codicia del Sabio: relatos, trasfondo y las Cartas del Sabio.`,
      path: '/mundo',
    });
  }

  ngOnDestroy() {
    if (typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(this.animacion);
  }

  protected select(id: string) {
    if (this.consumirArrastre()) return;
    const next = this.selectedId() === id ? null : id;
    this.selectedId.set(next);
    this.lugar.set(null);
    const country = next ? this.countries.find((c) => c.id === next) : null;
    this.irA(country ? this.encuadre(country.caja) : this.todo);
  }

  protected verTodo() {
    if (this.consumirArrastre()) return;
    this.selectedId.set(null);
    this.lugar.set(null);
    this.irA(this.todo);
  }

  protected verLugar(l: Lugar) {
    if (this.consumirArrastre()) return;
    this.lugar.set(this.lugar() === l ? null : l);
  }

  // ── Zoom a mano ───────────────────────────────────────────

  /** Acerca (factor > 1) o aleja alrededor de un punto del mapa; sin punto, del centro de la vista. */
  protected acercar(factor: number, cx?: number, cy?: number, animado = true) {
    const v = this.vista();
    const ratio = WORLD.ancho / WORLD.alto;
    const w = Math.min(WORLD.ancho, Math.max(WORLD.ancho / this.zoomMaximo, v.w / factor));
    const h = w / ratio;
    const px = cx ?? v.x + v.w / 2;
    const py = cy ?? v.y + v.h / 2;
    // El punto bajo el ratón se queda donde estaba.
    const destino = this.dentro({ x: px - ((px - v.x) * w) / v.w, y: py - ((py - v.y) * h) / v.h, w, h });
    if (animado) this.irA(destino);
    else {
      if (typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(this.animacion);
      this.vista.set(destino);
    }
  }

  /** Que la vista no se salga del mapa. */
  private dentro(c: Caja): Caja {
    const x = Math.min(Math.max(c.x, 0), WORLD.ancho - c.w);
    const y = Math.min(Math.max(c.y, 0), WORLD.alto - c.h);
    return { ...c, x, y };
  }

  /** El punto del mapa que hay bajo un punto de la pantalla. */
  private aMapa(svg: Element, clientX: number, clientY: number): [number, number] {
    const r = svg.getBoundingClientRect();
    const v = this.vista();
    return [v.x + ((clientX - r.left) / r.width) * v.w, v.y + ((clientY - r.top) / r.height) * v.h];
  }

  protected onWheel(e: WheelEvent) {
    e.preventDefault();
    const [x, y] = this.aMapa(e.currentTarget as Element, e.clientX, e.clientY);
    this.acercar(Math.exp(-e.deltaY * 0.0015), x, y, false);
  }

  protected onDoubleClick(e: MouseEvent) {
    const [x, y] = this.aMapa(e.currentTarget as Element, e.clientX, e.clientY);
    this.acercar(1.8, x, y);
  }

  protected onPointerDown(e: PointerEvent) {
    this.punteros.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.movido = 0;
    this.fueArrastre = false;
  }

  protected onPointerMove(e: PointerEvent) {
    const antes = this.punteros.get(e.pointerId);
    if (!antes) return;
    const svg = e.currentTarget as Element;
    const r = svg.getBoundingClientRect();
    const v = this.vista();

    if (this.punteros.size >= 2) {
      // Pellizco: la distancia entre los dos dedos acerca o aleja.
      const [a, b] = [...this.punteros.values()];
      const otro = a === antes ? b : a;
      const d0 = Math.hypot(antes.x - otro.x, antes.y - otro.y);
      const d1 = Math.hypot(e.clientX - otro.x, e.clientY - otro.y);
      this.punteros.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (d0 > 0) {
        const [mx, my] = this.aMapa(svg, (e.clientX + otro.x) / 2, (e.clientY + otro.y) / 2);
        this.acercar(d1 / d0, mx, my, false);
      }
      this.fueArrastre = true;
      return;
    }

    const dx = e.clientX - antes.x;
    const dy = e.clientY - antes.y;
    this.movido += Math.abs(dx) + Math.abs(dy);
    this.punteros.set(e.pointerId, { x: e.clientX, y: e.clientY });
    // Unos píxeles de margen: un clic con el pulso movido sigue siendo un clic.
    if (this.movido < 6) return;
    if (!this.arrastrando()) {
      this.arrastrando.set(true);
      svg.setPointerCapture?.(e.pointerId);
    }
    this.fueArrastre = true;
    if (typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(this.animacion);
    this.vista.set(this.dentro({ ...v, x: v.x - (dx / r.width) * v.w, y: v.y - (dy / r.height) * v.h }));
  }

  protected onPointerUp(e: PointerEvent) {
    this.punteros.delete(e.pointerId);
    if (!this.punteros.size) this.arrastrando.set(false);
  }

  /** El botón de ver todo: no es un clic en el mapa, así que ningún arrastre lo anula. */
  protected reiniciarVista() {
    this.fueArrastre = false;
    this.verTodo();
  }

  /** Si lo que acaba de pasar fue un arrastre, se gasta aquí y el clic no hace nada. */
  private consumirArrastre(): boolean {
    const fue = this.fueArrastre;
    this.fueArrastre = false;
    return fue;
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
    if (typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(this.animacion);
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
