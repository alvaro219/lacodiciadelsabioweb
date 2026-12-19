import { Component, DestroyRef, OnInit, signal, computed, effect, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { SocialService } from '../../services/social.service';
import { MyCopyService } from '../../services/my-copy.service';
import {
  Procedencia, contenidoDe, descargaDe, hayVersionNueva, laTienes, publicacionesQueTienes,
} from '../../utils/community-import';
import type { Copia } from '../../utils/my-creations';
import { ORDENES, OrdenDeLaComunidad } from '../../utils/community-search';
import {
  SocialPost, SocialComment, CreationType, CreationFamily,
  CREATION_FAMILIES, CREATION_TYPES, CREATION_TYPE_INFO, nombreDe
} from '../../models/social.model';
import { PublicarCreacion } from '../../components/publicar-creacion/publicar-creacion';
import { condicionEnPalabras, efectosEnPalabras } from '../../utils/effect-words';
import { leerNivel, textoDeNivel } from '../../models/nivel-recomendado';
import { HUECOS, huecosEnUso, separarCoste } from '../../utils/my-creations';

@Component({
  selector: 'app-creaciones',
  imports: [RouterLink, FormsModule, PublicarCreacion],
  templateUrl: './creaciones.html',
  styleUrl: './creaciones.scss'
})
export class Creaciones implements OnInit {
  protected posts = signal<SocialPost[]>([]);
  protected postsLoading = signal(false);
  protected postsError = signal('');
  protected hasMorePosts = signal(true);
  protected currentPage = signal(0);
  private loadTimeout: any;

  protected readonly expandedPostId = signal<string | null>(null);
  protected readonly postComments = signal<Partial<Record<string, SocialComment[]>>>({});
  protected readonly commentsLoading = signal<Partial<Record<string, boolean>>>({});
  protected readonly newComment = signal<Record<string, string>>({});
  protected readonly commentSubmitting = signal<Record<string, boolean>>({});
  protected readonly commentError = signal<Record<string, string>>({});

  protected readonly loginEmail = signal('');
  protected readonly loginPassword = signal('');
  protected readonly loginError = signal('');
  protected readonly loginLoading = signal(false);
  protected readonly showLoginForm = signal(false);
  protected readonly showCreacionForm = signal(false);
  // Filtro como el de la app: «Todos», una familia entera o un tipo de ella.
  protected readonly activeFamily = signal<CreationFamily | null>(null);
  protected readonly activeTipo = signal<CreationType | null>(null);

  // La búsqueda la hace el servidor (título, autor o etiqueta), así que
  // encuentra también lo que aún no se ha cargado. Espera a que se deje de
  // escribir para no preguntar en cada letra.
  protected readonly searchQuery = signal('');
  private searchTimer: ReturnType<typeof setTimeout> | null = null;
  protected readonly filteredPosts = computed(() => this.posts());

  // Qué va primero, y si solo se enseña lo que ya tienes descargado.
  protected readonly ordenes = ORDENES;
  protected readonly orden = signal<OrdenDeLaComunidad>('recientes');
  protected readonly soloDescargados = signal(false);

  protected readonly detailPost = signal<SocialPost | null>(null);
  protected readonly downloadedPost = signal<SocialPost | null>(null);
  protected readonly reportingPost = signal<SocialPost | null>(null);
  protected readonly reportReason = signal('');
  protected readonly reportSending = signal(false);
  protected readonly reportError = signal('');
  protected readonly reportSuccess = signal(false);

  readonly reportReasons = [
    'Contenido inapropiado',
    'Spam o publicidad',
    'Plagio o copia',
    'Mecánicas rotas / no balanceadas',
    'Otro'
  ];

  protected readonly currentUser = computed(() => this.social.currentUser());
  protected readonly authLoading = computed(() => this.social.authLoading());

  readonly families = CREATION_FAMILIES;
  readonly typeInfo = CREATION_TYPE_INFO;

  private authResolved = false;

  constructor(protected social: SocialService, private copias: MyCopyService) {
    // When auth finishes and we have a user but no posts loaded, reload
    effect(() => {
      const loading = this.social.authLoading();
      const user = this.social.currentUser();
      if (!loading && user && !this.authResolved) {
        this.authResolved = true;
        if (this.posts().length === 0 && !this.postsLoading()) {
          this.loadPosts(true);
        }
      }
      if (!loading) this.authResolved = true;
    });

    // Tu copia, para marcar lo que ya tienes de la Comunidad. Se pone al día
    // sola si cambia (desde la app, desde Mis creaciones).
    let dejarDeOir: (() => void) | null = null;
    let deQuien: string | null = null;
    effect(() => {
      const uid = this.social.currentUser()?.id ?? null;
      if (uid === deQuien) return;
      deQuien = uid;
      dejarDeOir?.();
      dejarDeOir = null;
      this.miCopia.set(null);
      if (!uid) return;
      void this.cargarMiCopia();
      dejarDeOir = this.copias.escuchar(() => void this.cargarMiCopia());
    });
    inject(DestroyRef).onDestroy(() => dejarDeOir?.());
  }

  /** Tu copia en la nube, o null sin sesión o mientras se lee. */
  protected readonly miCopia = signal<Copia | null>(null);

  /** Las publicaciones de las que tienes algo añadido, para marcarlas. */
  protected readonly tuyas = computed(() => publicacionesQueTienes(this.miCopia()));

  /** Cómo está [post] en tus creaciones: lo tienes, o lo tienes y el autor lo ha cambiado. */
  estadoEnTuCopia(post: SocialPost): 'tuya' | 'nueva' | null {
    if (!this.tuyas().has(post.id)) return null;
    return hayVersionNueva(descargaDe(this.miCopia(), post.id), post.updated_at) ? 'nueva' : 'tuya';
  }

  /** Si lo que se ve (o la colección de la pieza) ha cambiado desde que lo añadiste. */
  protected readonly versionNueva = computed(() => {
    const post = this.detailPost();
    if (!post) return false;
    const de = this.coleccionDeLaPieza() ?? post;
    return hayVersionNueva(descargaDe(this.miCopia(), de.id), de.updated_at);
  });

  private async cargarMiCopia() {
    try {
      const leida = await this.copias.leer();
      const antes = this.tuyas();
      this.miCopia.set(leida?.creaciones ?? {});
      // Viendo solo las descargadas, la lista depende de cuáles son.
      const ahora = this.tuyas();
      const cambian = antes.size !== ahora.size || [...ahora].some(id => !antes.has(id));
      if (this.soloDescargados() && cambian) void this.loadPosts(true);
    } catch {
      // Sin la copia solo se pierde la marca; añadir sigue funcionando.
    }
  }

  /** Si lo que se ve ya está en tus creaciones, añadido desde aquí: cuándo. */
  protected readonly laTienesDesde = computed(() => {
    const post = this.detailPost();
    if (!post) return null;
    const de = (this.coleccionDeLaPieza() ?? post).id;
    const copia = this.miCopia();
    if (!laTienes(copia, de, contenidoDe(post.creation_type, post.title, post.data as any))) return null;
    return `${descargaDe(copia, de)?.['anadidaEl'] ?? ''}`;
  });

  async ngOnInit() {
    this.startLoadTimeout();
    try {
      await this.loadPosts(true);
    } catch (err) {
      console.error('[Creaciones] ngOnInit error:', err);
      this.postsLoading.set(false);
      this.postsError.set('Error al cargar las creaciones. Pulsa "Reintentar".');
    } finally {
      this.clearLoadTimeout();
    }
  }

  private startLoadTimeout() {
    this.clearLoadTimeout();
    this.loadTimeout = setTimeout(() => {
      if (this.postsLoading() && this.posts().length === 0) {
        console.warn('[Creaciones] Timeout de carga alcanzado');
        this.postsLoading.set(false);
        this.postsError.set('La carga está tardando demasiado. Pulsa "Reintentar".');
      }
    }, 10000);
  }

  private clearLoadTimeout() {
    if (this.loadTimeout) {
      clearTimeout(this.loadTimeout);
      this.loadTimeout = null;
    }
  }

  /** Cuál es la última carga pedida: la respuesta de una anterior se tira. */
  private cargaActual = 0;

  async loadPosts(reset = false) {
    // Seguir cargando espera a que acabe lo que se esté cargando; cambiar la
    // búsqueda, el orden o el filtro no, porque lo de antes ya no vale.
    if (this.postsLoading() && !reset) return;
    const carga = ++this.cargaActual;

    if (reset) {
      this.currentPage.set(0);
      this.posts.set([]);
      this.hasMorePosts.set(true);
    }
    if (!this.hasMorePosts()) return;

    this.postsLoading.set(true);
    this.postsError.set('');
    this.startLoadTimeout();

    try {
      const tipo = this.activeTipo();
      const newPosts = await this.social.getPosts(
        this.currentPage(), 12,
        tipo ? [tipo] : this.activeFamily()?.types,
        this.searchQuery(),
        this.orden(),
        this.soloDescargados() ? this.tuyas() : undefined,
      );
      if (carga !== this.cargaActual) return;
      if (reset) {
        this.posts.set(newPosts);
      } else {
        this.posts.update(prev => [...prev, ...newPosts]);
      }
      this.hasMorePosts.set(newPosts.length === 12);
      this.currentPage.update(p => p + 1);
    } catch (err) {
      if (carga !== this.cargaActual) return;
      console.error('Error loading posts:', err);
      this.postsError.set('Error al cargar las creaciones. Pulsa "Reintentar".');
    } finally {
      if (carga === this.cargaActual) {
        this.postsLoading.set(false);
        this.clearLoadTimeout();
      }
    }
  }

  async retryLoadPosts() {
    this.postsError.set('');
    await this.loadPosts(true);
  }

  async setFamilyFilter(family: CreationFamily | null) {
    this.activeFamily.set(family);
    this.activeTipo.set(null);
    await this.loadPosts(true);
  }

  onSearch(texto: string) {
    this.searchQuery.set(texto);
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => {
      this.searchTimer = null;
      void this.loadPosts(true);
    }, texto ? 350 : 0);
  }

  async setOrden(orden: OrdenDeLaComunidad) {
    if (orden === this.orden()) return;
    this.orden.set(orden);
    await this.loadPosts(true);
  }

  /** Lo descargado está en tu copia de la nube, así que hace falta sesión. */
  async toggleSoloDescargados() {
    if (!this.currentUser()) {
      this.showLoginForm.set(true);
      return;
    }
    this.soloDescargados.update(v => !v);
    await this.loadPosts(true);
  }

  async setTipoFilter(tipo: CreationType | null) {
    this.activeTipo.set(tipo);
    await this.loadPosts(true);
  }

  async onCreacionPublished() {
    this.showCreacionForm.set(false);
    await this.loadPosts(true);
  }

  async onToggleLike(post: SocialPost) {
    if (!this.currentUser()) {
      this.showLoginForm.set(true);
      return;
    }
    const wasLiked = post.user_has_liked;
    this.posts.update(posts =>
      posts.map(p => p.id === post.id
        ? { ...p, user_has_liked: !wasLiked, likes_count: p.likes_count + (wasLiked ? -1 : 1) }
        : p
      )
    );
    try {
      await this.social.toggleLike(post.id);
    } catch {
      this.posts.update(posts =>
        posts.map(p => p.id === post.id
          ? { ...p, user_has_liked: wasLiked, likes_count: p.likes_count + (wasLiked ? 1 : -1) }
          : p
        )
      );
    }
  }

  async toggleComments(postId: string) {
    if (this.expandedPostId() === postId) {
      this.expandedPostId.set(null);
      return;
    }
    this.expandedPostId.set(postId);
    if (!this.postComments()[postId]) {
      await this.loadComments(postId);
    }
  }

  private async loadComments(postId: string) {
    this.commentsLoading.update(s => ({ ...s, [postId]: true }));
    try {
      const comments = await this.social.getComments(postId);
      this.postComments.update(s => ({ ...s, [postId]: comments }));
    } catch {
      this.postComments.update(s => ({ ...s, [postId]: [] }));
    } finally {
      this.commentsLoading.update(s => ({ ...s, [postId]: false }));
    }
  }

  async onSubmitComment(postId: string) {
    const user = this.currentUser();
    if (!user) { this.showLoginForm.set(true); return; }

    const content = (this.newComment()[postId] ?? '').trim();
    if (!content) return;

    this.commentError.update(s => ({ ...s, [postId]: '' }));
    this.commentSubmitting.update(s => ({ ...s, [postId]: true }));
    try {
      const comment = await this.social.addComment(postId, content);
      this.postComments.update(s => ({ ...s, [postId]: [...(s[postId] ?? []), comment] }));
      this.newComment.update(s => ({ ...s, [postId]: '' }));
      this.posts.update(posts =>
        posts.map(p => p.id === postId ? { ...p, comments_count: p.comments_count + 1 } : p)
      );
    } catch (e: any) {
      const msg = e?.message ?? '';
      if (msg === 'NOT_LOGGED_IN') {
        this.showLoginForm.set(true);
      } else {
        this.commentError.update(s => ({ ...s, [postId]: 'Error al enviar el comentario. Inténtalo de nuevo.' }));
      }
      console.error('[Creaciones] addComment error:', e);
    } finally {
      this.commentSubmitting.update(s => ({ ...s, [postId]: false }));
    }
  }

  getCommentText(postId: string): string {
    return this.newComment()[postId] ?? '';
  }

  setCommentText(postId: string, value: string) {
    this.newComment.update(s => ({ ...s, [postId]: value }));
  }

  getTypeIcon(type: string): string {
    return CREATION_TYPE_INFO[type as CreationType]?.icon ?? '📜';
  }

  getTypeLabel(type: string): string {
    return CREATION_TYPE_INFO[type as CreationType]?.label ?? type;
  }

  formatDate(dateStr: string): string {
    const d = new Date(dateStr);
    return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  async onLogin() {
    this.loginError.set('');
    const email = this.loginEmail().trim();
    const pass = this.loginPassword();
    if (!email || !pass) {
      this.loginError.set('Introduce email y contraseña.');
      return;
    }
    this.loginLoading.set(true);
    try {
      await this.social.signInWithEmail(email, pass);
      this.showLoginForm.set(false);
      this.loginEmail.set('');
      this.loginPassword.set('');
      await this.loadPosts(true);
    } catch (e: any) {
      if (e?.message === 'TIMEOUT') {
        // Auth may have succeeded but lock hung — check if user appeared
        if (this.social.currentUser()) {
          this.showLoginForm.set(false);
          await this.loadPosts(true);
        } else {
          this.loginError.set('El inicio de sesión está tardando. Recarga la página e inténtalo de nuevo.');
        }
      } else {
        this.loginError.set('Email o contraseña incorrectos.');
      }
    } finally {
      this.loginLoading.set(false);
    }
  }

  async onLoginGoogle() {
    try {
      await this.social.signInWithGoogle();
    } catch {
      this.loginError.set('Error al iniciar sesión con Google.');
    }
  }

  async onLogout() {
    await this.social.signOut();
    this.posts.update(posts => posts.map(p => ({ ...p, user_has_liked: false })));
  }

  async onDownload(post: SocialPost) {
    await this.social.downloadPost(post);
    this.posts.update(list =>
      list.map(p => p.id === post.id ? { ...p, downloads_count: (p.downloads_count ?? 0) + 1 } : p)
    );
    this.downloadedPost.set(post);
  }

  // ─── Añadir a tus creaciones (la «carpeta en la nube») ───

  /** Lo que ha pasado al añadir lo que se está viendo, o null. */
  protected readonly anadido = signal<{ texto: string; bien: boolean } | null>(null);
  protected readonly anadiendo = signal(false);

  /**
   * Mete lo que se ve en tu copia de la nube, como «Descargar» en la app: sin
   * archivos, y le llega sola a la app. Si es una pieza de una colección,
   * solo esa.
   */
  async anadirAMisCreaciones(post: SocialPost) {
    if (!this.currentUser()) {
      this.closeDetail();
      this.showLoginForm.set(true);
      return;
    }
    this.anadiendo.set(true);
    this.anadido.set(null);
    try {
      const contado = this.coleccionDeLaPieza() ?? post;
      const r = await this.copias.anadir(
        contenidoDe(post.creation_type, post.title, post.data as any),
        this.procedenciaDe(contado),
      );
      if (r.nuevas) this.miCopia.set(r.copia);
      if (r.nuevas) {
        void this.social.incrementDownloads(contado.id).catch(() => {});
        this.posts.update((list) =>
          list.map((p) => (p.id === contado.id
            ? { ...p, downloads_count: (p.downloads_count ?? 0) + 1 }
            : p)));
      }
      const que = r.nuevas === 1 ? 'Añadida' : `Añadidas ${r.nuevas}`;
      this.anadido.set(
        r.nuevas
          ? {
            texto: `${que} a tus creaciones. Le llega sola a la app`
              + `${r.yaEstaban ? ` (${r.yaEstaban} ya las tenías)` : ''}.`,
            bien: true,
          }
          : r.errores.length
            ? { texto: r.errores[0], bien: false }
            : { texto: 'Ya lo tenías en tus creaciones.', bien: true },
      );
    } catch (e: any) {
      this.anadido.set({ texto: e?.message ?? 'No se ha podido añadir.', bien: false });
    } finally {
      this.anadiendo.set(false);
    }
  }

  private procedenciaDe(post: SocialPost): Procedencia {
    return {
      postId: post.id,
      tipo: post.creation_type,
      titulo: post.title,
      autor: post.username,
      autorId: post.user_id,
      version: post.version ?? null,
      actualizada: post.updated_at ?? null,
    };
  }

  /**
   * Trae la versión nueva de lo que se ve (una publicación entera, no una
   * pieza suelta): lo que ha cambiado entra como «(copia)» junto a lo tuyo.
   */
  async traerLaVersionNueva(post: SocialPost) {
    this.anadiendo.set(true);
    this.anadido.set(null);
    try {
      const r = await this.copias.traerVersionNueva(
        contenidoDe(post.creation_type, post.title, post.data as any),
        this.procedenciaDe(post),
      );
      this.miCopia.set(r.copia);
      const partes = [
        r.copias ? `${r.copias} como «(copia)» junto a la tuya` : '',
        r.nuevas ? `${r.nuevas} que no tenías` : '',
      ].filter(Boolean);
      this.anadido.set(
        partes.length
          ? { texto: `Versión nueva traída: ${partes.join(' y ')}. Lo tuyo sigue como estaba.`, bien: true }
          : r.errores.length
            ? { texto: r.errores[0], bien: false }
            : { texto: 'No ha cambiado nada de lo que tienes: ya estás al día.', bien: true },
      );
    } catch (e: any) {
      this.anadido.set({ texto: e?.message ?? 'No se ha podido traer.', bien: false });
    } finally {
      this.anadiendo.set(false);
    }
  }

  closeDownload() {
    this.downloadedPost.set(null);
  }

  onReport(post: SocialPost) {
    this.reportingPost.set(post);
    this.reportReason.set('');
    this.reportError.set('');
    this.reportSuccess.set(false);
  }

  closeReport() {
    this.reportingPost.set(null);
  }

  async submitReport() {
    const post = this.reportingPost();
    const reason = this.reportReason();
    if (!post || !reason) return;
    this.reportSending.set(true);
    this.reportError.set('');
    try {
      await this.social.reportPost(post.id, reason);
      this.reportSuccess.set(true);
      this.posts.update(list =>
        list.map(p => p.id === post.id ? { ...p, user_has_reported: true } : p)
      );
      setTimeout(() => this.closeReport(), 1500);
    } catch (e: any) {
      this.reportError.set(e?.message ?? 'Error al enviar el reporte.');
    } finally {
      this.reportSending.set(false);
    }
  }

  openDetail(post: SocialPost) {
    this.anadido.set(null);
    this.detailPost.set(post);
  }
  closeDetail() {
    this.anadido.set(null);
    this.detailPost.set(null);
    this.coleccionDeLaPieza.set(null);
  }

  /** Returns data field or fallback */
  /** El nivel recomendado de una campaña publicada, en texto. */
  nivelDe(json: unknown): string | null {
    return textoDeNivel(leerNivel(json));
  }

  d(key: string): any {
    return this.detailPost()?.data?.[key] ?? null;
  }

  /** Returns subclass ability object */
  hab(key: string): any {
    return (this.detailPost()?.data as any)?.habilidades?.[key] ?? null;
  }

  /**
   * Los rasgos de una raza. Raza.toJson los guarda en su primera subraza (la
   * estándar, que es la raza misma); las publicaciones viejas, arriba.
   */
  rasgosDeRaza(): string[] {
    const data = (this.detailPost()?.data ?? {}) as any;
    const r = Array.isArray(data.rasgos) && data.rasgos.length ? data.rasgos : data.subrazas?.[0]?.rasgos;
    return Array.isArray(r) ? r.map(String) : [];
  }

  /**
   * Un arma de la subclase. Subclase.toJson las guarda dentro de «armas»; las
   * publicaciones viejas, sueltas.
   */
  arma(key: string): any {
    const data = this.detailPost()?.data as any;
    return data?.armas?.[key] ?? data?.[key] ?? null;
  }

  /**
   * Las habilidades de la subclase, como las guarda la app (hap1…had con su
   * coste delante, su nombre en hap1Nombre…), en el orden de los huecos y solo
   * las que usa su estilo. Las publicaciones viejas traen «habilidades».
   */
  habilidadesDeSubclase(): { etiqueta: string; nombre: string; coste: string; texto: string; mejorada: string; hace: string[] }[] {
    const data = (this.detailPost()?.data ?? {}) as any;
    const viejas = data.habilidades;
    if (viejas && typeof viejas === 'object') {
      return Object.entries(viejas)
        .filter(([, h]: [string, any]) => h && (h.nombre || h.descripcion))
        .map(([k, h]: [string, any]) => ({
          etiqueta: this.habLabel(k),
          nombre: h.nombre ?? '',
          coste: [h.coste, h.acciones ? `Acciones: ${h.acciones}` : ''].filter(Boolean).join(' · '),
          texto: h.descripcion ?? '',
          mejorada: '',
          hace: [],
        }));
    }
    const enUso = new Set(huecosEnUso(!!data.usaDosManos));
    const partir = (conCoste: unknown) => {
      const todo = typeof conCoste === 'string' ? conCoste.trim() : '';
      const { texto } = separarCoste(todo);
      return { coste: todo.slice(0, todo.length - texto.length).trim(), texto: texto.trim() };
    };
    return HUECOS.filter((h) => enUso.has(h.hueco))
      .map((h) => {
        const base = partir(data[h.hueco]);
        const mejor = partir(data[`${h.hueco}Mejorada`]);
        return {
          etiqueta: h.nombre,
          nombre: `${data[`${h.hueco}Nombre`] ?? ''}`.trim(),
          coste: base.coste,
          texto: base.texto,
          mejorada: mejor.texto && mejor.texto !== base.texto ? mejor.texto : '',
          hace: ((data.efectos?.[h.hueco] ?? []) as unknown[])
            .map((e) => efectosEnPalabras([e as any]))
            .filter(Boolean),
        };
      })
      .filter((h) => h.nombre || h.texto);
  }

  /** Get all subclass ability keys that exist */
  habKeys(): string[] {
    const habs = (this.detailPost()?.data as any)?.habilidades;
    return habs ? Object.keys(habs) : [];
  }

  habLabel(key: string): string {
    const labels: Record<string, string> = {
      had: 'Habilidad de Daño',
      hap1: 'Habilidad Activa 1', hap2: 'Habilidad Activa 2',
      hap3: 'Habilidad Activa 3', hap4: 'Habilidad Activa 4',
      has1: 'Habilidad Secundaria 1', has2: 'Habilidad Secundaria 2'
    };
    return labels[key] ?? key;
  }

  capitalize(s: string | null): string {
    if (!s) return '';
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  /** Las listas de un dato (habilidades, pasivas…), solo con lo que es un objeto. */
  lista(key: string): any[] {
    const l = this.d(key);
    return Array.isArray(l) ? l.filter((x) => x && typeof x === 'object') : [];
  }

  /** Los atributos de un enemigo, en el orden de la ficha. */
  stats(): { nombre: string; valor: unknown }[] {
    const s = this.d('stats');
    return s && typeof s === 'object'
      ? Object.entries(s).map(([k, v]) => ({ nombre: this.capitalize(k), valor: v }))
      : [];
  }

  readonly tiposDeCondicion: Partial<Record<string, string>> = {
    restriction: 'Restricción', debilitation: 'Debilitación', potentiation: 'Potenciación', harmful: 'Dañino',
  };
  readonly duraciones: Partial<Record<string, string>> = {
    momentary: 'Momentánea', temporal: 'Temporal', persistent: 'Persistente',
  };
  readonly salvaguardas: Partial<Record<string, string>> = {
    fortaleza: 'Fortaleza', agilidad: 'Agilidad', voluntad: 'Voluntad',
  };

  /** Lo que hace una habilidad o una pasiva, «Para el motor», con las mismas frases que la app. */
  paraElMotor(): string {
    return efectosEnPalabras(this.d('efecto'));
  }

  /** Lo que hace sola una condición, en frases; vacío si la resuelve la mesa. */
  loQueHaceSola(): string[] {
    return condicionEnPalabras((this.detailPost()?.data ?? {}) as Record<string, unknown>);
  }

  /** Lo que lleva una colección, por tipos y en el orden de los tipos, como en la app. */
  coleccion(): { tipo: string; valor: CreationType; icon: string; piezas: { nombre: string; data: Record<string, any> }[] }[] {
    const data = (this.detailPost()?.data ?? {}) as Record<string, unknown>;
    return CREATION_TYPES.filter((t) => t.value !== 'coleccion' && Array.isArray(data[t.exportKey]))
      .map((t) => ({
        tipo: t.plural,
        valor: t.value,
        icon: t.icon,
        piezas: (data[t.exportKey] as unknown[])
          .filter((p): p is Record<string, any> => !!p && typeof p === 'object')
          .map((p) => ({ nombre: nombreDe(p) ?? 'Sin nombre', data: p })),
      }))
      .filter((g) => g.piezas.length);
  }

  // ─── Una pieza de una colección, vista entera (como _piezaTile en la app) ───

  /** La colección de la que viene la pieza que se está viendo, si es una pieza. */
  protected readonly coleccionDeLaPieza = signal<SocialPost | null>(null);

  /**
   * Abre una pieza de la colección con el mismo detalle que una publicación
   * suelta de su tipo: lo que lleva dentro ya tiene esa forma (subclases y
   * subrazas, con su clase o raza padre).
   */
  verPieza(tipo: CreationType, nombre: string, data: Record<string, any>) {
    const coleccion = this.detailPost();
    if (!coleccion) return;
    // Por si viene como la guarda la copia ({parentClassName, subclass}) y no como se publica.
    if (data['subclass'] && typeof data['subclass'] === 'object') {
      data = { clasePadre: data['parentClassName'] ?? '', ...data['subclass'] };
    } else if (data['subraza'] && typeof data['subraza'] === 'object') {
      data = { razaPadre: data['parentRaceName'] ?? '', ...data['subraza'] };
    }
    const imagen = [data['imagen'], data['image']].find((i) => typeof i === 'string' && i.startsWith('http'));
    const dePaso = [data['descripcion'], data['definicion'], data['shortDescription'], data['description']]
      .find((t) => typeof t === 'string' && t.trim());
    this.anadido.set(null);
    this.coleccionDeLaPieza.set(coleccion);
    this.detailPost.set({
      ...coleccion,
      creation_type: tipo,
      title: nombre,
      description: dePaso ?? '',
      image_url: imagen ?? null,
      tags: [],
      data,
    } as SocialPost);
  }

  volverALaColeccion() {
    const coleccion = this.coleccionDeLaPieza();
    this.coleccionDeLaPieza.set(null);
    this.anadido.set(null);
    if (coleccion) this.detailPost.set(coleccion);
  }
}
