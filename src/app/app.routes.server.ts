// Qué rutas se generan como página HTML al compilar.
//
// GitHub Pages solo sirve archivos: una ruta sin su página devolvía la de
// error 404 (con un truco que lleva a la app), y Google no indexa lo que llega
// como 404. Por eso no sabía nada del mundo, las razas ni las clases: solo
// veía la portada. Las páginas públicas se generan aquí; lo que necesita
// sesión (mis creaciones, administración) sigue yendo por el truco.
import { inject } from '@angular/core';
import { RenderMode, ServerRoute } from '@angular/ssr';
import { GameDataService } from './services/game-data.service';
import { LORE, WORLD } from './data/world.data';
import { NovedadService } from './services/novedad.service';
import { novedadSlug } from './utils/novedad-link';

export const serverRoutes: ServerRoute[] = [
  {
    path: 'clases/:id',
    renderMode: RenderMode.Prerender,
    getPrerenderParams: async () => inject(GameDataService).getClasses().map((c) => ({ id: c.id })),
  },
  {
    path: 'razas/:id',
    renderMode: RenderMode.Prerender,
    getPrerenderParams: async () => inject(GameDataService).getRaces().map((r) => ({ id: r.id })),
  },
  {
    path: 'mundo/lore/:id',
    renderMode: RenderMode.Prerender,
    getPrerenderParams: async () => LORE.map((e) => ({ id: e.id })),
  },
  {
    path: 'mundo/paises/:id',
    renderMode: RenderMode.Prerender,
    getPrerenderParams: async () => WORLD.paises.map((p) => ({ id: p.id })),
  },
  {
    path: 'manuales/:id',
    renderMode: RenderMode.Prerender,
    getPrerenderParams: async () => inject(GameDataService).getGuides().map((g) => ({ id: g.id })),
  },
  {
    // Las publicadas al compilar. Las que salgan después se ven igual, por el
    // truco del 404, y entran en la siguiente compilación.
    path: 'novedades/:slug',
    renderMode: RenderMode.Prerender,
    getPrerenderParams: async () => {
      const servicio = inject(NovedadService);
      try {
        await servicio.loadNovedades();
      } catch {
        return [];
      }
      return servicio.novedades().map((n) => ({ slug: novedadSlug(n.title, n.id!) }));
    },
  },
  // Con sesión: no hay nada que enseñar a Google.
  { path: 'mis-creaciones', renderMode: RenderMode.Client },
  { path: 'admin', renderMode: RenderMode.Client },
  { path: 'admin/**', renderMode: RenderMode.Client },
  { path: 'guias', renderMode: RenderMode.Client },
  { path: 'guias/**', renderMode: RenderMode.Client },
  { path: '**', renderMode: RenderMode.Prerender },
];
