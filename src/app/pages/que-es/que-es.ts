import { Component, OnDestroy, inject } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { RouterLink } from '@angular/router';
import { GAME_STATS } from '../../data/stats.data';
import { SeoService } from '../../services/seo.service';

const PLAY_STORE = 'https://play.google.com/store/apps/details?id=com.lacodiciadelabio.gestorderol';
const BASE_URL = 'https://alvaro219.github.io/lacodiciadelsabioweb';

/**
 * «¿Qué es La Codicia del Sabio?»: la respuesta directa a lo que se le pregunta
 * a un buscador o a una IA. Lleva datos estructurados (JSON-LD) para que Google
 * sepa que es un juego de rol de mesa con una app, y qué trae.
 */
@Component({
  selector: 'app-que-es',
  imports: [RouterLink],
  templateUrl: './que-es.html',
  styleUrl: './que-es.scss',
})
export class QueEs implements OnDestroy {
  private readonly document = inject(DOCUMENT);
  private readonly script: HTMLScriptElement;
  protected readonly stats = GAME_STATS;
  protected readonly playStore = PLAY_STORE;

  constructor(seo: SeoService) {
    const s = GAME_STATS;
    seo.setPage({
      title: '¿Qué es La Codicia del Sabio?',
      description:
        `La Codicia del Sabio es un sistema de rol de mesa de fantasía propio con una app gratuita para jugarlo: ` +
        `${s.clases} clases, ${s.razas} razas, ${s.campanas} campañas y oneshots, combate automatizado y una temporada nueva cada trimestre.`,
      path: '/que-es',
    });

    // Al compilar se escribe en el HTML; al cargar en el navegador se reutiliza
    // el mismo, para no dejarlo repetido.
    const id = 'ld-que-es';
    this.script = (this.document.getElementById(id) as HTMLScriptElement | null) ?? this.document.createElement('script');
    this.script.id = id;
    this.script.type = 'application/ld+json';
    this.script.text = JSON.stringify(datosEstructurados());
    this.document.head.appendChild(this.script);
  }

  ngOnDestroy() {
    this.script.remove();
  }
}

function datosEstructurados() {
  const s = GAME_STATS;
  const respuesta =
    `La Codicia del Sabio es un sistema de rol de mesa de fantasía propio, ambientado en el mundo de Magna, ` +
    `con una app gratuita para Android que hace de ficha, de mesa de combate y de biblioteca de campañas. ` +
    `Tiene ${s.clases} clases con ${s.subclases} subclases, ${s.razas} razas con ${s.subrazas} subrazas, ` +
    `${s.campanas} campañas y oneshots escritos, ${s.enemigos} enemigos y una temporada nueva cada trimestre.`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Game',
        '@id': `${BASE_URL}/que-es/#juego`,
        name: 'La Codicia del Sabio',
        alternateName: 'LCDS',
        description: respuesta,
        genre: ['Juego de rol de mesa', 'Fantasía'],
        inLanguage: 'es',
        url: `${BASE_URL}/que-es/`,
        numberOfPlayers: { '@type': 'QuantitativeValue', minValue: 1 },
      },
      {
        '@type': 'MobileApplication',
        name: 'La Codicia del Sabio',
        operatingSystem: 'Android',
        applicationCategory: 'GameApplication',
        url: PLAY_STORE,
        inLanguage: 'es',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
        about: { '@id': `${BASE_URL}/que-es/#juego` },
      },
      {
        '@type': 'FAQPage',
        mainEntity: [
          pregunta('¿Qué es La Codicia del Sabio?', respuesta),
          pregunta(
            '¿Trae campañas escritas o hay que inventarlas?',
            `Trae ${s.campanas} campañas y oneshots escritos, con historia por secciones, encuentros, PNJs y finales. ` +
              'Los capítulos forman la campaña larga «La Codicia del Sabio», que avanza un capítulo por temporada. ' +
              'También se pueden crear campañas propias y compartirlas en la comunidad.',
          ),
          pregunta(
            '¿Se puede jugar sin Director de Juego?',
            'Sí. Las Historias en Solitario se juegan sin Director desde la app. La primera, «La Diligencia en la Nieve», es gratuita.',
          ),
          pregunta(
            '¿Es gratis?',
            'La app es gratuita. Premium es un pago único, sin suscripción, que quita los límites y abre las campañas premium.',
          ),
        ],
      },
    ],
  };
}

function pregunta(name: string, text: string) {
  return { '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } };
}
