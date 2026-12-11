import { Component, input } from '@angular/core';

/**
 * El nombre del juego en un pergamino enrollado, como en el menú principal de
 * la app (PergaminoDelTitulo, 4ª Temporada): una banda arqueada de pergamino
 * con las puntas recogidas en rollos, colas con muesca detrás y el título en
 * Cinzel negrita siguiendo la curva.
 *
 * Es un SVG, así que escala sin perder nitidez. El texto va en un <h1> oculto
 * para los buscadores y los lectores de pantalla.
 */
@Component({
  selector: 'app-parchment-title',
  template: `
    <h1 class="visually-hidden">{{ text() }}</h1>
    <svg class="parchment" viewBox="0 0 1000 345" role="img" [attr.aria-label]="text()">
      <defs>
        <linearGradient id="pt-band" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#f6e7bf" />
          <stop offset="0.55" stop-color="#ead196" />
          <stop offset="1" stop-color="#cfae6d" />
        </linearGradient>
        <linearGradient id="pt-tail" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#dcc085" />
          <stop offset="1" stop-color="#b48c50" />
        </linearGradient>
        <linearGradient id="pt-roll" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#a97f45" />
          <stop offset="0.45" stop-color="#f0dba6" />
          <stop offset="1" stop-color="#9c7239" />
        </linearGradient>
        <!-- Fibras del pergamino: líneas finas que siguen la banda. -->
        <pattern id="pt-fibres" width="60" height="14" patternUnits="userSpaceOnUse">
          <path d="M2 4 h22 M30 10 h18 M8 12 h10 M40 3 h14" stroke="#8a6a3a" stroke-width="1" opacity="0.18" />
        </pattern>
        <path id="pt-curve" d="M150 205 Q500 100 850 205" />
      </defs>

      <!-- Colas con muesca, detrás de la banda -->
      <path d="M118 128 L18 142 L58 198 L18 254 L118 262 Z" fill="url(#pt-tail)" stroke="#5c3d1e" stroke-width="5"
        stroke-linejoin="round" />
      <path d="M882 128 L982 142 L942 198 L982 254 L882 262 Z" fill="url(#pt-tail)" stroke="#5c3d1e" stroke-width="5"
        stroke-linejoin="round" />
      <!-- Pliegues entre la cola y la banda -->
      <path d="M118 238 L150 262 L118 262 Z" fill="#7a5530" />
      <path d="M882 238 L850 262 L882 262 Z" fill="#7a5530" />

      <!-- La banda arqueada -->
      <path d="M100 118 Q500 20 900 118 L900 250 Q500 152 100 250 Z" fill="url(#pt-band)" stroke="#5c3d1e"
        stroke-width="5" stroke-linejoin="round" />
      <path d="M100 118 Q500 20 900 118 L900 250 Q500 152 100 250 Z" fill="url(#pt-fibres)" />
      <!-- Sombra suave bajo el borde de arriba -->
      <path d="M108 132 Q500 38 892 132" fill="none" stroke="#c9a565" stroke-width="6" opacity="0.5" />

      <!-- Rollos en las puntas -->
      <rect x="78" y="104" width="44" height="162" rx="20" fill="url(#pt-roll)" stroke="#5c3d1e" stroke-width="5" />
      <rect x="878" y="104" width="44" height="162" rx="20" fill="url(#pt-roll)" stroke="#5c3d1e" stroke-width="5" />

      <text class="parchment__text" text-anchor="middle">
        <textPath href="#pt-curve" startOffset="50%">{{ text() }}</textPath>
      </text>
    </svg>
  `,
  styles: `
    :host {
      display: block;
      width: 100%;
      max-width: 760px;
      margin: 0 auto;
    }

    .parchment {
      display: block;
      width: 100%;
      height: auto;
      overflow: visible;
      filter: drop-shadow(0 10px 18px rgba(0, 0, 0, 0.55));
    }

    .parchment__text {
      font-family: var(--font-heading);
      font-size: 62px;
      font-weight: 900;
      fill: #4a2c12;
      letter-spacing: 1px;
    }

    .visually-hidden {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
      white-space: nowrap;
    }
  `,
})
export class ParchmentTitle {
  readonly text = input('La Codicia del Sabio');
}
