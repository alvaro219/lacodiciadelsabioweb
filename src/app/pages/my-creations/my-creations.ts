import { Component, DestroyRef, computed, effect, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SocialService } from '../../services/social.service';
import { MyCopyService, CopiaLeida } from '../../services/my-copy.service';
import { CREATION_TYPES, SocialPost } from '../../models/social.model';
import { PublicarCreacion } from '../../components/publicar-creacion/publicar-creacion';
import { EditorCreacion } from '../../components/editor-creacion/editor-creacion';
import {
  Copia, Json, TIPOS_DE_LA_COPIA, TIPOS_EDITABLES, TipoEditable, avisoDeLimite, borrarDe, claveDe, esEditable, nombreDe,
  puedeCrear,
} from '../../utils/my-creations';

const TYPE_LABELS: Record<string, string> = Object.fromEntries(CREATION_TYPES.map((t) => [t.value, t.label]));

/**
 * Mis creaciones: lo que has creado (la copia en la nube, la misma que
 * sincroniza la app) y lo que has publicado en la Comunidad.
 *
 * Lo creado aquí le llega al móvil al momento si tiene la app abierta (y si
 * no, al abrirla), y lo creado en el móvil aparece aquí solo en cuanto se
 * sube, sin recargar: la página escucha la copia por Realtime y, por si el
 * aviso se pierde, la vuelve a mirar al volver a la pestaña.
 */
@Component({
  selector: 'app-my-creations',
  imports: [RouterLink, PublicarCreacion, EditorCreacion],
  templateUrl: './my-creations.html',
  styleUrl: './my-creations.scss'
})
export class MyCreations {
  protected readonly pestana = signal<'creadas' | 'publicadas'>('creadas');

  /**
   * La web deja crear desde antes de que salga la app que sincroniza (la 1.3.0, el 25/12/2026).
   * Hasta entonces la app de Google Play sube su copia entera y pisaría lo hecho aquí: se avisa.
   * Se deja unos días más, lo que tarda la gente en actualizar.
   */
  protected readonly antesDeLaAppQueSincroniza = () => Date.now() < Date.UTC(2027, 0, 8);

  // ─── Lo publicado ───
  protected posts = signal<SocialPost[]>([]);
  protected loading = signal(true);
  protected error = signal('');
  protected confirmId = signal<string | null>(null);
  protected deleting = signal(false);
  protected editingPost = signal<SocialPost | null>(null);

  readonly TYPE_LABELS = TYPE_LABELS;

  // ─── Lo creado ───
  protected readonly copia = signal<CopiaLeida | null>(null);
  protected readonly cargandoCopia = signal(true);
  protected readonly errorCopia = signal('');
  protected readonly editor = signal<{ tipo: TipoEditable; item: Json | null } | null>(null);
  protected readonly borrando = signal<{ tipo: string; item: Json } | null>(null);
  protected readonly borrandoAhora = signal(false);
  protected readonly aviso = signal('');

  protected readonly editables = TIPOS_EDITABLES;

  /** Los tipos con algo dentro, en su orden. */
  protected readonly grupos = computed(() => {
    const c = this.copia()?.creaciones ?? {};
    return TIPOS_DE_LA_COPIA
      .map((t) => ({ ...t, items: c[t.tipo] ?? [], editable: esEditable(t.tipo) }))
      .filter((g) => g.items.length > 0);
  });

  protected readonly nombreDe = nombreDe;
  protected readonly claveDe = claveDe;

  private dejarDeEscuchar: (() => void) | null = null;

  constructor(protected social: SocialService, private copias: MyCopyService, destroyRef: DestroyRef) {
    const alVolver = () => {
      if (document.visibilityState === 'visible' && this.social.currentUser()) void this.refrescarCopia();
    };
    document.addEventListener('visibilitychange', alVolver);
    destroyRef.onDestroy(() => {
      document.removeEventListener('visibilitychange', alVolver);
      this.dejarDeEscuchar?.();
    });

    // La sesión puede llegar después de abrir la página (entrando directamente).
    effect(() => {
      const user = this.social.currentUser();
      if (this.social.authLoading()) return;
      untracked(() => (user ? this.cargarTodo() : this.vaciar()));
    });
  }

  private vaciar() {
    this.dejarDeEscuchar?.();
    this.dejarDeEscuchar = null;
    this.posts.set([]);
    this.copia.set(null);
    this.loading.set(false);
    this.cargandoCopia.set(false);
  }

  private async cargarTodo() {
    this.dejarDeEscuchar?.();
    this.dejarDeEscuchar = this.copias.escuchar((version) => {
      // Lo que acaba de guardar esta página ya lo tiene: solo se lee lo de otros.
      if (version == null || version !== this.copia()?.version) void this.refrescarCopia();
    });
    await Promise.all([this.cargarPublicadas(), this.cargarCopia()]);
  }

  /** Vuelve a leer la copia sin enseñar «cargando», que la lista ya está a la vista. */
  private async refrescarCopia() {
    try {
      const leida = await this.copias.leer();
      // Una lectura vieja que llega tarde no pisa una más nueva.
      if (!leida || leida.version >= (this.copia()?.version ?? 0)) this.copia.set(leida);
    } catch {
      // Sin conexión: se queda lo que se ve, y la próxima vez será.
    }
  }

  private async cargarPublicadas() {
    this.loading.set(true);
    try {
      this.posts.set(await this.social.getMyPosts());
    } catch (e: any) {
      this.error.set(e?.message ?? 'Error cargando creaciones.');
    } finally {
      this.loading.set(false);
    }
  }

  protected async cargarCopia() {
    this.cargandoCopia.set(true);
    this.errorCopia.set('');
    try {
      this.copia.set(await this.copias.leer());
    } catch (e: any) {
      this.errorCopia.set(e?.message ?? 'No se pudo leer tu copia.');
    } finally {
      this.cargandoCopia.set(false);
    }
  }

  // ─── Crear, editar, borrar ───

  protected readonly avisoDeLimite = avisoDeLimite;

  protected puedeCrear(tipo: TipoEditable): boolean {
    return puedeCrear(this.copiaActual(), tipo, this.social.isPremium());
  }

  protected crear(tipo: TipoEditable) {
    this.aviso.set('');
    this.editor.set({ tipo, item: null });
  }

  protected editar(tipo: string, item: Json) {
    if (!esEditable(tipo)) return;
    this.aviso.set('');
    this.editor.set({ tipo, item });
  }

  protected copiaActual(): Copia {
    return this.copia()?.creaciones ?? {};
  }

  protected alGuardar(guardada: CopiaLeida) {
    const e = this.editor();
    this.copia.set(guardada);
    this.editor.set(null);
    this.aviso.set(
      `${e?.item ? 'Guardado' : 'Creado'}. Llegará a tu móvil la próxima vez que abras la app con la sesión iniciada.`,
    );
  }

  protected async confirmarBorrado() {
    const b = this.borrando();
    if (!b) return;
    this.borrandoAhora.set(true);
    try {
      const clave = claveDe(b.tipo, b.item);
      this.copia.set(await this.copias.cambiar((c) => borrarDe(c, b.tipo, clave)));
      this.aviso.set('Borrado. También se borrará del móvil al sincronizar.');
    } catch (e: any) {
      this.errorCopia.set(e?.message ?? 'No se pudo borrar.');
    } finally {
      this.borrando.set(null);
      this.borrandoAhora.set(false);
    }
  }

  /** Una línea debajo del nombre, para reconocerla. */
  protected subtitulo(tipo: string, item: Json): string {
    switch (tipo) {
      case 'subrazas': return `de ${item['parentRaceName']}`;
      case 'subclasses': return `de ${item['parentClassName']}`;
      case 'campaigns': return `${item['estimatedSessions'] ?? 1} sesiones · ${(item['encounters'] ?? []).length} encuentros`;
      case 'enemies': return `${item['tipo'] ?? ''} · ${item['pv'] ?? '?'} PV`;
      case 'classes': return `${item['rol'] ?? ''} · ${item['esMagica'] ? 'mágica' : 'marcial'}`;
      case 'weapons': return `${item['tipo'] ?? ''} · 1d${item['dado'] ?? '?'}`;
      case 'accessories': return `${item['precio'] ?? 0} monedas`;
      case 'races': return `${item['tamano'] ?? ''} · ${item['velocidad'] ?? ''} pies`;
      default: return '';
    }
  }

  protected fechaYHora(d: string | null): string {
    if (!d) return '';
    return new Date(d).toLocaleString('es-ES', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  }

  // ─── Lo publicado ───

  startEdit(post: SocialPost) { this.editingPost.set(post); }
  onEdited() {
    const edited = this.editingPost();
    this.editingPost.set(null);
    if (edited) {
      this.social.getMyPosts().then(list => this.posts.set(list));
    }
  }

  askDelete(id: string) { this.confirmId.set(id); }
  cancelDelete() { this.confirmId.set(null); }

  async confirmDelete() {
    const id = this.confirmId();
    if (!id) return;
    this.deleting.set(true);
    try {
      await this.social.deletePost(id);
      this.posts.update(list => list.filter(p => p.id !== id));
      this.confirmId.set(null);
    } catch (e: any) {
      this.error.set(e?.message ?? 'Error al eliminar.');
    } finally {
      this.deleting.set(false);
    }
  }

  formatDate(d: string) {
    return new Date(d).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
  }
}
