// Los tipos de creación de la Comunidad, los mismos y en el mismo orden que
// CreationType de la app (lib/models/social_models.dart). Web y app publican
// en la misma tabla: un tipo que solo conozca una de las dos se vería mal en
// la otra.
export type CreationType =
  | 'clase'
  | 'subclase'
  | 'raza'
  | 'subraza'
  | 'accesorio'
  | 'arma'
  | 'enemigo'
  | 'campana'
  | 'habilidad'
  | 'pasiva'
  | 'condicion'
  | 'coleccion';

export interface CreationTypeInfo {
  value: CreationType;
  label: string;
  plural: string;
  icon: string;
  /** La clave con la que viaja en las copias y descargas de la app. */
  exportKey: string;
  /** Lo que se le enseña al elegir qué publicar, como en la app. */
  desc: string;
}

export const CREATION_TYPES: CreationTypeInfo[] = [
  { value: 'clase', label: 'Clase', plural: 'Clases', icon: '🎯', exportKey: 'classes',
    desc: 'Publica una clase personalizada' },
  { value: 'subclase', label: 'Subclase', plural: 'Subclases', icon: '⚡', exportKey: 'subclasses',
    desc: 'Publica una subclase personalizada' },
  { value: 'raza', label: 'Raza', plural: 'Razas', icon: '🌍', exportKey: 'races',
    desc: 'Publica una raza personalizada' },
  { value: 'subraza', label: 'Subraza', plural: 'Subrazas', icon: '🧬', exportKey: 'subrazas',
    desc: 'Publica una subraza personalizada' },
  { value: 'accesorio', label: 'Accesorio', plural: 'Accesorios', icon: '💍', exportKey: 'accessories',
    desc: 'Publica un accesorio personalizado' },
  { value: 'arma', label: 'Arma', plural: 'Armas', icon: '⚔️', exportKey: 'weapons',
    desc: 'Publica un arma personalizada' },
  { value: 'enemigo', label: 'Enemigo', plural: 'Enemigos', icon: '💀', exportKey: 'enemies',
    desc: 'Publica un enemigo con sus habilidades y pasivas' },
  { value: 'campana', label: 'Campaña', plural: 'Campañas', icon: '📜', exportKey: 'campaigns',
    desc: 'Publica una campaña completa' },
  { value: 'habilidad', label: 'Habilidad', plural: 'Habilidades', icon: '💥', exportKey: 'abilities',
    desc: 'Una habilidad tuya, con lo que hace y lo que cuesta' },
  { value: 'pasiva', label: 'Pasiva', plural: 'Pasivas', icon: '🛡️', exportKey: 'passives',
    desc: 'Una pasiva tuya: está puesta y actúa sola' },
  { value: 'condicion', label: 'Condición', plural: 'Condiciones', icon: '🌀', exportKey: 'conditions',
    desc: 'Un estado con lo que hace: tus clases, armas y razas pueden provocarlo' },
  { value: 'coleccion', label: 'Colección', plural: 'Colecciones', icon: '📦', exportKey: 'all',
    desc: 'Varias creaciones juntas: una clase con sus subclases, un bestiario...' },
];

export const CREATION_TYPE_INFO = Object.fromEntries(CREATION_TYPES.map((t) => [t.value, t])) as Record<
  CreationType,
  CreationTypeInfo
>;

/** Las familias del filtro de la Comunidad, las mismas que en la app. */
export interface CreationFamily {
  label: string;
  icon: string;
  /** «Todo» o «Todas»: el chip que junta los tipos de la familia. */
  todo: string;
  types: CreationType[];
}

export const CREATION_FAMILIES: CreationFamily[] = [
  { label: 'Personajes', icon: '🎯', todo: 'Todo', types: ['clase', 'subclase', 'raza', 'subraza'] },
  { label: 'Equipo', icon: '⚔️', todo: 'Todo', types: ['arma', 'accesorio'] },
  { label: 'Combate', icon: '💀', todo: 'Todo', types: ['enemigo', 'habilidad', 'pasiva', 'condicion'] },
  { label: 'Campañas', icon: '📜', todo: 'Todas', types: ['campana'] },
  { label: 'Colecciones', icon: '📦', todo: 'Todas', types: ['coleccion'] },
];

/** El nombre de una creación: casi todas usan «nombre»; condiciones y campañas, «name». */
export function nombreDe(datos: unknown): string | null {
  if (!datos || typeof datos !== 'object') return null;
  const d = datos as Record<string, unknown>;
  const n = d['nombre'] ?? d['name'];
  return typeof n === 'string' ? n : null;
}

export interface SocialPost {
  id: string;
  user_id: string;
  username: string;
  creation_type: CreationType;
  title: string;
  description: string;
  image_url?: string;
  data?: Record<string, unknown>;
  likes_count: number;
  comments_count: number;
  created_at: string;
  /** Cuándo cambió lo que trae (contenido o título). Sin supabase/social_posts_updated_at.sql no viene. */
  updated_at?: string | null;
  user_has_liked?: boolean;
  downloads_count: number;
  rating: number;
  rating_count: number;
  tags?: string[];
  version?: string;
  is_premium_only?: boolean;
  reports_count?: number;
  user_has_reported?: boolean;
}

export interface SocialComment {
  id: string;
  post_id: string;
  user_id: string;
  username: string;
  content: string;
  created_at: string;
}

export interface SocialLike {
  id: string;
  post_id: string;
  user_id: string;
  created_at: string;
}

export interface SocialReport {
  id: string;
  post_id: string;
  user_id: string;
  reason: string;
  created_at: string;
}

export interface AppUser {
  id: string;
  email: string;
  username: string;
  display_name?: string;
}
