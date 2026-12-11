import { Pipe, PipeTransform } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';

/**
 * El Markdown sencillo de las novedades: títulos (#, ##, ###), **negrita**,
 * *cursiva*, listas (- punto) y enlaces [texto](https://…).
 *
 * El texto se escapa antes de nada; los enlaces solo aceptan http(s) y una
 * dirección sin comillas ni espacios, para que no se pueda colar HTML.
 */
export function markdownToHtml(value: string | null | undefined): string {
  if (!value) return '';
  const escaped = value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  const inline = (s: string) =>
    s
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)"'<>]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>');

  const out: string[] = [];
  let lista: string[] = [];
  const cerrarLista = () => {
    if (lista.length) out.push(`<ul class="md-list">${lista.map((l) => `<li>${l}</li>`).join('')}</ul>`);
    lista = [];
  };

  escaped.split(/\r?\n/).forEach((linea, i) => {
    const punto = /^\s*[-•] (.+)$/.exec(linea);
    if (punto) {
      lista.push(inline(punto[1]));
      return;
    }
    cerrarLista();
    const titulo = /^(#{1,3}) (.+)$/.exec(linea);
    if (titulo) {
      const n = titulo[1].length;
      out.push(`<h${n} class="md-h${n}">${inline(titulo[2])}</h${n}>`);
      return;
    }
    // Un salto por línea, como antes; detrás de un título o una lista no hace falta.
    const tras = /<\/(h\d|ul)>$/.test(out[out.length - 1] ?? '');
    out.push((i > 0 && !tras ? '<br>' : '') + inline(linea));
  });
  cerrarLista();
  return out.join('');
}

@Pipe({ name: 'markdown', standalone: true })
export class MarkdownPipe implements PipeTransform {
  constructor(private sanitizer: DomSanitizer) {}

  transform(value: string | null | undefined): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(markdownToHtml(value));
  }
}
