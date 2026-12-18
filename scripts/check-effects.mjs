// check-effects.mjs
// Comprueba que la web lee los efectos igual que la app: `npm run check-effects`.
//
// La app exporta cada efecto de su catálogo con la frase que escribe para él
// (src/app/data/game/effects-check.json, con `npm run sync-app`). Esto pasa
// cada uno por el port de la web (src/app/utils/effect-words.ts) y falla si
// alguna frase no es exactamente la misma. Así, si la app cambia cómo dice
// algo, la web no se queda diciendo lo de antes sin que nadie se entere.

import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';

const webRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const tmp = mkdtempSync(join(tmpdir(), 'efectos-'));
const out = join(tmp, 'effect-words.mjs');

try {
  await build({
    entryPoints: [join(webRoot, 'src/app/utils/effect-words.ts')],
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile: out,
    logLevel: 'error',
  });
  const { efectosEnPalabras, condicionEnPalabras, leer } = await import(pathToFileURL(out).href);
  const check = JSON.parse(readFileSync(join(webRoot, 'src/app/data/game/effects-check.json'), 'utf8'));

  const fallos = [];
  for (const caso of check.casos) {
    const web = efectosEnPalabras(caso.efecto);
    if (web !== caso.texto) fallos.push({ app: caso.texto, web });
  }
  for (const c of check.condiciones) {
    const web = condicionEnPalabras(c).join(' · ');
    if (web !== c.texto) fallos.push({ app: `[${c.name}] ${c.texto}`, web });
  }

  // Los tipos de efecto que el catálogo no usa no se pueden comprobar así:
  // se avisa, para saber qué queda sin cubrir.
  const vistos = new Set();
  const recorre = (lista) => {
    for (const e of lista ?? []) {
      vistos.add(e.tipo);
      recorre(e.hace);
      recorre(e.then);
      recorre(e.otherwise);
      recorre(e.armonica);
      recorre(e.disonante);
      recorre(e.dominante);
      // Los requisitos de un «si…» también cuentan como vistos.
      if (e.requisito) vistos.add(e.requisito.tipo);
      if (e.soloSi) vistos.add(e.soloSi.tipo);
      for (const t of e.tramos ?? []) recorre(t.hace);
      for (const o of e.opciones ?? []) recorre(o.hace);
    }
  };
  check.casos.forEach((c) => recorre(c.efecto));
  check.condiciones.forEach((c) => recorre(c.efecto));
  const fuente = readFileSync(join(webRoot, 'src/app/utils/effect-words.ts'), 'utf8');
  const portados = new Set([...fuente.matchAll(/case '([A-Z][A-Za-z]+)':/g)].map((m) => m[1]));
  const sinCubrir = [...portados].filter((t) => !vistos.has(t)).sort();
  void leer;

  const total = check.casos.length + check.condiciones.length;
  if (fallos.length) {
    console.error(`✖ ${fallos.length} de ${total} frases no coinciden con la app:\n`);
    for (const f of fallos.slice(0, 25)) console.error(`  app: ${f.app}\n  web: ${f.web}\n`);
    process.exit(1);
  }
  console.log(`✔ Las ${total} frases del catálogo coinciden con la app.`);
  if (sinCubrir.length) console.log(`  Sin caso en el catálogo para comprobar: ${sinCubrir.join(', ')}`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
