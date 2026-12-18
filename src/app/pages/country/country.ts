import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { LORE, WORLD } from '../../data/world.data';
import { ICONO_DE_LUGAR, REGIONS } from '../../data/region.data';
import { SeoService } from '../../services/seo.service';

/**
 * Un país de Magna en su propia página: lo que se ve al pulsarlo en el mapa,
 * pero con dirección propia para que se pueda enlazar y Google lo lea.
 */
@Component({
  selector: 'app-country',
  imports: [RouterLink],
  templateUrl: './country.html',
  styleUrl: './country.scss',
})
export class Country {
  private readonly seo = inject(SeoService);
  private readonly id = toSignal(inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('id'))));
  protected readonly iconoDeLugar = ICONO_DE_LUGAR;

  protected readonly pais = computed(() => {
    const p = WORLD.paises.find((x) => x.id === this.id()) ?? null;
    if (p) {
      this.seo.setPage({
        title: `${p.nombre} — Países de Magna`,
        description: `${p.nombre}, en ${p.isla}: ${p.descripcion}`,
        path: `/mundo/paises/${p.id}`,
      });
    }
    return p;
  });

  protected readonly region = computed(() => {
    const id = this.id();
    return id ? (REGIONS[id] ?? null) : null;
  });

  protected readonly relatos = computed(() => {
    const p = this.pais();
    return p ? LORE.filter((e) => p.lore.includes(e.id)) : [];
  });

  /** Los demás países de su isla. */
  protected readonly vecinos = computed(() => {
    const p = this.pais();
    return p ? WORLD.paises.filter((x) => x.isla === p.isla && x.id !== p.id) : [];
  });
}
