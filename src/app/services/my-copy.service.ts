import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { SocialService } from './social.service';
import { Copia, Json, cuantas } from '../utils/my-creations';
import { FormatoDeImagen, ImagenNoValida, extensionDe, mimeDe, prepararImagen } from '../utils/creator-image';
import {
  Anadido, Procedencia, Traido, anadirALaCopia, apuntarDescarga, descargaDe, traerVersionNueva,
} from '../utils/community-import';

export interface CopiaLeida {
  creaciones: Copia;
  version: number;
  actualizada: string | null;
}

/**
 * La copia de lo creado en la nube (creator_backups), la misma que sincroniza
 * la app.
 *
 * Cada fila lleva un número de versión que sube solo con cada cambio
 * (supabase/creator_backups_version.sql). La web solo guarda si la copia
 * sigue en la versión que leyó: si el móvil acaba de subir algo, se vuelve
 * a leer y se aplica el cambio sobre lo nuevo. Así nunca pisa lo del móvil,
 * y el móvil, al sincronizar, recibe lo hecho aquí.
 */
@Injectable({ providedIn: 'root' })
export class MyCopyService {
  private static readonly intentos = 3;

  constructor(private supabase: SupabaseService, private social: SocialService) {}

  private uid(): string {
    const user = this.social.currentUser();
    if (!user) throw new Error('Inicia sesión para ver tus creaciones.');
    return user.id;
  }

  /**
   * Prepara [archivo] como lo hace la app y lo sube a creator-images, en la
   * carpeta de quien lo sube. Devuelve su dirección pública.
   *
   * No se borra nada al quitar o cambiar una imagen, igual que en la app: lo
   * ya compartido sigue apuntando a la vieja.
   */
  async subirImagen(archivo: Blob, formato: FormatoDeImagen): Promise<string> {
    const uid = this.uid();
    const lista = await prepararImagen(archivo, formato);
    const ruta = `${uid}/${formato.carpeta}/${Date.now()}.${extensionDe(formato)}`;
    const storage = this.supabase.authClient.storage.from('creator-images');
    const { error } = await storage.upload(ruta, lista, { contentType: mimeDe(formato), upsert: false });
    if (error) throw new ImagenNoValida(`No se ha podido subir la imagen (${error.message}).`);
    return storage.getPublicUrl(ruta).data.publicUrl;
  }

  /**
   * Avisa con la versión nueva cada vez que alguien (el móvil, otra pestaña,
   * esta misma) cambia la copia. Necesita la tabla en Realtime
   * (supabase/creator_backups_realtime.sql en la app). Devuelve cómo dejar
   * de escuchar.
   */
  escuchar(alCambiar: (version: number | null) => void): () => void {
    const uid = this.uid();
    const cliente = this.supabase.authClient;
    const canal = cliente
      .channel(`copia_nube_${uid}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'creator_backups', filter: `user_id=eq.${uid}` },
        // Solo se mira la versión: la fila entera puede ser grande y se vuelve a leer.
        (cambio) => {
          const v = Number((cambio.new as Json | undefined)?.['version']);
          alCambiar(Number.isFinite(v) && v > 0 ? v : null);
        },
      )
      .subscribe();
    return () => void cliente.removeChannel(canal);
  }

  async leer(): Promise<CopiaLeida | null> {
    const { data, error } = await this.supabase.authClient
      .from('creator_backups')
      .select('data, version, updated_at')
      .eq('user_id', this.uid())
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    return {
      creaciones: leerCreaciones(data.data),
      version: Number(data.version),
      actualizada: data.updated_at ?? null,
    };
  }

  /**
   * Añade a tu copia lo que trae una publicación de la Comunidad, con las
   * reglas de la importación de la app, y apunta de cuál viene. Si no hay
   * nada nuevo no escribe: no sube la versión ni hace sincronizar al móvil
   * para nada. La copia que devuelve es la guardada, con el apunte.
   */
  async anadir(contenido: Copia, de: Procedencia): Promise<Anadido> {
    let resultado: Anadido | null = null;
    const nadaNuevo = new Error('nada nuevo');
    try {
      const guardada = await this.cambiar((copia) => {
        resultado = anadirALaCopia(copia, contenido);
        if (!resultado.nuevas) throw nadaNuevo;
        return apuntarDescarga(resultado.copia, de, resultado.piezas);
      });
      resultado = { ...(resultado as unknown as Anadido), copia: guardada.creaciones };
    } catch (e) {
      if (e !== nadaNuevo) throw e;
    }
    return resultado!;
  }

  /**
   * Trae lo que trae ahora una publicación que ya tenías: lo que ha cambiado
   * entra como «(copia)» al lado de lo tuyo, que no se toca. Siempre guarda,
   * aunque no haya cambiado nada, para apuntar que ya tienes esta versión.
   */
  async traerVersionNueva(contenido: Copia, de: Procedencia): Promise<Traido> {
    let resultado: Traido | null = null;
    const guardada = await this.cambiar((copia) => {
      resultado = traerVersionNueva(copia, contenido, descargaDe(copia, de.postId));
      return apuntarDescarga(resultado.copia, de, resultado.piezas);
    });
    return { ...(resultado as unknown as Traido), copia: guardada.creaciones };
  }

  /**
   * Aplica [cambio] sobre la copia de ahora y la guarda. Si otro escribe a
   * la vez, lo vuelve a aplicar sobre lo suyo. Devuelve la copia guardada.
   */
  async cambiar(cambio: (copia: Copia) => Copia): Promise<CopiaLeida> {
    const uid = this.uid();
    for (let intento = 1; intento <= MyCopyService.intentos; intento++) {
      const ahora = await this.leer();
      const nueva = cambio(ahora?.creaciones ?? {});
      const fila = { data: envolver(nueva), creaciones: cuantas(nueva) };

      if (!ahora) {
        const { data, error } = await this.supabase.authClient
          .from('creator_backups')
          .insert({ user_id: uid, ...fila })
          .select('version, updated_at')
          .single();
        // Otro la ha creado justo ahora: se vuelve a leer.
        if (error?.code === '23505') continue;
        if (error) throw error;
        return { creaciones: nueva, version: Number(data.version), actualizada: data.updated_at };
      }

      const { data, error } = await this.supabase.authClient
        .from('creator_backups')
        .update(fila)
        .eq('user_id', uid)
        .eq('version', ahora.version)
        .select('version, updated_at');
      if (error) throw error;
      if (data && data.length > 0) {
        return { creaciones: nueva, version: Number(data[0].version), actualizada: data[0].updated_at };
      }
      // Ha cambiado mientras tanto (el móvil sincronizando): otra vuelta.
    }
    throw new Error('Tu copia está cambiando ahora mismo (¿se está sincronizando el móvil?). Prueba en un momento.');
  }
}

/** Lo creado de la copia (`{type: 'all', data: {...}}`), por tipo. */
export function leerCreaciones(copia: unknown): Copia {
  const dentro = (copia as { data?: unknown } | null)?.data ?? copia;
  const out: Copia = {};
  if (dentro && typeof dentro === 'object') {
    for (const [tipo, lista] of Object.entries(dentro as Record<string, unknown>)) {
      if (Array.isArray(lista)) out[tipo] = lista as Json[];
    }
  }
  return out;
}

/** La copia como la escribe la app, para que la nube y un archivo se lean igual. */
function envolver(creaciones: Copia) {
  return { type: 'all', version: '2.0', data: creaciones };
}
