import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { createClient, SupabaseClient, Session } from '@supabase/supabase-js';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class SupabaseService {
  private supabase: SupabaseClient;
  private publicClient: SupabaseClient;
  private writeClient: SupabaseClient;

  constructor() {
    // Al generar las páginas al compilar no hay sesión ni navegador: sin esto,
    // el refresco de la sesión deja un temporizador vivo y la página no acaba.
    const enElNavegador = isPlatformBrowser(inject(PLATFORM_ID));
    this.supabase = createClient(environment.supabaseUrl, environment.supabaseKey, {
      auth: {
        persistSession: enElNavegador,
        autoRefreshToken: enElNavegador,
        detectSessionInUrl: enElNavegador,
        flowType: 'implicit'
      }
    });

    // Read-only client — no Navigator Lock, no session storage
    this.publicClient = createClient(environment.supabaseUrl, environment.supabaseKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    });

    // Write client — no Navigator Lock, but can receive a session for authenticated writes
    this.writeClient = createClient(environment.supabaseUrl, environment.supabaseKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    });
  }

  get client(): SupabaseClient {
    return this.supabase;
  }

  /** Client for public (anon) reads — never blocks on auth lock */
  get anonClient(): SupabaseClient {
    return this.publicClient;
  }

  /** Set session on the write client so authenticated mutations work without the Navigator Lock */
  async setWriteSession(session: Session | null): Promise<void> {
    if (session) {
      await this.writeClient.auth.setSession({
        access_token: session.access_token,
        refresh_token: session.refresh_token
      });
    } else {
      await this.writeClient.auth.signOut();
    }
  }

  /** Client for authenticated writes — no Navigator Lock */
  get authClient(): SupabaseClient {
    return this.writeClient;
  }

  /**
   * Si la sesión es de un admin. Es la comprobación de todas las páginas del
   * panel de administración.
   *
   * Pasa antes la sesión al cliente de escritura, para que guardar funcione
   * también al volver a una página ya con la sesión iniciada. El rol se lee
   * con la sesión (get_my_profile): sin ella, la base de datos no deja leer el
   * rol de nadie desde profiles_privacy_after_update.sql, y por eso Novedades
   * y Alertas creían que el admin no lo era y le cerraban la sesión.
   */
  async isAdmin(session: Session): Promise<boolean> {
    await this.setWriteSession(session);
    const rpc = await this.writeClient.rpc('get_my_profile');
    if (!rpc.error && Array.isArray(rpc.data) && rpc.data.length > 0) {
      return rpc.data[0].role === 'admin';
    }
    const { data } = await this.supabase
      .from('user_profiles')
      .select('role')
      .eq('id', session.user.id)
      .maybeSingle();
    return data?.role === 'admin';
  }
}
