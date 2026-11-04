/** Cómo se pinta una alerta en la app: el icono y el color. */
export type TipoDeAlerta = 'aviso' | 'novedad' | 'evento' | 'mantenimiento';

export const TIPOS_DE_ALERTA: { valor: TipoDeAlerta; etiqueta: string; icono: string }[] = [
  { valor: 'aviso', etiqueta: 'Aviso', icono: '🔔' },
  { valor: 'novedad', etiqueta: 'Novedad', icono: '✨' },
  { valor: 'evento', etiqueta: 'Evento', icono: '📅' },
  { valor: 'mantenimiento', etiqueta: 'Mantenimiento', icono: '🛠️' },
];

/**
 * Una alerta de la campana del menú principal de la app (tabla app_alerts).
 * La app solo ve las que ya han salido y no han caducado; el admin, todas.
 */
export interface Alerta {
  id?: string;
  title: string;
  body: string;
  kind: TipoDeAlerta;
  link?: string | null;
  published_at?: string;
  expires_at?: string | null;
  created_at?: string;
}
