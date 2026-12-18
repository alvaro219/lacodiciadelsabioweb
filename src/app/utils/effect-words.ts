// Cómo se lee un efecto declarado, en castellano: el port de
// lib/rules/ability_effect_words.dart (enPalabras) y de la lectura de los
// efectos guardados (ability_effect_json.dart, efectoDesdeJson), para que la
// Comunidad de la web diga de una habilidad, una pasiva o una condición lo
// mismo que la app.
//
// Los nombres de los enums vienen de la app (game/effects-vocab.json, con
// `npm run sync-app`), y `npm run check-effects` compara cada frase con la que
// escribe la app para todo su catálogo (game/effects-check.json). Si la app
// cambia una frase, ese test falla hasta que se cambie aquí también.
//
// Lo que no se entiende al leer se pierde, no se inventa: igual que en la app,
// un efecto con un tipo o un valor desconocido no sale.

import vocabJson from '../data/game/effects-vocab.json';

type Datos = Record<string, any>;

interface Vocab {
  cadaCuanto: Record<string, string>;
  cuando: Record<string, string>;
  aQuien: Record<string, string>;
  queSeHaceConElDano: Record<string, string>;
  haciaDonde: Record<string, string>;
  recurso: Record<string, string>;
  escala: Record<string, string>;
  terreno: Record<string, string>;
  aQueTirada: Record<string, string>;
  conQue: Record<string, string>;
  deQueBando: Record<string, string>;
  alrededorDe: Record<string, string>;
  queCondiciones: Record<string, string>;
  salvaguarda: Record<string, string>;
  salvaguardaImpone: Record<string, string>;
  elemento: Record<string, string>;
  afinidad: Record<string, string>;
  condiciones: string[];
}

// Las listas de los requisitos llegan con el motor de la 5ª Temporada: con los datos de una app
// anterior no vienen, y quedan vacías.
const V: Vocab = { deQueBando: {}, alrededorDe: {}, queCondiciones: {}, ...(vocabJson as unknown as Partial<Vocab>) } as Vocab;
const CONDICIONES = new Set(V.condiciones.map((c) => c.toLowerCase()));

// ── Lo de dentro: lectura de valores, como en ability_effect_json.dart ──

const entero = (v: unknown): number | null => (typeof v === 'number' ? Math.trunc(v) : null);
const textos = (v: unknown): string[] => (Array.isArray(v) ? v.map((x) => `${x}`) : []);
const texto = (v: unknown): string | null => (typeof v === 'string' ? v : null);
const de = <T extends string>(mapa: Record<string, string>, v: unknown): T | null =>
  typeof v === 'string' && v in mapa ? (v as T) : null;

/** GameElement.parse: sin importar mayúsculas, tildes ni el nombre viejo. */
function elemento(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const key = v.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  if (!key) return null;
  if (key in V.elemento) return key;
  const alias: Record<string, string> = {
    viento: 'aire', naturaleza: 'natural', neutro: 'neutral', ninguno: 'neutral',
  };
  if (alias[key]) return alias[key];
  // También por su nombre para enseñar: «Fuego».
  return Object.keys(V.elemento).find((k) => V.elemento[k].toLowerCase() === key) ?? null;
}

/** ElementAffinityKind.parse */
function afinidad(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const key = v.trim().toLowerCase();
  return Object.keys(V.afinidad).find((k) => k === key || V.afinidad[k].toLowerCase() === key) ?? null;
}

const modo = (v: unknown): 'normal' | 'advantage' | 'disadvantage' =>
  v === 'advantage' || v === 'disadvantage' ? v : 'normal';
const MODO: Record<string, string> = { normal: 'Normal', advantage: 'Ventaja', disadvantage: 'Desventaja' };

// ── Un efecto, leído ──

/**
 * Un efecto ya leído: los datos tal cual, con los valores por defecto puestos
 * y las listas de dentro ya leídas. Null si no se entiende.
 */
export type Efecto = Datos & { tipo: string };

function lista(v: unknown): Efecto[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((x) => x && typeof x === 'object')
    .map((x) => leer(x as Datos))
    .filter((x): x is Efecto => !!x);
}

function alcance(c: unknown): Datos | null {
  if (!c || typeof c !== 'object') return null;
  const a = c as Datos;
  const pies = entero(a['pies']);
  if (pies === null) return null;
  const formas = ['objetivo', 'area', 'alrededor', 'cono', 'linea'];
  return { pies, forma: formas.includes(a['forma']) ? a['forma'] : 'objetivo', radio: entero(a['radio']) };
}

/** requisitoDesdeJson: lo que pide una condición de la pelea, o null si no se entiende. */
export function leerRequisito(c: unknown): Datos | null {
  if (!c || typeof c !== 'object') return null;
  const j = c as Datos;
  const tipo = `${j['tipo']}`;
  const alrededorDe = de(V.alrededorDe, j['alrededorDe']) ?? 'ti';
  switch (tipo) {
    case 'HayCerca': {
      const pies = entero(j['pies']);
      if (pies === null) return null;
      return {
        tipo, pies, bando: de(V.deQueBando, j['bando']) ?? 'elMismo', nombre: texto(j['nombre']),
        minimo: entero(j['minimo']) ?? 1, alrededorDe,
      };
    }
    case 'SigueEnPie': {
      const nombres = textos(j['nombres']);
      return nombres.length ? { tipo, nombres } : null;
    }
    case 'ElObjetivoEstaA': {
      const masDe = entero(j['masDe']);
      const hasta = entero(j['hasta']);
      if (masDe === null && hasta === null) return null;
      return { tipo, masDe, hasta, sinMapa: j['sinMapa'] === true };
    }
    case 'ElObjetivoSeLlama':
      return typeof j['nombre'] === 'string' && j['nombre'] ? { tipo, nombre: j['nombre'] } : null;
    case 'Lleva':
      return typeof j['condicion'] === 'string' && j['condicion'] ? { tipo, condicion: j['condicion'], alrededorDe } : null;
    case 'ElAliadoEstaA': {
      const hasta = entero(j['hasta']);
      return hasta === null ? null : { tipo, hasta };
    }
    case 'LlevasEsteTurno':
      return {
        tipo,
        golpesAlObjetivo: entero(j['golpesAlObjetivo']),
        ataquesAlObjetivo: entero(j['ataquesAlObjetivo']),
        pies: entero(j['pies']),
        habilidades: entero(j['habilidades']),
        magicas: entero(j['magicas']),
        sinHaberAtacado: j['sinHaberAtacado'] === true,
      };
    case 'ElObjetivoEsTuPresa':
    case 'DentroDeTuAura':
    case 'NoTeHanHechoDano':
      return { tipo };
  }
  return null;
}

/** Qué condiciones cuenta (_cuales en la app). */
const cuales = (v: unknown, siNo: string) => de(V.queCondiciones, v) ?? siNo;

/** efectoDesdeJson: lo mismo que acepta la app, con sus valores por defecto. */
export function leer(j: Datos): Efecto | null {
  const tipo = `${j['tipo']}`;
  const e = (extra: Datos): Efecto => ({ tipo, ...extra });
  switch (tipo) {
    case 'Damage':
    case 'WeaponDamage': {
      const amount = entero(j['amount']);
      const die = entero(j['die']);
      if (amount === null || die === null) return null;
      const tambien = tipo === 'Damage' && Array.isArray(j['tambien'])
        ? (j['tambien'] as Datos[])
          .filter((t) => t && typeof t === 'object' && entero(t['die']) !== null)
          .map((t) => ({ die: entero(t['die'])!, attacks: entero(t['attacks']) ?? 1, element: elemento(t['element']) ?? 'neutral' }))
        : [];
      return e({ amount, die, element: elemento(j['element']) ?? 'neutral', autoHit: j['autoHit'] === true, tambien });
    }
    case 'Escalado': {
      const d = j['dano'];
      if (!d || typeof d !== 'object') return null;
      const escala = de(V.escala, d['escala']);
      const amount = entero(d['amount']);
      const die = entero(d['die']);
      if (!escala || amount === null || die === null) return null;
      return e({ dano: { amount, die, escala, cada: entero(d['cada']) ?? 1 } });
    }
    case 'RollWith':
      return e({ mode: modo(j['mode']) });
    case 'ComoTiras':
      return typeof j['que'] === 'string' ? e({ que: j['que'], modo: modo(j['modo']) }) : null;
    case 'TopeDeVidaPorGolpe': {
      const corazones = entero(j['corazones']);
      return corazones === null || corazones < 1 ? null : e({ corazones });
    }
    case 'TopeDeDanoPorGolpe': {
      const cuanto = entero(j['cuanto']);
      return cuanto === null || cuanto < 1 ? null : e({ cuanto, salvoEnArea: j['salvoEnArea'] === true });
    }
    case 'DivideElDano':
      return e({ soloCon: de(V.conQue, j['soloCon']), nada: j['nada'] === true });
    case 'MientrasSufra':
      return typeof j['condicion'] === 'string' && j['condicion']
        ? e({ condicion: j['condicion'], hace: lista(j['hace']) })
        : null;
    case 'MinimoEnCritico':
      return e({ minimo: entero(j['minimo']) ?? 1, soloCon: de(V.conQue, j['soloCon']) });
    case 'EsquivasUnAtaque':
      return e({ unaVezPor: de(V.cadaCuanto, j['unaVezPor']) ?? 'ronda' });
    case 'AciertaSinTirar':
      return e({ soloCon: de(V.conQue, j['soloCon']), unaVezPor: de(V.cadaCuanto, j['unaVezPor']) ?? 'combate' });
    case 'PuedesNoGastarMana':
      return e({ desde: entero(j['desde']) ?? 11 });
    case 'VuelvesDeCaer':
      return e({ vida: entero(j['vida']) ?? 1, dano: entero(j['dano']) ?? 1 });
    case 'SeUsa':
      return e({ unaVezAlDia: j['unaVezAlDia'] === true, hace: lista(j['hace']) });
    case 'DadoDelDia':
      return e({ caras: entero(j['caras']) ?? 10 });
    case 'MultiplicaEsteGolpe':
      return e({ veces: entero(j['veces']) ?? 2 });
    case 'SegunLosDados': {
      if (!Array.isArray(j['tramos'])) return null;
      const tramos = (j['tramos'] as Datos[])
        .filter((t) => t && typeof t === 'object')
        .filter((t) => entero(t['desde']) !== null && entero(t['hasta']) !== null)
        .map((t) => ({ desde: entero(t['desde'])!, hasta: entero(t['hasta'])!, hace: lista(t['hace']) }));
      if (!tramos.length) return null;
      return e({
        tramos,
        dados: entero(j['dados']) ?? 5,
        caras: entero(j['caras']) ?? 6,
        desde: entero(j['desde']) ?? 4,
      });
    }
    case 'NadieSeCuraCerca':
      return e({ pies: entero(j['pies']) ?? 5 });
    case 'DesventajaCercaContra': {
      const contra = (Array.isArray(j['contra']) ? j['contra'] : [])
        .filter((c: unknown) => typeof c === 'string');
      return contra.length ? e({ contra, pies: entero(j['pies']) ?? 5 }) : null;
    }
    case 'GanasAcciones':
      return e({ cuantas: entero(j['cuantas']) ?? 1 });
    case 'SumaALaTirada':
      return typeof j['que'] === 'string'
        ? e({ que: j['que'], cuanto: entero(j['cuanto']) ?? 1, tuAtributo: texto(j['tuAtributo']) })
        : null;
    case 'AppliesCondition': {
      const name = j['name'];
      if (typeof name !== 'string' || !name) return null;
      // Una condición que el juego no conoce no se pone.
      if (!CONDICIONES.has(name.toLowerCase())) return null;
      const toSelf = j['toSelf'] === true;
      return e({
        name, turns: entero(j['turns']), toSelf, onDamage: !toSelf && j['onDamage'] === true,
        sinSalvacion: toSelf && j['sinSalvacion'] === true,
      });
    }
    case 'LeavesPending': {
      const r = j['roll'];
      if (!r || typeof r !== 'object') return null;
      const mode = r['mode'];
      if (mode !== 'advantage' && mode !== 'disadvantage') return null;
      const dura = typeof r['uses'] === 'number' || typeof r['turnsLeft'] === 'number';
      if (!dura && r['hastaQueCambies'] !== true) return null;
      return e({
        roll: {
          mode,
          incoming: r['incoming'] === true,
          source: typeof r['source'] === 'string' ? r['source'] : null,
          aQueTirada: r['aQueTirada'] === 'salvacion' ? 'salvacion' : 'ataque',
          soloCon: de(V.conQue, r['soloCon']),
          salvoContraQuienLaPone: r['salvoContraQuienLaPone'] === true,
        },
        toSelf: j['toSelf'] === true,
      });
    }
    case 'Summons': {
      const name = j['name'];
      if (typeof name !== 'string' || !name) return null;
      return e({
        name,
        health: entero(j['health']) ?? 1,
        da: entero(j['da']) ?? 10,
        die: entero(j['die']),
        attacks: entero(j['attacks']) ?? 1,
      });
    }
    case 'RefuerzaInvocaciones':
      return e({ duplicaVida: j['duplicaVida'] === true, duplicaAtaques: j['duplicaAtaques'] === true });
    case 'Requires':
      return typeof j['condition'] === 'string' && j['condition'] ? e({ condition: j['condition'] }) : null;
    case 'When':
    case 'WhenTarget':
    case 'SiTeQuedaMenosDeLaMitad':
    case 'SiLeQuedaMenosDeLaMitad':
      return e({
        condition: typeof j['condition'] === 'string' ? j['condition'] : null,
        then: lista(j['then']),
        otherwise: lista(j['otherwise']),
      });
    case 'SiTieneAlLadoAUnoDeLosTuyos':
      return e({ then: lista(j['then']) });
    case 'Eleccion': {
      if (typeof j['pregunta'] !== 'string' || !Array.isArray(j['opciones'])) return null;
      const opciones = (j['opciones'] as Datos[])
        .filter((o) => o && typeof o === 'object' && typeof o['etiqueta'] === 'string')
        .map((o) => ({ etiqueta: o['etiqueta'], hace: lista(o['hace']) }));
      return opciones.length ? e({ pregunta: j['pregunta'], opciones }) : null;
    }
    case 'Manual':
      return typeof j['porQue'] === 'string' && j['porQue'] ? e({ porQue: j['porQue'] }) : null;
    case 'Disparador': {
      const cuando = de(V.cuando, j['cuando']);
      if (!cuando) return null;
      return e({
        cuando,
        hace: lista(j['hace']),
        esReaccion: j['esReaccion'] === true,
        unaVezPor: de(V.cadaCuanto, j['unaVezPor']),
        conQue: de(V.conQue, j['conQue']),
        contra: de(V.aQuien, j['contra']),
        soloSi: leerRequisito(j['soloSi']),
      });
    }
    case 'SiSeCumple': {
      // Sin una condición que se entienda no hay rama que elegir.
      const requisito = leerRequisito(j['requisito']);
      return requisito ? e({ requisito, then: lista(j['then']), otherwise: lista(j['otherwise']) }) : null;
    }
    case 'TeQuedaPuesto': {
      const hace = lista(j['hace']);
      return hace.length ? e({ hace, turnos: entero(j['turnos']) ?? 1 }) : null;
    }
    case 'MejoraAtaque': {
      const aQuien = de(V.aQuien, j['aQuien']);
      if (!aQuien) return null;
      return e({
        aQuien,
        dadoExtra: entero(j['dadoExtra']),
        carasExtra: entero(j['carasExtra']),
        elementoExtra: elemento(j['elementoExtra']) ?? 'neutral',
        cambiaDadoA: entero(j['cambiaDadoA']),
        cambiaDaA: entero(j['cambiaDaA']),
        sumaDa: entero(j['sumaDa']),
        subeElDado: entero(j['subeElDado']),
        sumaAlAtaque: entero(j['sumaAlAtaque']),
        sumaAlAtaqueTuAtributo: texto(j['sumaAlAtaqueTuAtributo']),
        multiplicaElDano: entero(j['multiplicaElDano']),
        dadoExtraComoElArma: j['dadoExtraComoElArma'] === true,
        sumaAlDano: entero(j['sumaAlDano']),
        sumaAlMovimiento: entero(j['sumaAlMovimiento']),
        turnos: entero(j['turnos']),
        soloCon: de(V.conQue, j['soloCon']),
        hastaQueAcierte: j['hastaQueAcierte'] === true,
      });
    }
    case 'ContraEscudo':
      return e({ loAtraviesa: j['loAtraviesa'] === true, multiplica: entero(j['multiplica']) ?? 1 });
    case 'Cuesta':
      return e({
        vida: entero(j['vida']) ?? 0,
        escudo: entero(j['escudo']) ?? 0,
        deTuInvocacion: j['deTuInvocacion'] === true,
      });
    case 'ReparteLoInfligido': {
      const que = de(V.queSeHaceConElDano, j['que']);
      return que ? e({ que, fraccion: entero(j['fraccion']) ?? 1 }) : null;
    }
    case 'GanaEscudo': {
      const cuanto = entero(j['cuanto']);
      if (cuanto === null) return null;
      return e({
        cuanto,
        dado: entero(j['dado']),
        escala: de(V.escala, j['escala']),
        paraAliados: j['paraAliados'] === true,
        aQuien: de(V.aQuien, j['aQuien']) ?? 'quienLaUsa',
        enTuSiguienteTurno: j['enTuSiguienteTurno'] === true,
      });
    }
    case 'Recupera': {
      const recurso = de(V.recurso, j['recurso']) ?? 'vida';
      if (j['todo'] === true) return e({ recurso, todo: true, amount: 0, die: null });
      const amount = entero(j['amount']);
      return amount === null ? null : e({ recurso, todo: false, amount, die: entero(j['die']) });
    }
    case 'GanaAfinidad': {
      const element = elemento(j['element']);
      const af = afinidad(j['afinidad']);
      if (!element || !af) return null;
      return e({ element, afinidad: af, cuanto: entero(j['cuanto']) ?? 0, turnos: entero(j['turnos']) });
    }
    case 'GanaResistencia': {
      const element = elemento(j['element']);
      if (!element) return null;
      return e({
        element,
        cuanto: entero(j['cuanto']) ?? 1,
        turnos: entero(j['turnos']),
        paraAliados: j['paraAliados'] === true,
        aQuien: de(V.aQuien, j['aQuien']) ?? 'quienLaUsa',
      });
    }
    case 'Erosion': {
      const element = elemento(j['element']);
      return element ? e({ element, cuanto: entero(j['cuanto']) ?? 1, turnos: entero(j['turnos']) }) : null;
    }
    case 'ReduceElDano': {
      const cuanto = entero(j['cuanto']);
      if (cuanto === null) return null;
      return e({
        cuanto,
        element: elemento(j['element']),
        unaVezPor: de(V.cadaCuanto, j['unaVezPor']),
        soloFisico: j['soloFisico'] === true,
      });
    }
    case 'Inmune': {
      const condiciones = textos(j['condiciones']);
      return condiciones.length ? e({ condiciones }) : null;
    }
    case 'VentajaEnSalvacion': {
      if (j['contraLaMagia'] === true) return e({ contra: [], contraLaMagia: true });
      const contra = textos(j['contra']);
      return contra.length ? e({ contra, contraLaMagia: false }) : null;
    }
    case 'RebajaLaMagia':
      return e({
        mana: entero(j['mana']) ?? 0,
        sinMana: j['sinMana'] === true,
        acciones: entero(j['acciones']) ?? 0,
        multiplicaElDano: entero(j['multiplicaElDano']) ?? 1,
        unaVezPor: de(V.cadaCuanto, j['unaVezPor']),
        laPrimeraDelCombate: j['laPrimeraDelCombate'] === true,
        soloLaQueYaUsaste: j['soloLaQueYaUsaste'] === true,
        siEmpiezasConMana: entero(j['siEmpiezasConMana']),
      });
    case 'EncareceLaMagia':
      return e({ mana: entero(j['mana']) ?? 1, pies: entero(j['pies']) ?? 10 });
    case 'TusAreasNoCogenALosTuyos':
    case 'IgnoraResistencias':
      return e({ soloCon: de(V.conQue, j['soloCon']) });
    case 'Salvacion': {
      const cual = de(V.salvaguarda, j['cual']);
      if (!cual) return null;
      return e({ cual, alSalvarla: modo(j['alSalvarla']), alAplicarla: modo(j['alAplicarla']) });
    }
    case 'Alcance': {
      const a = alcance(j);
      return a ? e(a) : null;
    }
    case 'TambienEnArea': {
      const a = alcance(j['alcance']);
      return a ? e({ alcance: a, hace: lista(j['hace']) }) : null;
    }
    case 'TambienDesde': {
      const quien = de(V.aQuien, j['quien']);
      return quien ? e({ quien }) : null;
    }
    case 'ParaLosTuyos': {
      const hace = lista(j['hace']);
      return hace.length ? e({ hace }) : null;
    }
    case 'MueveAlObjetivo': {
      const pies = entero(j['pies']);
      const hacia = de(V.haciaDonde, j['hacia']);
      return pies === null || !hacia ? null : e({ pies, hacia });
    }
    case 'TeDesplazas':
      return e({
        pies: entero(j['pies']),
        hasta: de(V.aQuien, j['hasta']),
        aQuePies: entero(j['aQuePies']) ?? 0,
      });
    case 'TeMuevesSinProvocar':
      return e({ pies: entero(j['pies']) });
    case 'CambiaElTerreno': {
      const terreno = de(V.terreno, j['terreno']);
      return terreno ? e({ terreno }) : null;
    }
    case 'CreaUnAura': {
      const pies = entero(j['pies']);
      if (pies === null) return null;
      return e({
        pies,
        atributo: typeof j['atributo'] === 'string' ? j['atributo'] : null,
        elMejorDelObjetivo: j['elMejorDelObjetivo'] === true,
        suma: entero(j['suma']) ?? 1,
      });
    }
    case 'AtaqueDeOportunidad':
      return e({ conQue: de(V.conQue, j['conQue']), aOtro: j['aOtro'] === true });
    case 'AtaquesSeparados':
      return e({
        veces: entero(j['veces']) ?? 2, aDistintos: j['aDistintos'] === true, siSeReparten: entero(j['siSeReparten']),
      });
    case 'AtacasVariasVeces': {
      const escala = de(V.escala, j['escala']);
      return escala ? e({ veces: 1, escala }) : e({ veces: entero(j['veces']) ?? 1, escala: null });
    }
    case 'DanoFijo':
      return e({
        cuanto: entero(j['cuanto']) ?? 1, escala: de(V.escala, j['escala']), element: elemento(j['element']) ?? 'neutral',
      });
    case 'RepitesLaTirada':
      return e({ unaVezPor: de(V.cadaCuanto, j['unaVezPor']) });
    case 'AlargaLasCondiciones': {
      const turnos = entero(j['turnos']);
      return turnos === null ? null : e({ turnos, cuales: cuales(j['cuales'], 'todas'), aTi: j['aTi'] === true });
    }
    case 'QuitaSusCondiciones':
      return e({ cuales: cuales(j['cuales'], 'perjudiciales'), aTi: j['aTi'] === true });
    case 'ConvierteSusCondiciones':
      return e({ cuales: cuales(j['cuales'], 'perjudiciales'), cuantas: entero(j['cuantas']) });
    case 'BajaLaVidaMaxima': {
      const cuanto = entero(j['cuanto']);
      return cuanto === null ? null : e({ cuanto });
    }
    case 'TiraLaMezcla':
      return e({ cuantos: entero(j['cuantos']) ?? 2 });
    case 'SegunLaMezcla':
      return e({ armonica: lista(j['armonica']), disonante: lista(j['disonante']), dominante: lista(j['dominante']) });
    case 'DanoDeLaMezcla': {
      const die = entero(j['die']);
      return die === null ? null
        : e({ die, soloDominante: j['soloDominante'] === true, escala: de(V.escala, j['escala']) });
    }
    case 'SintoniaDeLaMezcla': {
      const cuanto = entero(j['cuanto']);
      return cuanto === null ? null : e({
        cuanto, soloDominante: j['soloDominante'] === true, aQuien: de(V.aQuien, j['aQuien']) ?? 'quienLaUsa',
        paraAliados: j['paraAliados'] === true,
      });
    }
    case 'PierdeTodoSuEscudo':
      return e({ aTi: j['aTi'] === true });
    case 'VentajaAlImponer':
      return e({ soloConMagia: j['soloConMagia'] === true });
    case 'BajaElCritico':
      return e({ desde: entero(j['desde']) ?? 20, soloCon: de(V.conQue, j['soloCon']) });
    case 'RecibesElGolpeEnSuLugar':
      return e({ soloSiIbaACaer: j['soloSiIbaACaer'] === true });
    case 'DadosDeMasEnCritico':
      return e({ cuantos: entero(j['cuantos']) ?? 1, soloCon: de(V.conQue, j['soloCon']) });
    case 'CambiaElAlcance':
      return e({ multiplica: entero(j['multiplica']) ?? 1, suma: entero(j['suma']) ?? 0 });
    case 'UsasAlgoGratis':
      return e({ laMisma: j['laMisma'] === true });
    case 'CopiaLoUltimoDeOtro':
      return e({ topeDeAcciones: entero(j['topeDeAcciones']) });
    case 'AtributoAlAzar': {
      const cuanto = entero(j['cuanto']);
      return cuanto === null ? null : e({ cuanto });
    }
    case 'TeQuitasUnaCondicion':
      return e({ aQuien: de(V.aQuien, j['aQuien']) ?? 'quienLaUsa' });
    case 'ProtegeTuUltimoCorazon':
    case 'SinDano':
    case 'TambienAOtroAliado':
    case 'VuelveAComoEstaba':
    case 'CortaLaAccion':
    case 'NoTePuedenMover':
    case 'MataAlInstante':
    case 'CaesInconsciente':
    case 'TusInvocacionesReplican':
    case 'AciertaSolo':
    case 'SinModificadoresNegativos':
    case 'DesventajaAlImponer':
    case 'PasaleLoQueSufres':
    case 'AbsorbesSusCondiciones':
    case 'DuplicaLaVidaMaxima':
      return e({});
  }
  return null;
}

// ── Un efecto, en palabras ──

const corazones = (n: number) => '❤️'.repeat(Math.max(0, n));
const conSigno = (n: number) => (n > 0 ? `+${n}` : `${n}`);
const delElemento = (el: string) => (el === 'neutral' ? '' : ` de ${el}`);
const nombreDe = (el: string) => V.elemento[el] ?? el;
const juntos = (l: Efecto[]) => (l.length ? l.map(enPalabras).join(' + ') : 'nada');
const etiquetaDeAQuien = (a: string) => V.aQuien[a] ?? a;

function comoSeLeeAlcance(a: Datos): string {
  switch (a['forma']) {
    case 'area':
      return `${a['radio'] ?? a['pies']} pies a la redonda`;
    case 'alrededor':
      return `${a['pies']} pies a tu alrededor`;
    case 'cono':
      return `un cono de ${a['pies']} pies`;
    case 'linea':
      return `una línea de ${a['pies']} pies`;
    default:
      return `a ${a['pies']} pies`;
  }
}

function comoSeLeeSalvacion(e: Datos): string {
  const si = (b: boolean) => (b ? 1 : 0);
  const ventaja = si(e['alSalvarla'] === 'advantage') + si(e['alAplicarla'] === 'disadvantage');
  const desventaja = si(e['alSalvarla'] === 'disadvantage') + si(e['alAplicarla'] === 'advantage');
  const cola = ventaja === desventaja ? '' : ventaja > desventaja ? ', con ventaja' : ', con desventaja';
  return `${V.salvaguarda[e['cual']]} CD 10 + ${V.salvaguardaImpone[e['cual']]}${cola}`;
}

function etiquetaDePendiente(r: Datos): string {
  const donde =
    r['aQueTirada'] === 'salvacion' ? V.aQueTirada['salvacion'] : r['incoming'] ? 'contra ti' : 'al atacar';
  const solo = r['soloCon'] ? ` (solo ${V.conQue[r['soloCon']]})` : '';
  const salvo = r['salvoContraQuienLaPone'] ? ' salvo contra quien la puso' : '';
  return `${MODO[r['mode']]} ${donde}${solo}${salvo}${r['source'] ? ` · ${r['source']}` : ''}`;
}

/** comoSeLeeElRequisito: lo que pide, para leerlo detrás de un «si». */
export function requisitoEnPalabras(r: Datos): string {
  switch (r['tipo']) {
    case 'HayCerca':
      return `hay ${r['minimo'] === 1 ? 'alguien' : `${r['minimo']} o más`}`
        + (r['nombre'] === null ? '' : ` «${r['nombre']}»`) + ` ${V.deQueBando[r['bando']]}`
        + ` a ${r['pies']} pies de ${V.alrededorDe[r['alrededorDe']]}`;
    case 'SigueEnPie':
      return `sigue en pie ${(r['nombres'] as string[]).map((n) => `«${n}»`).join(' o ')}`;
    case 'ElObjetivoEstaA':
      return [
        ...(r['masDe'] !== null ? [`el objetivo está a más de ${r['masDe']} pies`] : []),
        ...(r['hasta'] !== null ? [`el objetivo está a ${r['hasta']} pies o menos`] : []),
      ].join(' y ');
    case 'ElObjetivoSeLlama':
      return `el objetivo es «${r['nombre']}»`;
    case 'Lleva':
      return `${r['alrededorDe'] === 'ti' ? 'llevas' : 'el objetivo lleva'} «${r['condicion']}»`;
    case 'ElObjetivoEsTuPresa':
      return 'el objetivo es tu presa';
    case 'DentroDeTuAura':
      return 'está dentro de tu Aura';
    case 'ElAliadoEstaA':
      return `el aliado está a ${r['hasta']} pies o menos`;
    case 'LlevasEsteTurno':
      return [
        ...(r['golpesAlObjetivo'] !== null ? [`ya le has acertado ${r['golpesAlObjetivo']} vez este turno`] : []),
        ...(r['ataquesAlObjetivo'] !== null ? [`ya le has atacado ${r['ataquesAlObjetivo']} vez este turno`] : []),
        ...(r['pies'] !== null ? [`te has movido ${r['pies']} pies este turno`] : []),
        ...(r['habilidades'] !== null ? [`ya has usado ${r['habilidades']} habilidad este turno`] : []),
        ...(r['magicas'] !== null ? [`ya has usado ${r['magicas']} habilidad mágica este turno`] : []),
        ...(r['sinHaberAtacado'] ? ['es tu primer ataque del turno'] : []),
      ].join(' y ');
    case 'NoTeHanHechoDano':
      return 'no te han hecho daño desde tu último turno';
  }
  return '';
}

/** _rebaja en la app. */
function rebajaEnPalabras(e: Datos): string {
  const que = [
    ...(e['sinMana'] ? ['no gasta 💧'] : e['mana'] > 0 ? [`cuesta ${e['mana']} 💧 menos`] : []),
    ...(e['acciones'] > 0 ? [`cuesta ${e['acciones']} 🟢 menos`] : []),
    ...(e['multiplicaElDano'] > 1 ? [`hace ×${e['multiplicaElDano']} de daño`] : []),
  ].join(' y ');
  const cuando = [
    ...(e['laPrimeraDelCombate'] ? ['la primera del combate'] : []),
    ...(e['soloLaQueYaUsaste'] ? ['repitiendo una ya usada este turno'] : []),
    ...(e['siEmpiezasConMana'] !== null ? [`si empiezas el turno con ${e['siEmpiezasConMana']} 💧`] : []),
    ...(e['unaVezPor'] !== null ? [`1 vez ${V.cadaCuanto[e['unaVezPor']]}`] : []),
  ].join(', ');
  return `Tu habilidad mágica ${que}${cuando ? ` (${cuando})` : ''}`;
}

const soloConEtiqueta = (c: string | null, plural = '') => (c === null ? '' : ` ${V.conQue[c]}${plural}`);

function loQueMejora(e: Datos): string {
  const partes: string[] = [];
  if ((e['dadoExtra'] ?? 0) > 0 && (e['carasExtra'] ?? 0) > 0) {
    partes.push(`+${e['dadoExtra']}d${e['carasExtra']}`
      + (e['elementoExtra'] === 'neutral' ? '' : ` de ${nombreDe(e['elementoExtra'])}`));
  }
  if (e['cambiaDadoA'] !== null) partes.push(`dado d${e['cambiaDadoA']}`);
  if (e['cambiaDaA'] !== null) partes.push(`DA ${e['cambiaDaA']}`);
  if ((e['sumaDa'] ?? 0) !== 0) partes.push(`DA ${conSigno(e['sumaDa'])}`);
  if ((e['subeElDado'] ?? 0) !== 0) partes.push(`dado +${e['subeElDado']} escalón`);
  if ((e['sumaAlAtaque'] ?? 0) !== 0) partes.push(`ataque ${conSigno(e['sumaAlAtaque'])}`);
  if (e['sumaAlAtaqueTuAtributo'] !== null) partes.push(`ataque + ${e['sumaAlAtaqueTuAtributo']}`);
  if ((e['multiplicaElDano'] ?? 1) !== 1) partes.push(`daño ×${e['multiplicaElDano']}`);
  if (e['dadoExtraComoElArma']) partes.push('un dado más de su arma');
  if ((e['sumaAlDano'] ?? 0) !== 0) partes.push(`daño ${conSigno(e['sumaAlDano'])}`);
  if ((e['sumaAlMovimiento'] ?? 0) !== 0) partes.push(`movimiento ${conSigno(e['sumaAlMovimiento'])} pies`);
  if (!partes.length) return 'nada';
  return partes.join(' · ') + (e['hastaQueAcierte'] ? ' (hasta que acierte)' : '');
}

/** Un efecto en una línea, como enPalabras de la app. */
export function enPalabras(e: Efecto): string {
  switch (e.tipo) {
    case 'Damage':
      return `Daño ${e['amount']}d${e['die']}${delElemento(e['element'])}`
        + ((e['tambien'] ?? []) as Datos[]).map((t) => ` + ${t['attacks']}d${t['die']}${delElemento(t['element'])}`).join('')
        + (e['autoHit'] ? ', acierta solo' : '');
    case 'WeaponDamage':
      return `Daño de su arma ${e['amount']}d${e['die']}${delElemento(e['element'])}`;
    case 'Escalado':
      return `Daño que escala: ${e['dano'].amount}d${e['dano'].die} ${V.escala[e['dano'].escala]}`;
    case 'RollWith':
      return `Se tira ${MODO[e['mode']]}`;
    case 'ComoTiras':
      return `${e['que']} se tira ${MODO[e['modo']]}`;
    case 'TopeDeVidaPorGolpe':
      return `No pierdes más de ${corazones(e['corazones'])} por golpe`;
    case 'TopeDeDanoPorGolpe':
      return `No sufres más de ${e['cuanto']} de daño por golpe${e['salvoEnArea'] ? ', salvo en área' : ''}`;
    case 'DivideElDano':
      return e['nada']
        ? `No recibes daño${soloConEtiqueta(e['soloCon'])}`
        : `Recibes la mitad del daño${soloConEtiqueta(e['soloCon'])}`;
    case 'MientrasSufra':
      return `Mientras sufra «${e['condicion']}»: ${juntos(e['hace'])}`;
    case 'MinimoEnCritico':
      return `Tus críticos${soloConEtiqueta(e['soloCon'])} hacen al menos ${e['minimo']}`;
    case 'EsquivasUnAtaque':
      return `Esquivas un ataque ${V.cadaCuanto[e['unaVezPor']]}`;
    case 'AciertaSinTirar':
      return `Un ataque${soloConEtiqueta(e['soloCon'])} acierta sin tirar, 1 vez ${V.cadaCuanto[e['unaVezPor']]}`;
    case 'SinDano':
      return 'El golpe no hace daño';
    case 'ProtegeTuUltimoCorazon':
      return 'Con dos ❤️ o más, no pierdes el último';
    case 'PuedesNoGastarMana':
      return `Al gastar 💧, con ${e['desde']}+ en un d20 no lo gastas`;
    case 'VuelvesDeCaer':
      return `Una vez al día, al llegar a 0 vuelves con ${corazones(e['vida'])}`
        + ` y al acabar tu turno sufres ${e['dano']}`;
    case 'SeUsa':
      return `Se usa${e['unaVezAlDia'] ? ', 1 vez al día' : ''}: ${juntos(e['hace'])}`;
    case 'DadoDelDia':
      return `Cada día, un d${e['caras']} para sumar a la tirada que quieras`;
    case 'MultiplicaEsteGolpe':
      return `Este golpe hace ×${e['veces']} de daño`;
    case 'PierdeTodoSuEscudo':
      return e['aTi'] ? 'Pierdes todo tu 🛡️' : 'Pierde todo su 🛡️';
    case 'SegunLosDados':
      return `Tiras ${e['dados']}d${e['caras']} y cuentas los de ${e['desde']}+: `
        + (e['tramos'] as Datos[])
          .map((t) => {
            const tramo = t['desde'] === t['hasta'] ? `${t['desde']}` : `${t['desde']}-${t['hasta']}`;
            return `${tramo}, ${juntos(t['hace'])}`;
          })
          .join('; ');
    case 'MataAlInstante':
      return 'Mata en el acto';
    case 'CaesInconsciente':
      return 'Caes inconsciente';
    case 'NadieSeCuraCerca':
      return `Los enemigos a ${e['pies']} pies no recuperan ❤️`;
    case 'DesventajaCercaContra':
      return `Los enemigos a ${e['pies']} pies se salvan con desventaja de `
        + (e['contra'] as string[]).map((c) => `«${c}»`).join(', ');
    case 'GanasAcciones':
      return `Ganas ${'🟢'.repeat(Math.max(0, e['cuantas']))}`;
    case 'SumaALaTirada':
      return e['tuAtributo'] !== null
        ? `tu Mod. ${e['tuAtributo']} a ${e['que']}`
        : `${e['cuanto'] > 0 ? '+' : ''}${e['cuanto']} a ${e['que']}`;
    case 'AppliesCondition':
      return `«${e['name']}»${e['toSelf'] ? ' a ti' : ''}`
        + (e['turns'] === null ? '' : ` durante ${e['turns']} turno(s)`)
        + (e['onDamage'] ? ', solo si le haces daño' : '');
    case 'LeavesPending':
      return `${etiquetaDePendiente(e['roll'])}${e['toSelf'] ? ' (a ti)' : ' (al objetivo)'}`;
    case 'Summons':
      return `Invoca a ${e['name']} (${e['health']} ❤️, DA ${e['da']}`
        + `${e['die'] === null ? '' : `, ${e['attacks']}d${e['die']}`})`;
    case 'RefuerzaInvocaciones':
      return 'Refuerza tus invocaciones'
        + (e['duplicaVida'] ? ', vida al doble' : '') + (e['duplicaAtaques'] ? ', ataques al doble' : '');
    case 'TusInvocacionesReplican':
      return 'Tus invocaciones replican tu ataque';
    case 'Requires':
      return `Hace falta «${e['condition']}»`;
    case 'When':
      return `Si ${e['condition'] === null ? 'sufres algo' : `llevas «${e['condition']}»`}: `
        + `${juntos(e['then'])}${e['otherwise'].length ? `; si no, ${juntos(e['otherwise'])}` : ''}`;
    case 'WhenTarget':
      return `Si el objetivo ${e['condition'] === null ? 'sufre algo' : `lleva «${e['condition']}»`}: `
        + `${juntos(e['then'])}${e['otherwise'].length ? `; si no, ${juntos(e['otherwise'])}` : ''}`;
    case 'SiTeQuedaMenosDeLaMitad':
      return `Si te queda menos de la mitad: ${juntos(e['then'])}`;
    case 'SiLeQuedaMenosDeLaMitad':
      return `Si le queda menos de la mitad: ${juntos(e['then'])}`;
    case 'SiTieneAlLadoAUnoDeLosTuyos':
      return `Si tiene al lado a uno de los tuyos: ${juntos(e['then'])}`;
    case 'Eleccion':
      return `${e['pregunta']} (${(e['opciones'] as Datos[]).map((o) => o['etiqueta']).join(' / ')})`;
    case 'Manual':
      return `A mano: ${e['porQue']}`;
    case 'Disparador':
      return `${V.cuando[e['cuando']]}: ${juntos(e['hace'])}`
        + (e['esReaccion'] ? ' · reacción' : '')
        + (e['unaVezPor'] === null ? '' : ` · 1 vez ${V.cadaCuanto[e['unaVezPor']]}`)
        + (e['conQue'] === null ? '' : ` · solo ${V.conQue[e['conQue']]}`)
        + (e['contra'] === null ? '' : ` · a ${etiquetaDeAQuien(e['contra'])}`)
        + (e['soloSi'] === null ? '' : ` · si ${requisitoEnPalabras(e['soloSi'])}`);
    case 'SiSeCumple':
      return `Si ${requisitoEnPalabras(e['requisito'])}: ${juntos(e['then'])}`
        + (e['otherwise'].length ? `; si no, ${juntos(e['otherwise'])}` : '');
    case 'TeQuedaPuesto':
      return 'Te queda puesto '
        + `${e['turnos'] === 1 ? 'hasta tu próximo turno' : `${e['turnos']} turnos`}: ${juntos(e['hace'])}`;
    case 'MejoraAtaque':
      return `Mejora a ${etiquetaDeAQuien(e['aQuien'])}: ${loQueMejora(e)}`
        + (e['turnos'] === null ? '' : ` (${e['turnos']} turno(s))`)
        + (e['soloCon'] === null ? '' : `, solo ${V.conQue[e['soloCon']]}`);
    case 'ContraEscudo':
      return 'Contra el escudo'
        + (e['loAtraviesa'] ? ': lo atraviesa' : '')
        + (e['multiplica'] !== 1 ? `: ×${e['multiplica']}` : '');
    case 'Cuesta':
      return 'Cuesta'
        + (e['vida'] !== 0 ? ` ${e['vida']} ❤️` : '')
        + (e['escudo'] !== 0 ? ` ${e['escudo']} 🛡️` : '')
        + (e['deTuInvocacion'] ? ' (lo paga tu invocación)' : '');
    case 'ReparteLoInfligido':
      return `De lo que hagas: ${V.queSeHaceConElDano[e['que']]}`
        + (e['fraccion'] !== 1 ? ` (la ${e['fraccion']}ª parte)` : '');
    case 'GanaEscudo':
      return `${e['cuanto']}${e['dado'] === null ? '' : `d${e['dado']}`} 🛡️ `
        + (e['paraAliados'] ? 'para los tuyos' : `para ${etiquetaDeAQuien(e['aQuien'])}`)
        + (e['escala'] === null ? '' : ` ${V.escala[e['escala']]}`)
        + (e['enTuSiguienteTurno'] ? ', al empezar tu siguiente turno' : '');
    case 'Recupera':
      return e['todo']
        ? `Recupera todo su ${V.recurso[e['recurso']]}`
        : `Recupera ${e['amount']}${e['die'] === null ? '' : `d${e['die']}`} ${V.recurso[e['recurso']]}`;
    case 'GanaAfinidad':
      return `${V.afinidad[e['afinidad']]} a ${nombreDe(e['element'])}`
        + (e['cuanto'] === 0 ? '' : ` ${e['cuanto']}`)
        + (e['turnos'] === null ? '' : ` (${e['turnos']} turnos)`);
    case 'GanaResistencia':
      return `Sintonía ${e['cuanto']} con ${nombreDe(e['element'])}`
        + (e['paraAliados'] ? ' para los tuyos' : '')
        + (e['aQuien'] === 'elObjetivo' ? ' para el aliado' : '')
        + (e['turnos'] === null ? '' : ` (${e['turnos']} turno(s))`);
    case 'Erosion':
      return `Erosión ${e['cuanto']} con ${nombreDe(e['element'])} al objetivo`
        + (e['turnos'] === null ? '' : ` (${e['turnos']} turno(s))`);
    case 'ReduceElDano':
      return `Reduce el daño en ${e['cuanto']}`
        + (e['element'] === null ? '' : ` de ${nombreDe(e['element'])}`)
        + (e['soloFisico'] ? ', solo lo físico' : '')
        + (e['unaVezPor'] === null ? '' : `, 1 vez ${V.cadaCuanto[e['unaVezPor']]}`);
    case 'Inmune':
      return `Inmune a ${(e['condiciones'] as string[]).join(', ')}`;
    case 'VentajaEnSalvacion':
      return e['contraLaMagia']
        ? 'Ventaja en salvaciones contra la magia'
        : `Ventaja en salvaciones contra ${(e['contra'] as string[]).join(', ')}`;
    case 'RebajaLaMagia':
      return rebajaEnPalabras(e);
    case 'EncareceLaMagia':
      return `A los enemigos a ${e['pies']} pies, la magia les cuesta ${e['mana']} 💧 más`;
    case 'TusAreasNoCogenALosTuyos':
      return `Tus áreas${soloConEtiqueta(e['soloCon'], 's')} no cogen a los tuyos`;
    case 'IgnoraResistencias':
      return `Tus golpes${soloConEtiqueta(e['soloCon'], 's')} se saltan las resistencias de elemento`;
    case 'Salvacion':
      return `Salvación de ${comoSeLeeSalvacion(e)}`;
    case 'Alcance':
      return `Alcance: ${comoSeLeeAlcance(e)}`;
    case 'TambienEnArea':
      return `Y en ${comoSeLeeAlcance(e['alcance'])}: ${juntos(e['hace'])}`;
    case 'TambienDesde':
      return `También sale de ${etiquetaDeAQuien(e['quien'])}`;
    case 'ParaLosTuyos':
      return `Para los tuyos: ${juntos(e['hace'])}`;
    case 'MueveAlObjetivo':
      return `Lo mueve ${e['pies']} pies ${V.haciaDonde[e['hacia']]}`;
    case 'TeDesplazas': {
      const lee = e['hasta'] === null
        ? `${e['pies'] ?? 0} pies`
        : e['aQuePies'] === 0
          ? `a melé de ${etiquetaDeAQuien(e['hasta'])}`
          : `a ${e['aQuePies']} pies de ${etiquetaDeAQuien(e['hasta'])}`;
      return `Te desplazas ${lee}`;
    }
    case 'TeMuevesSinProvocar':
      return `Te mueves sin provocar${e['pies'] === null ? '' : ` ${e['pies']} pies`}`;
    case 'CambiaElTerreno':
      return `Deja el suelo ${V.terreno[e['terreno']].toLowerCase()}`;
    case 'CreaUnAura': {
      const que = e['atributo'] ?? (e['elMejorDelObjetivo'] ? 'su mejor Atributo' : 'nada');
      return `un aura de ${e['pies']} pies: ${e['suma'] > 0 ? '+' : ''}${e['suma']} a las tiradas de ${que}`;
    }
    case 'AtaqueDeOportunidad':
      return 'un ataque de oportunidad' + (e['conQue'] === null ? '' : ` ${V.conQue[e['conQue']]}`)
        + (e['aOtro'] ? ' contra otro' : '');
    case 'TambienAOtroAliado':
      return 'Y a un segundo aliado';
    case 'AtaquesSeparados':
      return `${e['veces']} ataques, cada uno con su tirada`
        + (e['aDistintos'] ? ', a quien elijas' : '')
        + (e['siSeReparten'] === null ? '' : ` (${e['siSeReparten']} si se reparten)`);
    case 'AtacasVariasVeces':
      return e['escala'] === null ? `Golpea ${e['veces']} veces` : `Golpea una vez ${V.escala[e['escala']]}`;
    case 'VuelveAComoEstaba':
      return 'Vuelve a como estaba al empezar su último turno';
    case 'DanoFijo':
      return `${e['cuanto']} de daño${e['element'] === 'neutral' ? '' : ` de ${nombreDe(e['element'])}`}`
        + (e['escala'] === null ? '' : ` ${V.escala[e['escala']]}`);
    case 'BajaElCritico':
      return `Hace crítico desde ${e['desde']}${e['soloCon'] === null ? '' : ` ${V.conQue[e['soloCon']]}`}`;
    case 'DadosDeMasEnCritico':
      return `Tira ${e['cuantos'] === 1 ? 'un dado' : `${e['cuantos']} dados`}`
        + ' de daño de más al hacer crítico'
        + (e['soloCon'] === null ? '' : ` ${V.conQue[e['soloCon']]}`);
    case 'RecibesElGolpeEnSuLugar':
      return e['soloSiIbaACaer']
        ? 'Recibes en su lugar el golpe que le haría caer'
        : 'Recibes el golpe en su lugar';
    case 'CambiaElAlcance':
      return 'Alcance ' + [
        ...(e['multiplica'] !== 1 ? [`×${e['multiplica']}`] : []),
        ...(e['suma'] !== 0 ? [`${e['suma'] > 0 ? '+' : ''}${e['suma']} pies`] : []),
      ].join(' ');
    case 'UsasAlgoGratis':
      return e['laMisma'] ? 'repites esta habilidad gratis' : 'usas otra habilidad gratis';
    case 'CopiaLoUltimoDeOtro':
      return e['topeDeAcciones'] === null
        ? 'copias lo último que haya usado otro'
        : `copias lo último que haya usado otro, si no cuesta más de ${'🟢'.repeat(e['topeDeAcciones'])}`;
    case 'AtributoAlAzar':
      return `Un atributo al azar ${e['cuanto'] > 0 ? 'sube' : 'baja'} ${Math.abs(e['cuanto'])}`;
    case 'AciertaSolo':
      return 'Acierta sin tirar';
    case 'RepitesLaTirada':
      return 'Si fallas, puedes repetir la tirada'
        + (e['unaVezPor'] === null ? '' : ` (1 vez ${V.cadaCuanto[e['unaVezPor']]})`);
    case 'CortaLaAccion':
      return 'Le corta la acción';
    case 'AlargaLasCondiciones':
      return `+${e['turnos']} turno${e['turnos'] === 1 ? '' : 's'} a las condiciones `
        + `${e['aTi'] ? 'que llevas' : 'del objetivo'} (${V.queCondiciones[e['cuales']]})`;
    case 'QuitaSusCondiciones':
      return `Quita las condiciones ${e['aTi'] ? 'que llevas' : 'del objetivo'} (${V.queCondiciones[e['cuales']]})`;
    case 'ConvierteSusCondiciones':
      return `Convierte en potenciadoras ${e['cuantas'] === null ? 'las' : e['cuantas']} `
        + `condiciones del objetivo (${V.queCondiciones[e['cuales']]})`;
    case 'BajaLaVidaMaxima':
      return `Baja ${e['cuanto']} ❤️ su vida máxima hasta tu siguiente turno`;
    case 'NoTePuedenMover':
      return 'No te pueden empujar ni arrastrar';
    case 'TiraLaMezcla':
      return `Tira ${e['cuantos']}d6 para tu mezcla${e['cuantos'] > 2 ? ' y eliges dos' : ''}`;
    case 'SegunLaMezcla':
      return `Según tu mezcla: armónica, ${juntos(e['armonica'])}; `
        + `disonante, ${juntos(e['disonante'])}; dominante, ${juntos(e['dominante'])}`;
    case 'DanoDeLaMezcla':
      return `1d${e['die']} ${e['soloDominante'] ? 'del elemento dominante' : 'de cada elemento de la mezcla'}`
        + (e['escala'] === null ? '' : ` ${V.escala[e['escala']]}`);
    case 'SintoniaDeLaMezcla':
      return `Sintonía ${e['cuanto']} con `
        + `${e['soloDominante'] ? 'el elemento dominante' : 'los elementos de la mezcla'}`;
    case 'SinModificadoresNegativos':
      return 'Sin modificadores negativos';
    case 'VentajaAlImponer':
      return e['soloConMagia'] ? 'Ventaja al imponer sus salvaciones mágicas' : 'Ventaja al imponer su salvación';
    case 'DesventajaAlImponer':
      return 'Desventaja al imponer su salvación';
    case 'PasaleLoQueSufres':
      return 'Le pasa lo que tú sufres';
    case 'AbsorbesSusCondiciones':
      return 'Absorbes las condiciones de tus aliados';
    case 'DuplicaLaVidaMaxima':
      return 'Le dobla la vida máxima';
    case 'TeQuitasUnaCondicion':
      return e['aQuien'] === 'quienLaUsa'
        ? 'Te quitas una condición'
        : `Libras de una condición a ${etiquetaDeAQuien(e['aQuien'])}`;
  }
  return '';
}

/** Lo que hace una habilidad o una pasiva, como «Para el motor» de la app. */
export function efectosEnPalabras(crudo: unknown): string {
  return lista(crudo).map(enPalabras).join(' · ');
}

/** Lo que solo sabe hacer una condición (MecanicaDeCondicion.comoSeLee). */
export function mecanicaEnPalabras(crudo: unknown): string[] {
  if (!crudo || typeof crudo !== 'object') return [];
  const m = crudo as Datos;
  const n = (k: string) => entero(m[k]) ?? 0;
  const out: string[] = [];
  const dano = m['dano'];
  if (dano && typeof dano === 'object') {
    const dado = entero(dano['dado']) ?? 6;
    out.push(`1d${dado} al ${`${dano['momento']}` === 'start' ? 'empezar' : 'acabar'} tu turno de daño`);
  }
  if (n('escudoAlEmpezar') > 0) out.push(`+${n('escudoAlEmpezar')} 🛡️ al empezar tu turno`);
  if (n('escudoAlEmpezar') < 0) out.push(`${n('escudoAlEmpezar')} 🛡️ al empezar tu turno`);
  if (m['teAtacanConVentaja'] === true) out.push('te atacan con ventaja');
  if (m['desventajaEnTodo'] === true) out.push('tiras todo con desventaja');
  if (m['desventajaEnHabilidades'] === true) out.push('tus habilidades, con desventaja');
  if (m['ventajaEnSalvaciones'] === true) out.push('ventaja en tus salvaciones');
  if (m['desventajaEnSalvaciones'] === true) out.push('desventaja en tus salvaciones');
  if (n('sumaALasSalvaciones') !== 0) {
    out.push(`${n('sumaALasSalvaciones') > 0 ? '+' : ''}${n('sumaALasSalvaciones')} a tus salvaciones`);
  }
  if (n('margenAlRecibir') !== 0) out.push(`margen ${n('margenAlRecibir')} cuando te atacan`);
  if (n('margenAlAtacar') !== 0) out.push(`margen +${n('margenAlAtacar')} cuando atacas`);
  if (m['teCortaLaAccion'] === true) out.push('te corta la acción');
  return out;
}

/** Todo lo que declara una condición, en frases: lo suyo y sus efectos. Vacío: la resuelve la mesa. */
export function condicionEnPalabras(condicion: Datos): string[] {
  return [...mecanicaEnPalabras(condicion['mecanica']), ...lista(condicion['efecto']).map(enPalabras)];
}
