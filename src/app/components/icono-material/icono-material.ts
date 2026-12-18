import { Component, Input } from '@angular/core';
import ICONOS from '../../data/game/material-icons.json';

const DIBUJOS = ICONOS as Record<string, { nombre: string; d: string }>;

/** El nombre del icono de Material con ese punto de código, si lo tenemos. */
export function nombreDeIcono(codigo: number | null | undefined): string {
  return codigo == null ? '' : DIBUJOS[codigo]?.nombre.replace(/_/g, ' ') ?? '';
}

/**
 * Un icono de los que ofrecen los creadores de la app, guardado por su punto
 * de código. Se pinta con el trazo sacado de la misma fuente que usa el
 * móvil (scripts/material-icons.cjs), así que se ve igual.
 */
@Component({
  selector: 'app-icono-material',
  template: `
    @if (dibujo; as d) {
      <svg viewBox="0 0 24 24" [attr.width]="tamano" [attr.height]="tamano" aria-hidden="true" fill="currentColor">
        <path [attr.d]="d" />
      </svg>
    }
  `,
  styles: [':host { display: inline-flex; line-height: 0; }'],
})
export class IconoMaterial {
  @Input({ required: true }) codigo!: number | null | undefined;
  @Input() tamano = 24;

  protected get dibujo(): string | null {
    return this.codigo == null ? null : DIBUJOS[this.codigo]?.d ?? null;
  }
}
