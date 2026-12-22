import { Injectable, inject } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { Title, Meta } from '@angular/platform-browser';
import { GAME_STATS } from '../data/stats.data';
import { recortarDescripcion } from '../utils/recortar-descripcion';

const SITE_NAME = 'La Codicia del Sabio';
const BASE_URL = 'https://alvaro219.github.io/lacodiciadelsabioweb';
const DEFAULT_IMAGE = `${BASE_URL}/assets/og-image.jpg`;

@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly document = inject(DOCUMENT);

  constructor(private title: Title, private meta: Meta) {}

  setDefault() {
    this.set({
      title: `${SITE_NAME} — Sistema de Rol de Mesa`,
      description: `La Codicia del Sabio es un sistema de rol de mesa con ${GAME_STATS.clases} clases, ${GAME_STATS.subclases} subclases y ${GAME_STATS.razas} razas, y una app compañera para jugarlo. Explora sus mecánicas, el mundo de Magna y la comunidad.`,
      url: BASE_URL,
      image: DEFAULT_IMAGE
    });
  }

  setNovedad(opts: { title: string; description: string; image?: string | null; slug: string }) {
    const url = `${BASE_URL}/novedades/${opts.slug}`;
    this.set({
      title: `${opts.title} — ${SITE_NAME}`,
      description: recortarDescripcion(opts.description),
      url,
      image: opts.image ?? DEFAULT_IMAGE
    });
  }

  /** Metadatos de una página cualquiera; `path` empieza por «/». */
  setPage(opts: { title: string; description: string; path: string; image?: string | null }) {
    this.set({
      title: `${opts.title} — ${SITE_NAME}`,
      description: recortarDescripcion(opts.description),
      url: `${BASE_URL}${opts.path}`,
      image: opts.image ? `${BASE_URL}/${opts.image}` : DEFAULT_IMAGE,
    });
  }

  setNovedadesIndex() {
    this.set({
      title: `Novedades — ${SITE_NAME}`,
      description: 'Últimas noticias, actualizaciones y anuncios sobre La Codicia del Sabio, el sistema de rol de mesa.',
      url: `${BASE_URL}/novedades`,
      image: DEFAULT_IMAGE
    });
  }

  private set(opts: { title: string; description: string; url: string; image: string }) {
    this.title.setTitle(opts.title);
    // Cada página es la suya: si todas dicen que la buena es la portada, Google
    // se queda solo con la portada. Con barra al final, que es la dirección que
    // sirve GitHub Pages (sin ella, redirige).
    const canonica = opts.url.endsWith('/') ? opts.url : opts.url + '/';
    let link = this.document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = this.document.createElement('link');
      link.setAttribute('rel', 'canonical');
      this.document.head.appendChild(link);
    }
    link.setAttribute('href', canonica);

    const tags: { name?: string; property?: string; content: string }[] = [
      { name: 'description',          content: opts.description },
      { property: 'og:title',         content: opts.title },
      { property: 'og:description',   content: opts.description },
      { property: 'og:url',           content: opts.url },
      { property: 'og:image',         content: opts.image },
      { property: 'og:type',          content: 'website' },
      { property: 'og:site_name',     content: SITE_NAME },
      { name: 'twitter:card',         content: 'summary_large_image' },
      { name: 'twitter:title',        content: opts.title },
      { name: 'twitter:description',  content: opts.description },
      { name: 'twitter:image',        content: opts.image },
    ];

    for (const tag of tags) {
      if (tag.name) {
        this.meta.updateTag({ name: tag.name, content: tag.content });
      } else if (tag.property) {
        this.meta.updateTag({ property: tag.property, content: tag.content });
      }
    }
  }
}
