import { Component, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SocialService } from '../../services/social.service';
import { CREATION_TYPES, SocialPost } from '../../models/social.model';
import { PublicarCreacion } from '../../components/publicar-creacion/publicar-creacion';

const TYPE_LABELS: Record<string, string> = Object.fromEntries(CREATION_TYPES.map((t) => [t.value, t.label]));

@Component({
  selector: 'app-my-creations',
  imports: [RouterLink, PublicarCreacion],
  templateUrl: './my-creations.html',
  styleUrl: './my-creations.scss'
})
export class MyCreations implements OnInit {
  protected posts = signal<SocialPost[]>([]);
  protected loading = signal(true);
  protected error = signal('');
  protected confirmId = signal<string | null>(null);
  protected deleting = signal(false);
  protected editingPost = signal<SocialPost | null>(null);

  readonly TYPE_LABELS = TYPE_LABELS;

  constructor(protected social: SocialService) {}

  async ngOnInit() {
    if (!this.social.currentUser()) {
      this.loading.set(false);
      return;
    }
    try {
      this.posts.set(await this.social.getMyPosts());
    } catch (e: any) {
      this.error.set(e?.message ?? 'Error cargando creaciones.');
    } finally {
      this.loading.set(false);
    }
  }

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
