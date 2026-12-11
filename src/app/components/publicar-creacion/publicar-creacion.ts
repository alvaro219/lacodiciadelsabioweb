import { Component, EventEmitter, Input, OnInit, Output, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SocialService } from '../../services/social.service';
import {
  CREATION_TYPES, CREATION_TYPE_INFO, CreationType, SocialPost, nombreDe
} from '../../models/social.model';
import { condicionEnPalabras } from '../../utils/effect-words';

/** Una creación de la copia, lista para la lista y para publicar. */
interface Pieza {
  name: string;
  subtitle: string;
  data: Record<string, unknown>;
}

type Datos = Record<string, any>;

const TIPOS_DE_CONDICION: Record<string, string> = {
  restriction: 'Restricción', debilitation: 'Debilitación', potentiation: 'Potenciación', harmful: 'Dañino',
};
const DURACIONES: Record<string, string> = {
  momentary: 'Momentánea', temporal: 'Temporal', persistent: 'Persistente',
};

const capitalizar = (s: unknown) => (typeof s === 'string' && s ? s[0].toUpperCase() + s.slice(1) : '');
const cuantos = (l: unknown) => (Array.isArray(l) ? l.length : 0);

/**
 * Publicar en la Comunidad, igual que en la app (community_publish_screen):
 * se elige el tipo, luego una creación que ya tengas hecha y después el texto
 * con el que sale. Las creaciones salen de la copia en la nube que sube la
 * app, así que lo que se publica aquí es exactamente lo que se publicaría
 * desde el móvil. Con [editPost] edita una publicación tuya: su texto y,
 * si quieres, su contenido con la versión que tengas ahora.
 */
@Component({
  selector: 'app-publicar-creacion',
  imports: [FormsModule],
  templateUrl: './publicar-creacion.html',
  styleUrl: './publicar-creacion.scss',
})
export class PublicarCreacion implements OnInit {
  @Input() editPost: SocialPost | null = null;
  @Output() closed = new EventEmitter<void>();
  @Output() published = new EventEmitter<void>();

  protected readonly tipos = CREATION_TYPES;
  protected readonly info = CREATION_TYPE_INFO;
  /** Todo menos la propia colección: una colección dentro de otra no. */
  protected readonly tiposQueCaben = CREATION_TYPES.filter((t) => t.value !== 'coleccion');

  /** 0 = tipo, 1 = qué creación, 2 = texto. */
  protected readonly paso = signal(0);
  protected readonly tipo = signal<CreationType | null>(null);
  protected readonly cargando = signal(true);
  protected readonly sinCopia = signal(false);
  protected readonly actualizada = signal<string | null>(null);
  protected readonly error = signal('');
  protected readonly publicando = signal(false);

  private contenido: Record<string, unknown[]> = {};

  // La creación elegida
  protected readonly elegido = signal<Pieza | null>(null);
  // La colección: lo marcado por tipo, por nombre
  protected readonly enLaColeccion = signal<Partial<Record<CreationType, string[]>>>({});
  private coleccionOriginal: Datos | null = null;

  // El texto
  protected readonly nombre = signal('');
  protected readonly descripcion = signal('');
  protected readonly tags = signal('');

  protected readonly esColeccion = computed(() => this.tipo() === 'coleccion');
  protected readonly cuantasPiezas = computed(() =>
    Object.values(this.enLaColeccion()).reduce((n, l) => n + (l?.length ?? 0), 0),
  );

  constructor(private social: SocialService) {}

  get editando(): boolean {
    return !!this.editPost;
  }

  async ngOnInit() {
    const post = this.editPost;
    if (post) {
      this.tipo.set(post.creation_type);
      this.descripcion.set(post.description ?? '');
      this.tags.set((post.tags ?? []).join(', '));
      if (post.creation_type === 'coleccion') {
        this.nombre.set(post.title);
        this.coleccionOriginal = (post.data as Datos) ?? {};
      } else {
        this.elegido.set({ name: post.title, subtitle: '', data: (post.data as Datos) ?? {} });
      }
      this.paso.set(2);
    }
    try {
      const copia = await this.social.getMyBackup();
      this.contenido = copia?.contenido ?? {};
      this.actualizada.set(copia?.actualizada ?? null);
      this.sinCopia.set(!copia);
      if (post?.creation_type === 'coleccion') this.marcarLoQueLlevaba();
    } catch (e: any) {
      this.error.set(
        e?.message === 'NOT_LOGGED_IN'
          ? 'Inicia sesión para publicar.'
          : 'No se ha podido leer tu copia en la nube.',
      );
    } finally {
      this.cargando.set(false);
    }
  }

  // ── Lo que hay en la copia ────────────────────────────────

  /** Lo que hay creado de un tipo, con el mismo formato con el que lo publica la app. */
  protected piezas(tipo: CreationType): Pieza[] {
    if (tipo === 'coleccion') return [];
    const lista = (this.contenido[CREATION_TYPE_INFO[tipo].exportKey] ?? []) as Datos[];
    return lista
      .filter((d) => d && typeof d === 'object')
      .map((d) => this.pieza(tipo, d));
  }

  private pieza(tipo: CreationType, d: Datos): Pieza {
    switch (tipo) {
      case 'subclase': {
        const sub = (d['subclass'] as Datos) ?? d;
        const padre = (d['parentClassName'] as string) ?? '';
        return {
          name: sub['nombre'] ?? 'Sin nombre',
          subtitle: padre ? `Subclase de ${padre}` : 'Subclase',
          data: { clasePadre: padre, ...sub },
        };
      }
      case 'subraza': {
        const sub = (d['subraza'] as Datos) ?? d;
        const padre = (d['parentRaceName'] as string) ?? '';
        return {
          name: sub['nombre'] ?? 'Sin nombre',
          subtitle: padre ? `Subraza de ${padre}` : 'Subraza',
          data: { razaPadre: padre, ...sub },
        };
      }
      default:
        return { name: nombreDe(d) ?? 'Sin nombre', subtitle: this.subtitulo(tipo, d), data: d };
    }
  }

  private subtitulo(tipo: CreationType, d: Datos): string {
    switch (tipo) {
      case 'raza':
        return d['definicion'] ?? '';
      case 'clase':
        return `${d['rol'] ?? ''} • PV: ${d['pv'] ?? '—'} • Escudo: ${d['escudo'] ?? '—'}`;
      case 'habilidad':
        return `${d['tipo'] ?? ''} • nivel ${d['nivel'] ?? '—'}${d['coste'] ? ` • ${d['coste']}` : ''}`;
      case 'pasiva':
        return `${d['tipo'] ?? ''} • nivel ${d['nivel'] ?? '—'}`;
      case 'condicion':
        return [
          TIPOS_DE_CONDICION[d['type']],
          DURACIONES[d['duration']],
          ...condicionEnPalabras(d),
          ...(condicionEnPalabras(d).length ? [] : ['la resuelve la mesa']),
        ].filter(Boolean).join(' • ');
      case 'arma':
        return `${d['tipo'] ?? ''} • ${d['ataques'] ?? 1}d${d['dado'] ?? 6} • ${capitalizar(d['rareza'])}`;
      case 'enemigo':
        return `${d['tipo'] ?? ''} • ${capitalizar(d['tier'])} • ${cuantos(d['habilidades'])} habilidades • `
          + `${cuantos(d['pasivas'])} pasivas`;
      case 'accesorio':
        return `${capitalizar(d['rareza'])} • Precio: ${d['precio'] ?? '—'}`;
      case 'campana':
        return `${d['recommendedPlayers'] ?? '—'} jugadores • ${cuantos(d['sections'])} secciones • `
          + `${cuantos(d['encounters'])} encuentros`;
      default:
        return '';
    }
  }

  // ── Pasos ─────────────────────────────────────────────────

  protected elegirTipo(tipo: CreationType) {
    this.tipo.set(tipo);
    this.error.set('');
    this.paso.set(1);
  }

  protected elegir(p: Pieza) {
    this.elegido.set(p);
    this.paso.set(2);
  }

  protected cambiarContenido() {
    this.error.set('');
    this.paso.set(1);
  }

  protected atras() {
    this.error.set('');
    const paso = this.paso();
    // Al editar, el tipo no se cambia: de los detalles se vuelve a cerrar.
    if (this.editando && (paso === 2 || paso === 1)) {
      if (paso === 1) this.paso.set(2);
      else this.closed.emit();
      return;
    }
    if (paso === 0) this.closed.emit();
    else this.paso.set(paso - 1);
  }

  // ── Colección ─────────────────────────────────────────────

  protected marcada(tipo: CreationType, nombre: string): boolean {
    return this.enLaColeccion()[tipo]?.includes(nombre) ?? false;
  }

  protected alternar(tipo: CreationType, nombre: string) {
    this.enLaColeccion.update((m) => {
      const los = m[tipo] ?? [];
      return { ...m, [tipo]: los.includes(nombre) ? los.filter((n) => n !== nombre) : [...los, nombre] };
    });
  }

  /** Al editar una colección salen marcadas las creaciones de tu copia que ya iban dentro. */
  private marcarLoQueLlevaba() {
    const original = this.coleccionOriginal ?? {};
    const marcadas: Partial<Record<CreationType, string[]>> = {};
    for (const t of this.tiposQueCaben) {
      const antes = new Set(
        ((original[t.exportKey] as unknown[]) ?? []).map((p) => nombreDe(p)).filter(Boolean) as string[],
      );
      const aqui = this.piezas(t.value).map((p) => p.name).filter((n) => antes.has(n));
      if (aqui.length) marcadas[t.value] = aqui;
    }
    this.enLaColeccion.set(marcadas);
  }

  /** Lo que lleva la colección, con la clave de cada tipo, como en la app. */
  private datosDeLaColeccion(): Datos {
    const original = this.coleccionOriginal;
    if (this.cuantasPiezas() === 0 && original) return original;
    const datos: Datos = {};
    for (const t of this.tiposQueCaben) {
      const marcados = this.enLaColeccion()[t.value] ?? [];
      const items = this.piezas(t.value);
      const aqui = new Set(items.map((i) => i.name));
      const piezas = [
        ...items.filter((i) => marcados.includes(i.name)).map((i) => i.data),
        // Lo que llevaba y no está en tu copia no se puede desmarcar: se
        // queda, para no perderlo al editar.
        ...((original?.[t.exportKey] as unknown[]) ?? []).filter((p) => !aqui.has(nombreDe(p) ?? '')),
      ];
      if (piezas.length) datos[t.exportKey] = piezas;
    }
    return datos;
  }

  protected loQueLleva(): string {
    return this.tiposQueCaben
      .filter((t) => this.enLaColeccion()[t.value]?.length)
      .map((t) => `${this.enLaColeccion()[t.value]!.length} ${t.plural.toLowerCase()}`)
      .join(', ');
  }

  // ── Publicar ──────────────────────────────────────────────

  protected async publicar() {
    if (this.publicando()) return;
    const tipo = this.tipo();
    if (!tipo) return;
    const esColeccion = tipo === 'coleccion';
    const titulo = esColeccion ? this.nombre().trim() : this.elegido()?.name ?? '';
    if (esColeccion && !titulo) {
      this.error.set('Ponle un nombre a la colección.');
      return;
    }
    const data = esColeccion ? this.datosDeLaColeccion() : this.elegido()?.data;
    if (!data || !Object.keys(data).length) {
      this.error.set(esColeccion ? 'Marca al menos una creación.' : 'Elige qué quieres publicar.');
      return;
    }
    const tags = this.tags().split(',').map((t) => t.trim()).filter(Boolean);

    this.publicando.set(true);
    this.error.set('');
    try {
      const post = this.editPost;
      if (post) {
        await this.social.updatePost(post.id, {
          title: titulo,
          description: this.descripcion().trim(),
          image_url: post.image_url ?? null,
          data,
          tags,
        });
      } else {
        await this.social.createPost({
          creation_type: tipo,
          title: titulo,
          description: this.descripcion().trim(),
          data,
          tags,
        });
      }
      this.published.emit();
    } catch (e: any) {
      this.error.set(this.loQuePasa(e));
    } finally {
      this.publicando.set(false);
    }
  }

  /** El servidor tiene su propia lista de tipos: si aún no conoce uno, se dice claro. */
  private loQuePasa(e: any): string {
    const msg = String(e?.message ?? e ?? '');
    if (msg.includes('creation_type') || msg.includes('check constraint')) {
      return 'La Comunidad todavía no admite este tipo de creación. Inténtalo más adelante.';
    }
    return msg || 'No se ha podido publicar.';
  }

  protected fecha(iso: string | null): string {
    return iso
      ? new Date(iso).toLocaleString('es-ES', {
          day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
        })
      : '';
  }
}
