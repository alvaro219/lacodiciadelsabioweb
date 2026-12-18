// Saca de la fuente de iconos de Flutter (la que pinta la app) el dibujo de
// los iconos que ofrecen los creadores de raza, clase y condición, como
// trazos SVG de 24×24. Así la web enseña exactamente el mismo icono que el
// móvil sin cargar la fuente entera (1,6 MB).
//
// Los iconos salen de creation-rules.json (los exporta la app). Para
// volver a generarlo:
//   npm i --no-save opentype.js@1
//   node scripts/material-icons.cjs <flutter>/bin/cache/artifacts/material_fonts
const fs = require('fs');
const path = require('path');
const opentype = require('opentype.js');

const carpeta = process.argv[2];
if (!carpeta) throw new Error('Falta la carpeta material_fonts de Flutter');
const fuente = opentype.loadSync(path.join(carpeta, 'materialicons-regular.otf'));
const nombres = {};
for (const linea of fs.readFileSync(path.join(carpeta, 'codepoints'), 'utf8').split('\n')) {
  const [nombre, hex] = linea.trim().split(' ');
  if (nombre && hex) nombres[parseInt(hex, 16)] ??= nombre.replace(/_baseline$/, '');
}

const reglas = require('../src/app/data/game/creation-rules.json');
const usados = [...new Set([...reglas.iconosDeRaza, ...reglas.iconosDeClase, ...reglas.iconosDeCondicion])];
const escala = 24 / fuente.unitsPerEm;
const iconos = {};
for (const cp of usados.sort((a, b) => a - b)) {
  const glifo = fuente.charToGlyph(String.fromCodePoint(cp));
  if (!glifo || glifo.index === 0) throw new Error(`La fuente no tiene el icono ${cp.toString(16)}`);
  // La línea base de la fuente está abajo del todo: y crece hacia arriba.
  const trazo = glifo.getPath(0, fuente.ascender * escala, 24);
  iconos[cp] = { nombre: nombres[cp] ?? cp.toString(16), d: trazo.toPathData(2) };
}
const destino = path.join(__dirname, '../src/app/data/game/material-icons.json');
fs.writeFileSync(destino, JSON.stringify(iconos, null, 1) + '\n');
console.log(`${usados.length} iconos, ${fs.statSync(destino).size} bytes; unitsPerEm ${fuente.unitsPerEm}, `
  + `ascender ${fuente.ascender}, descender ${fuente.descender}`);
