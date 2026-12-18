import { Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GameDataService } from '../../services/game-data.service';
import { SeoService } from '../../services/seo.service';
import { Weapon, WeaponAbility } from '../../models/weapon.model';
import { WEAPON_PROPERTIES } from '../../data/properties.data';
import { LOOT_WEAPONS } from '../../data/loot-weapons.data';
import { RARITIES, Rarity } from '../../data/accessories.data';

@Component({
  selector: 'app-weapons',
  imports: [RouterLink],
  templateUrl: './weapons.html',
  styleUrl: './weapons.scss',
})
export class Weapons {
  protected readonly weaponAbilities: WeaponAbility[];
  protected readonly primaryWeapons: Weapon[];
  protected readonly secondaryWeapons: Weapon[];
  /** Color de cada propiedad de arma por su nombre visible. */
  protected readonly propertyColor: Record<string, string> = Object.fromEntries(
    Object.values(WEAPON_PROPERTIES).map((p) => [p.nombre, p.color]),
  );

  /** Las que se consiguen (tienda y botín), de la más rara a la más común. */
  protected readonly rarities = [...RARITIES].reverse();
  protected readonly rarityOf = Object.fromEntries(RARITIES.map((r) => [r.id, r])) as Record<
    Rarity,
    (typeof RARITIES)[number]
  >;
  protected readonly rarity = signal<Rarity | 'todas'>('todas');
  protected readonly lootWeapons = computed(() => {
    const orden = this.rarities.map((r) => r.id);
    const elegida = this.rarity();
    return LOOT_WEAPONS.filter((w) => elegida === 'todas' || w.rarity === elegida).sort(
      (a, b) => orden.indexOf(a.rarity) - orden.indexOf(b.rarity),
    );
  });
  protected readonly lootCount = LOOT_WEAPONS.length;

  constructor(gameData: GameDataService, seo: SeoService) {
    const weapons = gameData.getWeapons();
    this.weaponAbilities = gameData.getWeaponAbilities();
    this.primaryWeapons = weapons.filter((w) => w.slot === 'Principal');
    this.secondaryWeapons = weapons.filter((w) => w.slot === 'Secundaria');
    seo.setPage({
      title: 'Armas',
      description: 'Todas las armas de La Codicia del Sabio: dado de daño, atributo, propiedades, las subclases que las usan y las que se consiguen.',
      path: '/armas',
    });
  }
}
