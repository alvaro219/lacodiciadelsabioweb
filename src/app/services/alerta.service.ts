import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { Alerta } from '../models/alerta.model';

/**
 * Las alertas de la app. Solo las usa el panel de admin: la web no las
 * enseña, son para la campana del menú principal de la app.
 */
@Injectable({ providedIn: 'root' })
export class AlertaService {
  constructor(private supabase: SupabaseService) {}

  /** Todas, también las programadas y las caducadas: con sesión de admin. */
  async todas(): Promise<{ alertas: Alerta[]; error: string | null }> {
    const { data, error } = await this.supabase.authClient
      .from('app_alerts')
      .select('*')
      .order('published_at', { ascending: false });
    if (error) return { alertas: [], error: this.explicar(error) };
    return { alertas: (data ?? []) as Alerta[], error: null };
  }

  async crear(alerta: Omit<Alerta, 'id' | 'created_at'>): Promise<{ error: string | null }> {
    const { error } = await this.supabase.authClient.from('app_alerts').insert(alerta);
    return { error: error ? this.explicar(error) : null };
  }

  async cambiar(id: string, cambios: Partial<Alerta>): Promise<{ error: string | null }> {
    const { error } = await this.supabase.authClient.from('app_alerts').update(cambios).eq('id', id);
    return { error: error ? this.explicar(error) : null };
  }

  async borrar(id: string): Promise<{ error: string | null }> {
    const { error } = await this.supabase.authClient.from('app_alerts').delete().eq('id', id);
    return { error: error ? this.explicar(error) : null };
  }

  private explicar(error: { code?: string; message: string }): string {
    if (error.code === '42P01') return 'La tabla app_alerts no existe: ejecuta supabase/app_alerts.sql en Supabase.';
    if (error.code === '42501') return 'Sin permisos: la sesión no es de administrador.';
    if (error.code === '23514') return 'Algún campo no vale: el enlace tiene que empezar por https:// y la caducidad ir después de la salida.';
    return error.message;
  }
}
