/**
 * Deja la descripción en lo que Google enseña (unos 155 caracteres) sin partir
 * una palabra: corta en el último espacio y, si ha tenido que cortar, añade «…».
 */
export function recortarDescripcion(texto: string, maximo = 155): string {
  const limpio = texto.replace(/\s+/g, ' ').trim();
  if (limpio.length <= maximo) return limpio;
  const corte = limpio.slice(0, maximo - 1);
  const espacio = corte.lastIndexOf(' ');
  const entero = espacio > maximo / 2 ? corte.slice(0, espacio) : corte;
  return entero.replace(/[\s,;:.\-—–(]+$/, '') + '…';
}
