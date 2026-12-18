import { Component, HostListener, OnInit, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { NovedadService } from '../../services/novedad.service';
import { SupabaseService } from '../../services/supabase.service';
import { Novedad } from '../../models/novedad.model';
import { MarkdownPipe } from '../../pipes/markdown.pipe';
import { imagenesUsadas, pesoDeLaImagen } from '../../utils/novedad-images';

/** Cuándo sale: ya, en una fecha, o (al editar una ya publicada) cuando salió. */
type Cuando = 'ahora' | 'programar' | 'mantener';
type Formato = 'h2' | 'h3' | 'bold' | 'italic' | 'list' | 'link';

/** Lo que se está escribiendo de una novedad nueva, por si se cierra la pestaña. */
const BORRADOR = 'admin-novedad-borrador';

interface Borrador {
  title: string;
  synopsis: string;
  body: string;
  imageUrl: string;
  tags: string;
  pinned: boolean;
}

const VACIO: Borrador = { title: '', synopsis: '', body: '', imageUrl: '', tags: '', pinned: false };

@Component({
  selector: 'app-admin-novedades',
  imports: [RouterLink, FormsModule, DatePipe, MarkdownPipe],
  templateUrl: './admin-novedades.html',
  styleUrls: ['./admin-events.scss', './admin-novedades.scss'],
})
export class AdminNovedades implements OnInit {
  protected readonly novedades = signal<Novedad[]>([]);
  protected readonly loading = signal(true);
  protected readonly isAuthenticated = signal(false);
  protected readonly accessDenied = signal(false);
  protected readonly loginError = signal('');
  protected readonly loginEmail = signal('');
  protected readonly loginPassword = signal('');
  protected readonly listError = signal('');

  protected readonly showForm = signal(false);
  protected readonly editingNovedad = signal<Novedad | null>(null);
  protected readonly saving = signal(false);
  protected readonly formError = signal('');
  protected readonly uploadingImage = signal(false);
  protected readonly dragging = signal(false);
  protected readonly showImageUrl = signal(false);
  protected readonly preview = signal(false);
  protected readonly draftRestored = signal(false);

  protected readonly formTitle = signal('');
  protected readonly formSynopsis = signal('');
  protected readonly formBody = signal('');
  protected readonly formImageUrl = signal('');
  protected readonly formTags = signal('');
  protected readonly formPinned = signal(false);
  protected readonly formCuando = signal<Cuando>('ahora');
  /** La fecha si se programa, en hora local (input datetime-local). */
  protected readonly formPublishAt = signal('');

  /** Lo que había al abrir el formulario: para saber si hay cambios sin guardar. */
  private inicial = '';

  protected readonly isScheduled = (nov: Novedad) => NovedadService.isScheduled(nov);

  /** Las etiquetas ya usadas, de la más usada a la menos: un clic y se añaden. */
  protected readonly knownTags = computed(() => {
    const cuenta = new Map<string, number>();
    for (const n of this.novedades()) {
      for (const t of n.tags ?? []) cuenta.set(t, (cuenta.get(t) ?? 0) + 1);
    }
    return [...cuenta.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t).slice(0, 12);
  });
  protected readonly tagList = computed(() => splitTags(this.formTags()));

  /** El selector de imágenes ya usadas, para no subir otra vez la misma. */
  protected readonly showGallery = signal(false);
  /** Lo que pesa cada imagen: las que pesan igual son copias de la misma. */
  private readonly pesos = signal<ReadonlyMap<string, number>>(new Map());
  protected readonly usedImages = computed(() =>
    imagenesUsadas(this.novedades(), this.tagList(), this.pesos()),
  );

  protected readonly scheduledLabel = computed(() => {
    const d = new Date(this.formPublishAt());
    return isNaN(d.getTime())
      ? ''
      : d.toLocaleString('es-ES', {
          weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit',
        });
  });

  protected readonly saveLabel = computed(() => {
    if (this.saving()) return 'Guardando…';
    const editing = !!this.editingNovedad();
    if (this.formCuando() === 'programar') return editing ? 'Guardar y programar' : 'Programar';
    if (editing) return this.formCuando() === 'ahora' ? 'Guardar y publicar ya' : 'Guardar cambios';
    return 'Publicar';
  });

  protected readonly showConfirm = signal(false);
  protected readonly confirmTitle = signal('');
  protected readonly confirmMessage = signal('');
  protected readonly confirmLoading = signal(false);
  private confirmAction: (() => Promise<void>) | null = null;

  constructor(
    private novedadService: NovedadService,
    private supabase: SupabaseService,
  ) {}

  async ngOnInit() {
    const { data } = await this.supabase.client.auth.getSession();
    if (data.session) {
      const isAdmin = await this.supabase.isAdmin(data.session);
      if (isAdmin) {
        this.isAuthenticated.set(true);
        await this.loadNovedades();
      } else {
        this.accessDenied.set(true);
        await this.supabase.client.auth.signOut();
      }
    }
    this.loading.set(false);
  }

  async login() {
    this.loginError.set('');
    this.accessDenied.set(false);
    const { data, error } = await this.supabase.client.auth.signInWithPassword({
      email: this.loginEmail(),
      password: this.loginPassword(),
    });
    if (error) {
      this.loginError.set(error.message);
      return;
    }
    const isAdmin = await this.supabase.isAdmin(data.session!);
    if (!isAdmin) {
      this.accessDenied.set(true);
      await this.supabase.client.auth.signOut();
      return;
    }
    this.isAuthenticated.set(true);
    await this.loadNovedades();
  }

  async logout() {
    await this.supabase.client.auth.signOut();
    this.isAuthenticated.set(false);
    this.novedades.set([]);
  }

  private async loadNovedades() {
    this.loading.set(true);
    await this.novedadService.loadForAdmin();
    this.novedades.set(this.novedadService.novedades());
    this.loading.set(false);
  }

  // ── Abrir y cerrar ────────────────────────────────────────

  openCreateForm() {
    this.editingNovedad.set(null);
    const borrador = leerBorrador();
    this.rellenar(borrador ?? VACIO);
    this.draftRestored.set(!!borrador);
    this.formCuando.set('ahora');
    this.formPublishAt.set(toLocalInput(manana()));
    this.abrir();
  }

  openEditForm(nov: Novedad) {
    this.editingNovedad.set(nov);
    this.rellenar({
      title: nov.title,
      synopsis: nov.synopsis ?? '',
      body: nov.body,
      imageUrl: nov.image_url ?? '',
      tags: nov.tags?.join(', ') ?? '',
      pinned: nov.pinned ?? false,
    });
    this.draftRestored.set(false);
    const programada = this.isScheduled(nov);
    this.formCuando.set(programada ? 'programar' : 'mantener');
    this.formPublishAt.set(toLocalInput(programada ? new Date(nov.published_at!) : manana()));
    this.abrir();
  }

  private rellenar(b: Borrador) {
    this.formTitle.set(b.title);
    this.formSynopsis.set(b.synopsis);
    this.formBody.set(b.body);
    this.formImageUrl.set(b.imageUrl);
    this.formTags.set(b.tags);
    this.formPinned.set(b.pinned);
  }

  private abrir() {
    this.formError.set('');
    this.preview.set(false);
    this.showImageUrl.set(false);
    this.showGallery.set(false);
    this.inicial = JSON.stringify(this.estado());
    this.showForm.set(true);
    setTimeout(() => document.getElementById('form-title')?.focus(), 0);
  }

  private estado(): Borrador {
    return {
      title: this.formTitle(),
      synopsis: this.formSynopsis(),
      body: this.formBody(),
      imageUrl: this.formImageUrl(),
      tags: this.formTags(),
      pinned: this.formPinned(),
    };
  }

  private get hayCambios(): boolean {
    return JSON.stringify(this.estado()) !== this.inicial;
  }

  /**
   * Cierra sin perder lo escrito por un clic fuera: una novedad nueva se
   * queda en borrador y sale tal cual la próxima vez; al editar, si hay
   * cambios, lo pregunta.
   */
  closeForm() {
    if (!this.editingNovedad()) {
      this.guardarBorrador();
    } else if (this.hayCambios && !confirm('Tienes cambios sin guardar. ¿Cerrar sin guardarlos?')) {
      return;
    }
    this.showForm.set(false);
  }

  discardDraft() {
    localStorage.removeItem(BORRADOR);
    this.rellenar(VACIO);
    this.draftRestored.set(false);
    this.inicial = JSON.stringify(this.estado());
  }

  /** Cada cambio de una novedad nueva se guarda en el navegador. */
  protected onChange() {
    if (!this.editingNovedad()) this.guardarBorrador();
  }

  private guardarBorrador() {
    const b = this.estado();
    if (b.title || b.body || b.synopsis || b.imageUrl) localStorage.setItem(BORRADOR, JSON.stringify(b));
    else localStorage.removeItem(BORRADOR);
  }

  @HostListener('document:keydown', ['$event'])
  protected onKey(e: KeyboardEvent) {
    if (!this.showForm()) return;
    if (e.key === 'Escape' && !this.showConfirm()) {
      this.closeForm();
    } else if ((e.ctrlKey || e.metaKey) && (e.key === 'Enter' || e.key === 's')) {
      e.preventDefault();
      this.saveNovedad();
    }
  }

  // ── El texto ──────────────────────────────────────────────

  insertFormat(type: Formato) {
    const textarea = document.getElementById('form-body') as HTMLTextAreaElement | null;
    if (!textarea) return;
    const body = this.formBody();
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = body.substring(start, end);
    // Títulos y listas van a principio de línea.
    const salto = start === 0 || body[start - 1] === '\n' ? '' : '\n';

    let wrapped = '';
    let cursor: [number, number] | null = null;
    switch (type) {
      case 'h2':
        wrapped = `${salto}## ${selected || 'Título'}`;
        break;
      case 'h3':
        wrapped = `${salto}### ${selected || 'Subtítulo'}`;
        break;
      case 'bold':
        wrapped = `**${selected || 'negrita'}**`;
        break;
      case 'italic':
        wrapped = `*${selected || 'cursiva'}*`;
        break;
      case 'list':
        wrapped = salto + (selected || 'Punto').split('\n').map((l) => `- ${l.replace(/^- /, '')}`).join('\n');
        break;
      case 'link': {
        const texto = selected || 'texto del enlace';
        wrapped = `[${texto}](https://)`;
        // Deja seleccionado el «https://» para pegar la dirección encima.
        const desde = start + texto.length + 3;
        cursor = [desde, desde + 'https://'.length];
        break;
      }
    }

    this.formBody.set(body.substring(0, start) + wrapped + body.substring(end));
    this.onChange();
    setTimeout(() => {
      textarea.focus();
      const [a, b] = cursor ?? [start + wrapped.length, start + wrapped.length];
      textarea.setSelectionRange(a, b);
    }, 0);
  }

  /** Ctrl+B, Ctrl+I y Ctrl+K dentro del texto, como en cualquier editor. */
  protected onBodyKey(e: KeyboardEvent) {
    if (!(e.ctrlKey || e.metaKey)) return;
    const k = e.key.toLowerCase();
    if (k === 'b' || k === 'i' || k === 'k') {
      e.preventDefault();
      this.insertFormat(k === 'b' ? 'bold' : k === 'i' ? 'italic' : 'link');
    }
  }

  // ── La imagen ─────────────────────────────────────────────

  async onImageFileChange(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (file) await this.subirImagen(file);
  }

  onDragOver(e: DragEvent) {
    e.preventDefault();
    this.dragging.set(true);
  }

  async onDrop(e: DragEvent) {
    e.preventDefault();
    this.dragging.set(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) await this.subirImagen(file);
  }

  /** Pegar una imagen (Ctrl+V) en cualquier parte del formulario la sube. */
  async onPaste(e: ClipboardEvent) {
    const item = [...(e.clipboardData?.items ?? [])].find((i) => i.type.startsWith('image/'));
    const file = item?.getAsFile();
    if (!file) return;
    e.preventDefault();
    await this.subirImagen(file);
  }

  private async subirImagen(file: File) {
    if (!file.type.startsWith('image/')) {
      this.formError.set('Eso no es una imagen.');
      return;
    }
    this.formError.set('');
    this.uploadingImage.set(true);
    const { url, error } = await this.novedadService.uploadImage(file);
    this.uploadingImage.set(false);
    if (error) {
      this.formError.set('Error subiendo la imagen: ' + error);
      return;
    }
    this.formImageUrl.set(url!);
    this.onChange();
  }

  removeImage() {
    this.formImageUrl.set('');
    this.onChange();
  }

  /**
   * Abre o cierra las imágenes ya usadas. La primera vez mira lo que pesa
   * cada una (sin descargarlas) para juntar las copias repetidas.
   */
  toggleGallery() {
    this.showGallery.update((v) => !v);
    if (this.showGallery() && this.pesos().size === 0) this.medirImagenes();
  }

  chooseImage(url: string) {
    this.formImageUrl.set(url);
    this.showGallery.set(false);
    this.formError.set('');
    this.onChange();
  }

  private async medirImagenes() {
    const urls = [...new Set(this.novedades().map((n) => n.image_url?.trim()).filter((u): u is string => !!u))];
    const medidas = await Promise.all(urls.map(async (u) => [u, await pesoDeLaImagen(u)] as const));
    this.pesos.set(new Map(medidas.filter((m): m is readonly [string, number] => m[1] !== null)));
  }

  // ── Etiquetas ─────────────────────────────────────────────

  toggleTag(tag: string) {
    const tags = this.tagList();
    const next = tags.includes(tag) ? tags.filter((t) => t !== tag) : [...tags, tag];
    this.formTags.set(next.join(', '));
    this.onChange();
  }

  // ── Guardar ───────────────────────────────────────────────

  async saveNovedad() {
    if (this.saving() || this.uploadingImage()) return;
    if (!this.isAuthenticated()) {
      this.formError.set('Tu sesión ha expirado. Vuelve a iniciar sesión.');
      return;
    }
    if (!this.formTitle().trim() || !this.formBody().trim()) {
      this.formError.set('Falta el título o el texto.');
      return;
    }

    const editing = this.editingNovedad();
    let publishedAt: string | undefined;
    switch (this.formCuando()) {
      case 'ahora':
        publishedAt = new Date().toISOString();
        break;
      case 'programar': {
        const d = new Date(this.formPublishAt());
        if (isNaN(d.getTime())) {
          this.formError.set('La fecha de publicación no es válida.');
          return;
        }
        if (d.getTime() <= Date.now()) {
          this.formError.set('Esa fecha ya ha pasado. Elige una futura o publícala ahora.');
          return;
        }
        publishedAt = d.toISOString();
        break;
      }
      case 'mantener':
        publishedAt = editing?.published_at;
        break;
    }

    this.saving.set(true);
    this.formError.set('');
    try {
      const payload: Omit<Novedad, 'id' | 'created_at'> = {
        title: this.formTitle().trim(),
        synopsis: this.formSynopsis().trim() || null,
        body: this.formBody().trim(),
        image_url: this.formImageUrl().trim() || null,
        tags: this.tagList(),
        pinned: this.formPinned(),
        published_at: publishedAt,
      };
      const result = editing
        ? await this.novedadService.update(editing.id!, payload)
        : await this.novedadService.create(payload);
      if (result.error) {
        this.formError.set(result.error);
        return;
      }
      if (!editing) localStorage.removeItem(BORRADOR);
      this.novedades.set(this.novedadService.novedades());
      this.showForm.set(false);
    } catch (e: any) {
      console.error('[AdminNovedades] saveNovedad error:', e);
      this.formError.set(e?.message ?? 'Error inesperado al guardar.');
    } finally {
      this.saving.set(false);
    }
  }

  // ── La lista ──────────────────────────────────────────────

  async togglePin(nov: Novedad) {
    this.listError.set('');
    const { error } = await this.novedadService.update(nov.id!, { pinned: !nov.pinned });
    if (error) this.listError.set(error);
    else this.novedades.set(this.novedadService.novedades());
  }

  /** La dirección pública de una novedad, la misma que usa la página de novedades. */
  protected slug(nov: Novedad): string {
    const base = nov.title
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    return `${base}-${nov.id!.slice(0, 8)}`;
  }

  deleteNovedad(nov: Novedad) {
    this.confirmTitle.set('Eliminar novedad');
    this.confirmMessage.set(`¿Seguro que quieres eliminar "${nov.title}"? Esta acción no se puede deshacer.`);
    this.showConfirm.set(true);
    this.confirmAction = async () => {
      const { error } = await this.novedadService.delete(nov.id!);
      if (error) this.listError.set(error);
      this.novedades.set(this.novedadService.novedades());
    };
  }

  async executeConfirm() {
    if (!this.confirmAction) return;
    this.confirmLoading.set(true);
    await this.confirmAction();
    this.confirmLoading.set(false);
    this.showConfirm.set(false);
    this.confirmAction = null;
  }

  closeConfirm() {
    this.showConfirm.set(false);
    this.confirmAction = null;
  }
}

function splitTags(text: string): string[] {
  return [...new Set(text.split(',').map((t) => t.trim()).filter(Boolean))];
}

function leerBorrador(): Borrador | null {
  try {
    const b = JSON.parse(localStorage.getItem(BORRADOR) ?? 'null');
    return b && typeof b === 'object' ? { ...VACIO, ...b } : null;
  } catch {
    return null;
  }
}

/** Mañana a las 10:00: el punto de partida al programar. */
function manana(): Date {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(10, 0, 0, 0);
  return d;
}

/** Una fecha en el formato de un input datetime-local, en la hora del navegador. */
function toLocalInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
    + `T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
