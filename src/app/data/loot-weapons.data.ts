// Las armas que se consiguen en la app —tienda y botín—, ya dichas como las
// enseña ella (game/loot-weapons.json, se actualiza con `npm run sync-app`).

import appLootWeapons from './game/loot-weapons.json';
import { Rarity } from './accessories.data';
import { gameImage, slugify } from '../utils/game.utils';

/** Una pasiva o habilidad que concede el arma, con su coste si se usa. */
export interface LootWeaponGrant {
  name: string;
  cost: string;
  text: string;
}

export interface LootWeapon {
  id: string;
  name: string;
  /** Su clase de arma: Mandoble, Arco Corto... */
  type: string;
  damage: string;
  modifier: string;
  hands: string;
  rarity: Rarity;
  price: number;
  element: string | null;
  /** Nombres de sus propiedades de arma. */
  properties: string[];
  /** Lo que suma: «impactar +2», «+1d6 Fuego». */
  bonuses: string[];
  grants: LootWeaponGrant[];
  image: string | null;
}

interface AppLootWeapon {
  nombre: string;
  tipo: string;
  dado: string;
  modificador: string;
  dosManos: boolean;
  rareza: Rarity;
  precio: number;
  elemento?: string;
  propiedades: string[];
  etiquetas: string[];
  concede: { nombre: string; coste: string; dicho: string }[];
  imagen: string | null;
}

export const LOOT_WEAPONS: LootWeapon[] = (appLootWeapons as AppLootWeapon[]).map((w) => ({
  id: slugify(w.nombre),
  name: w.nombre,
  type: w.tipo,
  damage: w.dado,
  modifier: w.modificador,
  hands: w.dosManos ? 'A dos manos' : 'Una mano',
  rarity: w.rareza,
  price: w.precio,
  element: w.elemento ?? null,
  properties: w.propiedades,
  bonuses: w.etiquetas,
  grants: w.concede.map((c) => ({ name: c.nombre, cost: c.coste, text: c.dicho })),
  image: gameImage(w.imagen),
}));
