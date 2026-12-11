import { Component, input } from '@angular/core';

/**
 * El nombre del juego en una cinta de pergamino, igual que en el menú
 * principal de la app (PergaminoDelTitulo, en project_selection_screen.dart):
 * la cinta arqueada delante, las puntas más bajas y por detrás con su rollo y
 * su pliegue, y el título en Cinzel negrita siguiendo la curva del centro.
 *
 * Es el mismo dibujo con las mismas medidas, pasado a SVG, así que escala
 * sin perder nitidez. El texto va también en un <h1> oculto para los buscadores y
 * los lectores de pantalla.
 */
@Component({
  selector: 'app-parchment-title',
  template: `
    <h1 class="visually-hidden">{{ text() }}</h1>
    <svg class="parchment" viewBox="0 0 1000 345" role="img" [attr.aria-label]="text()">
      <defs>
        <linearGradient id="pt-cinta" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#F6E8C6" />
          <stop offset="0.6" stop-color="#E8CF99" />
          <stop offset="1" stop-color="#C9A263" />
        </linearGradient>
        <!-- Las puntas, más oscuras hacia fuera -->
        <linearGradient id="pt-cola-i" x1="1" y1="0" x2="0" y2="0">
          <stop offset="0" stop-color="#9A7440" />
          <stop offset="0.5" stop-color="#C9A263" />
          <stop offset="1" stop-color="#E8CF99" />
        </linearGradient>
        <linearGradient id="pt-cola-d" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#9A7440" />
          <stop offset="0.5" stop-color="#C9A263" />
          <stop offset="1" stop-color="#E8CF99" />
        </linearGradient>
        <!-- El rollo: un cilindro con luz en el centro -->
        <linearGradient id="pt-rollo" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#9A7440" />
          <stop offset="0.33" stop-color="#F6E8C6" />
          <stop offset="0.67" stop-color="#C9A263" />
          <stop offset="1" stop-color="#9A7440" />
        </linearGradient>
        <clipPath id="pt-dentro">
          <path d="M80 82.8 Q500 -6.9 920 82.8 L920 255.3 Q500 165.6 80 255.3 Z" />
        </clipPath>
        <filter id="pt-quemado" x="-5%" y="-20%" width="110%" height="140%">
          <feGaussianBlur stdDeviation="8" />
        </filter>
        <filter id="pt-sombra" x="-5%" y="-20%" width="110%" height="150%">
          <feDropShadow dx="0" dy="4" stdDeviation="5" flood-color="#000" flood-opacity="0.45" />
        </filter>
        <path id="pt-curva" d="M80 169.1 Q500 79.4 920 169.1" />
      </defs>

      <!-- Las puntas, por detrás -->
      <g filter="url(#pt-sombra)">
      <path d="M110 138 L15 144.9 L15 317.4 L110 310.5 Z" fill="url(#pt-cola-i)" class="pt-borde" />
      <path d="M890 138 L985 144.9 L985 317.4 L890 310.5 Z" fill="url(#pt-cola-d)" class="pt-borde" />
      </g>
      <rect x="15" y="127.7" width="28" height="207" rx="20" fill="url(#pt-rollo)" class="pt-borde" />
      <path d="M38 322.7 A9 9 0 1 1 31.8 314.1" fill="none" class="pt-borde" />
      <rect x="957" y="127.7" width="28" height="207" rx="20" fill="url(#pt-rollo)" class="pt-borde" />
      <path d="M980 322.7 A9 9 0 1 1 973.8 314.1" fill="none" class="pt-borde" />
      <path d="M80 255.3 L110 310.5 L80 274.6 Z" fill="#9A7440" class="pt-borde" />
      <path d="M920 255.3 L890 310.5 L920 274.6 Z" fill="#9A7440" class="pt-borde" />

      <!-- La cinta delante, con su sombra -->
      <path d="M80 82.8 Q500 -6.9 920 82.8 L920 255.3 Q500 165.6 80 255.3 Z"
        fill="url(#pt-cinta)" filter="url(#pt-sombra)" />
      <g clip-path="url(#pt-dentro)">
        <!-- Las vetas del papel -->
        <path d="M80 238.1L54.8 218.1
          M692.7 153.7L672.2 171.1
          M714.3 155.9L736.4 165.3
          M766.1 90.5L751 104.9
          M666.4 49.7L688.4 47.4
          M854.8 213.4L809.6 214.3
          M855.5 187.6L872.7 192.9
          M846.1 235.4L830.7 224
          M783.2 110.2L741.5 96.2
          M439.9 102L492.4 106
          M692.6 228.8L639.6 213.1
          M550.9 148.5L541.5 127.4
          M843.5 49.9L827.4 39.1
          M638.1 238.9L639.9 215.8
          M420.7 99.6L404.5 94.3
          M359.4 153.5L373 135.1
          M841.5 137.5L885 146.8
          M612.9 150.2L613.4 163.2
          M869.2 124.2L894.2 107
          M573 114.2L552.6 106.7
          M747.6 228.7L700.9 250.7
          M145.3 126.4L103.7 97.2
          M916.8 85.8L932.7 61.2
          M464 166.8L420.5 195.9
          M823 231.5L869.3 259.7
          M719.3 97.8L660.6 80.4
          M143.9 38.3L157.9 19.8
          M702.6 144.3L725.1 126.2" stroke="#9A7440" stroke-opacity="0.18" stroke-width="0.8" fill="none" />
        <!-- Los bordes, un poco quemados -->
        <path d="M80 82.8 Q500 -6.9 920 82.8 L920 255.3 Q500 165.6 80 255.3 Z"
          fill="none" stroke="#9A7440" stroke-opacity="0.25" stroke-width="20"
          filter="url(#pt-quemado)" />
      </g>
      <path d="M80 82.8 Q500 -6.9 920 82.8 L920 255.3 Q500 165.6 80 255.3 Z" fill="none" class="pt-borde" />
      <!-- El filete fino por dentro, a lo largo -->
      <path d="M100 103.5 Q500 13.8 900 103.5" class="pt-filete" />
      <path d="M100 234.6 Q500 144.9 900 234.6" class="pt-filete" />

      <text class="parchment__text" text-anchor="middle" dominant-baseline="central">
        <textPath href="#pt-curva" startOffset="50%">{{ text() }}</textPath>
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
    }

    .pt-borde {
      stroke: #6e4a22;
      stroke-width: 4;
      stroke-linejoin: round;
    }

    .pt-filete {
      fill: none;
      stroke: #9a7440;
      stroke-opacity: 0.7;
      stroke-width: 2.2;
    }

    /* Como en la app: Cinzel negrita, tinta oscura con un brillo claro debajo,
       y del tamaño que quepa en el 84 % de la cinta (705.6 de ancho). */
    .parchment__text {
      font-family: var(--font-heading);
      font-size: 68px;
      font-weight: 900;
      fill: #4a2c12;
      paint-order: stroke;
      stroke: rgba(246, 232, 198, 0.6);
      stroke-width: 1px;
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
