import { Injectable, signal } from '@angular/core';
import { SupabaseService } from './supabase.service';
import {
  SocialPost, SocialComment, SocialReport, AppUser, CreationType, CREATION_TYPE_INFO
} from '../models/social.model';
import { OrdenDeLaComunidad, columnaDeOrden, filtroDeBusqueda } from '../utils/community-search';
import { compressImage } from '../utils/image.utils';

@Injectable({
  providedIn: 'root'
})
export class SocialService {
  readonly currentUser = signal<AppUser | null>(null);
  readonly authLoading = signal(true);
  readonly isAdmin = signal(false);
  /** Si la cuenta es Premium: sin Premium se crea una de cada tipo, como en la app. */
  readonly isPremium = signal(false);

  constructor(private supabase: SupabaseService) {
    this.initAuth();
  }

  private initAuth(): void {
    // Register listener — it will receive the INITIAL_SESSION event
    this.supabase.client.auth.onAuthStateChange(async (_event, session) => {
      // Sync session to write client so authenticated mutations work without Navigator Lock.
      // Se espera a que termine: loadProfile lee el perfil con esa sesión.
      await this.supabase.setWriteSession(session);

      if (session?.user) {
        await this.loadProfile(session.user.id, session.user.email ?? '');
      } else {
        this.currentUser.set(null);
        this.isAdmin.set(false);
        this.isPremium.set(false);
      }
      this.authLoading.set(false);
    });

    // Trigger the INITIAL_SESSION event (fire-and-forget)
    this.supabase.client.auth.getSession().catch(err => {
      console.error('[SocialService] getSession error:', err);
    });

    // Fallback: if getSession hangs (navigator lock), restore session from localStorage
    setTimeout(() => {
      if (this.authLoading()) {
        this.restoreSessionFromStorage();
      }
    }, 2000);
  }

  private async restoreSessionFromStorage(): Promise<void> {
    try {
      const storageKey = 'sb-tuqwzvlsaeqlhgjrgvze-auth-token';
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        const user = parsed?.user;
        const access_token = parsed?.access_token;
        const refresh_token = parsed?.refresh_token;
        if (user?.id && user?.email) {
          // Sync tokens to write client first: loadProfile reads the profile with that session
          if (access_token && refresh_token) {
            await this.supabase.setWriteSession({ access_token, refresh_token } as any);
          }
          await this.loadProfile(user.id, user.email);
          this.authLoading.set(false);
          return;
        }
      }
    } catch (e) {
      console.warn('[SocialService] restoreSessionFromStorage error:', e);
    }
    this.authLoading.set(false);
  }

  /**
   * Lee el perfil propio con la sesión del usuario. El perfil completo se lee
   * con la función get_my_profile: de los demás usuarios la base de datos solo
   * deja leer id, nombre visible, avatar y rol. Si la función no existe aún,
   * se leen directamente el rol y el nombre visible.
   */
  private async loadProfile(userId: string, email: string) {
    let data: {
      role?: string; display_name?: string | null; username?: string | null; subscription_level?: string | null;
    } | null = null;

    const rpc = await this.supabase.authClient.rpc('get_my_profile');
    if (!rpc.error && Array.isArray(rpc.data) && rpc.data.length > 0) {
      data = rpc.data[0];
    } else {
      const direct = await this.supabase.authClient
        .from('user_profiles')
        .select('role, display_name, subscription_level')
        .eq('id', userId)
        .maybeSingle();
      if (direct.error) console.error('[SocialService] loadProfile error:', direct.error);
      data = direct.data;
    }

    const username = data?.username ?? email.split('@')[0];
    const display_name = data?.display_name || undefined;
    this.currentUser.set({ id: userId, email, username, display_name });
    this.isAdmin.set(data?.role === 'admin');
    this.isPremium.set(data?.subscription_level === 'premium');
  }

  async signInWithEmail(email: string, password: string): Promise<void> {
    const signInPromise = this.supabase.client.auth.signInWithPassword({ email, password });
    const timeout = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('TIMEOUT')), 10000)
    );
    const { error } = await Promise.race([signInPromise, timeout]);
    if (error) throw error;
  }

  async signUpWithEmail(email: string, password: string, username: string): Promise<void> {
    // El nombre elegido llega al servidor como nombre visible: el perfil lo
    // crea la base de datos al registrarse (y lo valida; si no es válido, usa
    // el nombre de usuario generado a partir del email).
    const { data, error } = await this.supabase.client.auth.signUp({
      email,
      password,
      options: { data: { display_name: username } }
    });
    if (error) throw error;
    if (data.user) {
      if (data.session) await this.supabase.setWriteSession(data.session);
      this.currentUser.set({ id: data.user.id, email, username, display_name: username });
    }
  }

  async signInWithGoogle(): Promise<void> {
    const { error } = await this.supabase.client.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: 'https://alvaro219.github.io/lacodiciadelsabioweb/comunidad' }
    });
    if (error) throw error;
  }

  async signOut(): Promise<void> {
    await this.supabase.client.auth.signOut();
    this.supabase.setWriteSession(null);
    this.currentUser.set(null);
  }

  /**
   * Las publicaciones, en el [orden] pedido y, a igualdad, de la más nueva a
   * la más vieja. Con tipos, solo las de esos tipos; con [query], las que lo
   * llevan en el título, el autor o una etiqueta; con [soloEstas], solo esas
   * (las que tienes descargadas), y si no hay ninguna no se pregunta.
   */
  async getPosts(
    page = 0, limit = 12, tipos?: CreationType[], query?: string,
    orden: OrdenDeLaComunidad = 'recientes', soloEstas?: Set<string>,
  ): Promise<SocialPost[]> {
    if (soloEstas && soloEstas.size === 0) return [];
    const userId = this.currentUser()?.id;
    const from = page * limit;
    const to = from + limit - 1;

    // Always use anonClient for reading posts — bypasses auth lock completely
    let q: any = this.supabase.anonClient
      .from('social_posts')
      .select('*, social_comments(id)');

    if (tipos?.length === 1) q = q.eq('creation_type', tipos[0]);
    else if (tipos?.length) q = q.in('creation_type', tipos);
    const busqueda = filtroDeBusqueda(query);
    if (busqueda) q = q.or(busqueda);
    if (soloEstas) q = q.in('id', [...soloEstas]);

    const columna = columnaDeOrden(orden);
    if (columna) q = q.order(columna, { ascending: false });
    q = q.order('created_at', { ascending: false }).range(from, to);

    const { data, error } = await q;
    if (error) throw error;

    const posts = (data ?? []).map((p: any) => ({
      ...p,
      comments_count: Array.isArray(p.social_comments) ? p.social_comments.length : (p.comments_count ?? 0),
      social_comments: undefined
    })) as SocialPost[];

    // Likes lookup — must use authClient (RLS requires authenticated user)
    if (userId && posts.length > 0) {
      try {
        const postIds = posts.map(p => p.id);
        const { data: likes } = await this.supabase.authClient
          .from('social_likes')
          .select('post_id')
          .eq('user_id', userId)
          .in('post_id', postIds);

        const likedIds = new Set((likes ?? []).map((l: { post_id: string }) => l.post_id));
        posts.forEach(p => { p.user_has_liked = likedIds.has(p.id); });
      } catch {
        // Non-critical: likes info couldn't load, posts still display
      }
    }

    return posts;
  }

  async toggleLike(postId: string): Promise<void> {
    const user = this.currentUser();
    if (!user) throw new Error('NOT_LOGGED_IN');

    const { data: existing } = await this.supabase.authClient
      .from('social_likes')
      .select('id')
      .eq('post_id', postId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (existing) {
      const { error } = await this.supabase.authClient
        .from('social_likes')
        .delete()
        .eq('id', existing.id);
      if (error) throw error;
    } else {
      const { error } = await this.supabase.authClient
        .from('social_likes')
        .insert({ post_id: postId, user_id: user.id });
      if (error) throw error;
    }

    await this.supabase.authClient.rpc('sync_post_likes', { p_post_id: postId }).then(() => {});
  }

  async getComments(postId: string): Promise<SocialComment[]> {
    const { data, error } = await this.supabase.anonClient
      .from('social_comments')
      .select('*')
      .eq('post_id', postId)
      .order('created_at', { ascending: true });

    if (error) throw error;
    return (data ?? []) as SocialComment[];
  }

  async addComment(postId: string, content: string): Promise<SocialComment> {
    const user = this.currentUser();
    if (!user) throw new Error('NOT_LOGGED_IN');

    const { data, error } = await this.supabase.authClient
      .from('social_comments')
      .insert({
        post_id: postId,
        user_id: user.id,
        username: user.display_name ?? user.username,
        content: content.trim()
      })
      .select()
      .single();

    if (error) throw error;
    await this.syncCommentsCount(postId);
    return data as SocialComment;
  }

  async deleteComment(commentId: string, postId?: string): Promise<void> {
    const { error } = await this.supabase.authClient
      .from('social_comments')
      .delete()
      .eq('id', commentId);
    if (error) throw error;
    if (postId) await this.syncCommentsCount(postId);
  }

  private async syncCommentsCount(postId: string): Promise<void> {
    const { count } = await this.supabase.anonClient
      .from('social_comments')
      .select('*', { count: 'exact', head: true })
      .eq('post_id', postId);
    await this.supabase.authClient
      .from('social_posts')
      .update({ comments_count: count ?? 0 })
      .eq('id', postId);
  }

  async createPost(post: {
    creation_type: CreationType;
    title: string;
    description: string;
    image_url?: string | null;
    data?: Record<string, unknown>;
    tags?: string[];
  }): Promise<SocialPost> {
    const user = this.currentUser();
    if (!user) throw new Error('NOT_LOGGED_IN');
    const { data, error } = await this.supabase.authClient
      .from('social_posts')
      .insert({
        creation_type: post.creation_type,
        title: post.title,
        description: post.description ?? null,
        image_url: post.image_url ?? null,
        data: post.data ?? null,
        tags: post.tags ?? [],
        user_id: user.id,
        username: user.display_name ?? user.username,
        likes_count: 0,
        comments_count: 0,
        downloads_count: 0,
        rating: 0,
        rating_count: 0,
        version: '1.0'
      })
      .select()
      .single();
    if (error) throw new Error(`${error.message} (code: ${error.code}, details: ${error.details})`);
    return data as SocialPost;
  }

  async downloadPost(post: SocialPost): Promise<void> {
    // Mismo formato que la app (SocialService.buildDownloadPayload): la campaña
    // va como un único objeto, la colección tal cual (ya lleva dentro la clave
    // de cada tipo) y el resto de creaciones en una lista.
    const tipo = post.creation_type;
    const payload = {
      type: tipo === 'campana' ? 'campaign' : CREATION_TYPE_INFO[tipo]?.exportKey ?? tipo,
      version: '1.0',
      data: tipo === 'campana'
        ? { ...post.data, name: post.title }
        : tipo === 'coleccion'
          ? (post.data ?? {})
          : [{ ...post.data, nombre: post.title }],
      metadata: {
        source: 'community',
        author: post.username,
        downloadDate: new Date().toISOString(),
        webId: post.id,
        description: post.description ?? ''
      }
    };

    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName = post.title.replace(/[^a-z0-9áéíóúüñ\s]/gi, '').trim().replace(/\s+/g, '_');
    a.href = url;
    a.download = `${safeName}_${post.creation_type}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    // El contador sube con la función de la base de datos, como en la app: un
    // update directo solo lo deja hacer en lo tuyo.
    void this.incrementDownloads(post.id).catch(() => {});
  }

  async updatePost(postId: string, patch: {
    title: string;
    description: string;
    image_url?: string | null;
    data?: Record<string, unknown>;
    tags?: string[];
  }): Promise<void> {
    const user = this.currentUser();
    if (!user) throw new Error('NOT_LOGGED_IN');
    const { data, error } = await this.supabase.authClient
      .from('social_posts')
      .update({
        title: patch.title,
        description: patch.description ?? null,
        image_url: patch.image_url ?? null,
        data: patch.data ?? null,
        tags: patch.tags ?? []
      })
      .eq('id', postId)
      .eq('user_id', user.id)
      .select('id');
    if (error) throw new Error(`${error.message} (code: ${error.code})`);
    if (!data?.length) throw new Error('No se ha podido guardar: la publicación ya no está o no es tuya.');
  }

  async deletePost(postId: string): Promise<void> {
    const user = this.currentUser();
    if (!user) throw new Error('NOT_LOGGED_IN');
    const { error } = await this.supabase.authClient
      .from('social_posts')
      .delete()
      .eq('id', postId)
      .eq('user_id', user.id);
    if (error) throw error;
  }

  /**
   * Lo que el usuario tiene creado en la app, de su copia en la nube
   * (creator_backups, la que la app sube sola). Es lo único que se puede
   * publicar: como en la app, se publica una creación ya hecha, no se hace
   * aquí. Por tipo de exportación: races, classes, subclasses… Null si no
   * tiene copia.
   */
  async getMyBackup(): Promise<{ contenido: Record<string, unknown[]>; actualizada: string | null } | null> {
    const user = this.currentUser();
    if (!user) throw new Error('NOT_LOGGED_IN');
    const { data, error } = await this.supabase.authClient
      .from('creator_backups')
      .select('data, updated_at')
      .eq('user_id', user.id)
      .maybeSingle();
    if (error) throw error;
    if (!data?.data) return null;
    const dentro = (data.data as { data?: unknown }).data;
    const contenido: Record<string, unknown[]> = {};
    if (dentro && typeof dentro === 'object') {
      for (const [clave, lista] of Object.entries(dentro as Record<string, unknown>)) {
        if (Array.isArray(lista)) contenido[clave] = lista;
      }
    }
    return { contenido, actualizada: (data as { updated_at?: string }).updated_at ?? null };
  }

  async getMyPosts(): Promise<SocialPost[]> {
    const user = this.currentUser();
    if (!user) return [];
    const { data, error } = await this.supabase.authClient
      .from('social_posts')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []) as SocialPost[];
  }

  async adminDeletePost(postId: string): Promise<void> {
    const { error } = await this.supabase.authClient
      .from('social_posts')
      .delete()
      .eq('id', postId);
    if (error) throw error;
  }

  async reportPost(postId: string, reason: string): Promise<void> {
    const user = this.currentUser();
    if (!user) throw new Error('NOT_LOGGED_IN');

    // Try insert first
    const { error: insertError } = await this.supabase.authClient
      .from('social_reports')
      .insert({ post_id: postId, user_id: user.id, reason });

    if (!insertError) return; // success

    // If duplicate key, update the reason instead
    if (insertError.code === '23505') {
      const { error: updateError } = await this.supabase.authClient
        .from('social_reports')
        .update({ reason })
        .eq('post_id', postId)
        .eq('user_id', user.id);
      if (updateError) throw updateError;
      return;
    }

    throw insertError;
  }

  async getReportedPosts(): Promise<Array<SocialPost & { report_reasons: string[] }>> {
    const { data, error } = await this.supabase.authClient
      .from('social_posts')
      .select('*, social_reports(reason, user_id, created_at)')
      .gt('reports_count', 0)
      .order('reports_count', { ascending: false });
    if (error) throw error;
    return (data ?? []).map((p: any) => ({
      ...p,
      report_reasons: (p.social_reports ?? []).map((r: SocialReport) => r.reason)
    }));
  }

  async incrementDownloads(postId: string): Promise<void> {
    const client = this.currentUser() ? this.supabase.authClient : this.supabase.anonClient;
    await client.rpc('increment_downloads', { p_post_id: postId }).then(() => {});
  }

  async uploadImage(original: File, bucket = 'social-images'): Promise<string> {
    // Se sube en WebP y a 1600 px como mucho; si el bucket la rechazara, se
    // reintenta con el archivo tal cual.
    const compressed = await compressImage(original, 1600);
    let path = '';
    let error: Error | null = null;
    for (const file of compressed === original ? [original] : [compressed, original]) {
      path = `creaciones/${Date.now()}_${Math.random().toString(36).slice(2)}.${file.name.split('.').pop()}`;
      ({ error } = await this.supabase.authClient.storage
        .from(bucket)
        .upload(path, file, { upsert: false }));
      if (!error) break;
    }
    if (error) throw error;
    const { data } = this.supabase.authClient.storage.from(bucket).getPublicUrl(path);
    return data.publicUrl;
  }
}
