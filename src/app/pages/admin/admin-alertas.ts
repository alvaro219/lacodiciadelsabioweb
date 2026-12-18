import { Component, computed, signal, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { AlertaService } from '../../services/alerta.service';
import { SupabaseService } from '../../services/supabase.service';
import { Alerta, TipoDeAlerta, TIPOS_DE_ALERTA } from '../../models/alerta.model';
import { NovedadService } from '../../services/novedad.service';
import { Novedad } from '../../models/novedad.model';
import { novedadDelEnlace, novedadUrl } from '../../utils/novedad-link';

/** En qué punto de su vida está una alerta, para la tabla. */
type Estado = 'programada' | 'visible' | 'caducada';

@Component({
  selector: 'app-admin-alertas',
  imports: [RouterLink, FormsModule, DatePipe],
  templateUrl: './admin-alertas.html',
  styleUrl: './admin-events.scss'
})
export class AdminAlertas implements OnInit {
  protected readonly tipos = TIPOS_DE_ALERTA;

  protected readonly alertas = signal<Alerta[]>([]);
  protected readonly loading = signal(true);
  protected readonly listError = signal('');
  protected readonly isAuthenticated = signal(false);
  protected readonly accessDenied = signal(false);
  protected readonly loginError = signal('');
  protected readonly loginEmail = signal('');
  protected readonly loginPassword = signal('');

  protected readonly showForm = signal(false);
  protected readonly editing = signal<Alerta | null>(null);
  protected readonly saving = signal(false);
  protected readonly formError = signal('');

  protected readonly formTitle = signal('');
  protected readonly formBody = signal('');
  protected readonly formKind = signal<TipoDeAlerta>('aviso');
  protected readonly formLink = signal('');
  /** Vacío es «ahora». */
  protected readonly formPublishedAt = signal('');
  /** Vacío es «no caduca». */
  protected readonly formExpiresAt = signal('');

  /** Las novedades, también las programadas, para enlazar una sin copiar su dirección. */
  protected readonly novedades = signal<Novedad[]>([]);
  /** La novedad a la que lleva el enlace, si lleva a una. */
  protected readonly novedadEnlazada = computed(() => novedadDelEnlace(this.formLink(), this.novedades()));
  /** Si la novedad enlazada sale después que la alerta: el enlace no abriría nada hasta entonces. */
  protected readonly novedadSaleDespues = computed(() => {
    const nov = this.novedadEnlazada();
    if (!nov?.published_at) return false;
    const salida = this.formPublishedAt() ? Date.parse(this.formPublishedAt()) : Date.now();
    return Date.parse(nov.published_at) > salida;
  });

  protected readonly showConfirm = signal(false);
  protected readonly confirmTitle = signal('');
  protected readonly confirmMessage = signal('');
  protected readonly confirmLoading = signal(false);
  private confirmAction: (() => Promise<void>) | null = null;

  constructor(
    private alertaService: AlertaService,
    private novedadService: NovedadService,
    private supabase: SupabaseService
  ) {}

  async ngOnInit() {
    const { data } = await this.supabase.client.auth.getSession();
    if (data.session) {
      if (await this.supabase.isAdmin(data.session)) {
        await this.supabase.setWriteSession(data.session);
        this.isAuthenticated.set(true);
        await this.cargar();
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
      password: this.loginPassword()
    });
    if (error) { this.loginError.set(error.message); return; }
    if (!(await this.supabase.isAdmin(data.session!))) {
      this.accessDenied.set(true);
      await this.supabase.client.auth.signOut();
      return;
    }
    if (data.session) await this.supabase.setWriteSession(data.session);
    this.isAuthenticated.set(true);
    await this.cargar();
  }

  async logout() {
    await this.supabase.client.auth.signOut();
    this.isAuthenticated.set(false);
    this.alertas.set([]);
  }


  private async cargar() {
    this.loading.set(true);
    this.cargarNovedades();
    const { alertas, error } = await this.alertaService.todas();
    this.alertas.set(alertas);
    this.listError.set(error ?? '');
    this.loading.set(false);
  }

  private async cargarNovedades() {
    await this.novedadService.loadForAdmin();
    this.novedades.set(this.novedadService.novedades());
  }

  /** Elegir una novedad rellena el enlace con su dirección; «ninguna» lo deja vacío. */
  protected enlazarNovedad(id: string) {
    const nov = this.novedades().find(n => n.id === id);
    this.formLink.set(nov ? novedadUrl(nov) : '');
  }

  protected estado(a: Alerta): Estado {
    const ahora = Date.now();
    if (a.published_at && Date.parse(a.published_at) > ahora) return 'programada';
    if (a.expires_at && Date.parse(a.expires_at) <= ahora) return 'caducada';
    return 'visible';
  }

  protected icono(kind: TipoDeAlerta): string {
    return this.tipos.find(t => t.valor === kind)?.icono ?? '🔔';
  }

  openCreateForm() {
    this.editing.set(null);
    this.formTitle.set('');
    this.formBody.set('');
    this.formKind.set('aviso');
    this.formLink.set('');
    this.formPublishedAt.set('');
    this.formExpiresAt.set('');
    this.formError.set('');
    this.showForm.set(true);
  }

  openEditForm(a: Alerta) {
    this.editing.set(a);
    this.formTitle.set(a.title);
    this.formBody.set(a.body);
    this.formKind.set(a.kind);
    this.formLink.set(a.link ?? '');
    this.formPublishedAt.set(aCampoLocal(a.published_at));
    this.formExpiresAt.set(aCampoLocal(a.expires_at));
    this.formError.set('');
    this.showForm.set(true);
  }

  closeForm() { this.showForm.set(false); }

  async guardar() {
    const title = this.formTitle().trim();
    const link = this.formLink().trim();
    if (!title) { this.formError.set('El título es obligatorio.'); return; }
    if (title.length > 120) { this.formError.set('El título no puede pasar de 120 caracteres.'); return; }
    if (this.formBody().length > 2000) { this.formError.set('El texto no puede pasar de 2000 caracteres.'); return; }
    if (link && !link.startsWith('https://')) {
      this.formError.set('El enlace tiene que empezar por https://');
      return;
    }

    const editando = this.editing();
    const salida = this.formPublishedAt()
      ? new Date(this.formPublishedAt()).toISOString()
      : (editando?.published_at ?? new Date().toISOString());
    const caduca = this.formExpiresAt() ? new Date(this.formExpiresAt()).toISOString() : null;
    if (caduca && Date.parse(caduca) <= Date.parse(salida)) {
      this.formError.set('La caducidad tiene que ir después de la salida.');
      return;
    }

    this.saving.set(true);
    this.formError.set('');
    const payload = {
      title,
      body: this.formBody().trim(),
      kind: this.formKind(),
      link: link || null,
      published_at: salida,
      expires_at: caduca,
    };
    const { error } = editando
      ? await this.alertaService.cambiar(editando.id!, payload)
      : await this.alertaService.crear(payload);
    this.saving.set(false);
    if (error) { this.formError.set(error); return; }
    this.closeForm();
    await this.cargar();
  }

  /** Que deje de verse ya, sin borrarla. */
  async caducarYa(a: Alerta) {
    const { error } = await this.alertaService.cambiar(a.id!, { expires_at: new Date().toISOString() });
    if (error) { this.listError.set(error); return; }
    await this.cargar();
  }

  borrar(a: Alerta) {
    this.confirmTitle.set('Eliminar alerta');
    this.confirmMessage.set(`¿Seguro que quieres eliminar "${a.title}"? Desaparece de la app de todos.`);
    this.showConfirm.set(true);
    this.confirmAction = async () => {
      const { error } = await this.alertaService.borrar(a.id!);
      if (error) this.listError.set(error);
      await this.cargar();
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

/** Una fecha ISO en el formato de un <input type="datetime-local">, en hora local. */
function aCampoLocal(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}T${dos(d.getHours())}:${dos(d.getMinutes())}`;
}
