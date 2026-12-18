import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { LORE, WORLD } from '../../data/world.data';
import { SeoService } from '../../services/seo.service';

/**
 * Un relato del lore en su propia página.
 *
 * En el mapamundi se leen en una ventana, que es cómoda pero no tiene
 * dirección: Google no pulsa botones, así que no sabía nada del lore. Aquí cada
 * relato tiene su página, con el texto entero.
 */
@Component({
  selector: 'app-lore-entry',
  imports: [RouterLink],
  templateUrl: './lore-entry.html',
  styleUrl: '../country/country.scss',
})
export class LoreEntry {
  private readonly seo = inject(SeoService);
  private readonly id = toSignal(inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('id'))));

  protected readonly entry = computed(() => {
    const e = LORE.find((x) => x.id === this.id()) ?? null;
    if (e) {
      this.seo.setPage({
        title: `${e.titulo} — Lore de Magna`,
        description: `${e.tipo} de ${e.lugar}: ${e.subtitulo} ${e.contenido}`,
        path: `/mundo/lore/${e.id}`,
      });
    }
    return e;
  });

  protected readonly parrafos = computed(() =>
    (this.entry()?.contenido ?? '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean),
  );

  /** El país del relato, si es uno del mapa. */
  protected readonly pais = computed(() => {
    const e = this.entry();
    return e ? (WORLD.paises.find((p) => p.lore.includes(e.id)) ?? null) : null;
  });

  /** Los demás relatos, para seguir leyendo. */
  protected readonly otros = computed(() => LORE.filter((x) => x.id !== this.id()));
}
