// Las recetas del editor de efectos de la app (ability_effect_editor.dart),
// para declarar desde la web lo que hace una creación en el motor.
//
// Los campos, sus opciones y los ejemplos llegan como datos del exportador
// (effect-recipes.json). Lo que cada receta construye con esos datos está
// aquí a mano, igual que su `construye` en la app, y las pruebas lo comparan
// con casos que el exportador saca del propio código de la app: si la app
// cambia una receta y esto no, las pruebas fallan.

export type Json = Record<string, any>;

export type TipoDeCampo = 'entero' | 'texto' | 'opcion' | 'interruptor' | 'efectos';

export interface OpcionDeCampo {
  etiqueta: string;
  valor: unknown;
}

export interface CampoDeReceta {
  clave: string;
  etiqueta: string;
  tipo: TipoDeCampo;
  opciones?: OpcionDeCampo[];
  porDefecto: unknown;
  ayuda?: string;
}

export interface Receta {
  nombre: string;
  ayuda: string;
  grupo: string;
  campos: CampoDeReceta[];
}

export interface Plantilla {
  nombre: string;
  ayuda: string;
  pasos: { receta: string; valores: Json }[];
}

export interface DatosDeRecetas {
  grupos: { clave: string; titulo: string; ayuda: string }[];
  recetas: Receta[];
  plantillas: Plantilla[];
}

// ── Lo que cada receta construye ─────────────────────────────────────────

const ent = (v: unknown): number | null => (typeof v === 'number' && Number.isInteger(v) ? v : null);
const txt = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const dentro = (v: unknown): Json[] => (Array.isArray(v) ? v : []);
/** Un valor de una lista de opciones (un enum en la app): vale si es un texto. */
const opc = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);

/** Quita lo que no se escribe: null, undefined y false. Igual que los `if` de efectoAJson. */
function limpio(j: Json): Json {
  return Object.fromEntries(Object.entries(j).filter(([, v]) => v !== null && v !== undefined && v !== false));
}

/**
 * El efecto que da la receta con esos datos, como lo escribe la app
 * (efectoAJson), o null si faltan datos: antes no añadir nada que añadir
 * medio efecto.
 */
export function construir(receta: string, d: Json): Json | null {
  switch (receta) {
    case 'Daño': {
      const amount = ent(d['amount']);
      const die = ent(d['die']);
      if (amount == null || amount <= 0 || die == null) return null;
      const element = opc(d['element']) ?? 'neutral';
      return limpio({
        tipo: 'Damage', amount, die, element: element === 'neutral' ? null : element, autoHit: d['autoHit'] === true,
      });
    }
    case 'Condición al objetivo': {
      const name = txt(d['name']);
      if (!name) return null;
      return limpio({ tipo: 'AppliesCondition', name, turns: ent(d['turns']), onDamage: d['onDamage'] === true });
    }
    case 'Condición a ti': {
      const name = txt(d['name']);
      if (!name) return null;
      return limpio({ tipo: 'AppliesCondition', name, turns: ent(d['turns']), toSelf: true });
    }
    case 'Escudo': {
      const cuanto = ent(d['cuanto']);
      if (cuanto == null || cuanto <= 0) return null;
      switch (txt(d['aQuien'])) {
        case 'tuyos': return { tipo: 'GanaEscudo', cuanto, paraAliados: true };
        case 'objetivo': return { tipo: 'GanaEscudo', cuanto, aQuien: 'elObjetivo' };
        default: return { tipo: 'GanaEscudo', cuanto };
      }
    }
    case 'Curar o recuperar': {
      const recurso = opc(d['recurso']) ?? 'vida';
      const deRecurso = recurso === 'vida' ? null : recurso;
      if (d['todo'] === true) return limpio({ tipo: 'Recupera', amount: 0, recurso: deRecurso, todo: true });
      const amount = ent(d['amount']);
      if (amount == null || amount <= 0) return null;
      return limpio({ tipo: 'Recupera', amount, recurso: deRecurso });
    }
    case 'Alcance': {
      const pies = ent(d['pies']);
      if (pies == null || pies <= 0) return null;
      const forma = opc(d['forma']) ?? 'objetivo';
      return limpio({
        tipo: 'Alcance', pies, forma: forma === 'objetivo' ? null : forma,
        incluyeAliados: d['incluyeAliados'] === true, radio: ent(d['radio']),
        seApuntaAUnAliado: d['seApuntaAUnAliado'] === true,
      });
    }
    case 'Salvación': {
      const cual = opc(d['cual']);
      if (!cual) return null;
      return limpio({ tipo: 'Salvacion', cual, mitadSiSalva: d['mitadSiSalva'] === true });
    }
    case 'Mejora': {
      const dadoExtra = ent(d['dadoExtra']);
      const elementoExtra = opc(d['elementoExtra']) ?? 'neutral';
      const tuAtributo = txt(d['sumaAlAtaqueTuAtributo']) || null;
      const m = {
        sumaAlAtaque: ent(d['sumaAlAtaque']),
        sumaAlDano: ent(d['sumaAlDano']),
        sumaDa: ent(d['sumaDa']),
        sumaAlMovimiento: ent(d['sumaAlMovimiento']),
        dadoExtra,
        subeElDado: ent(d['subeElDado']),
      };
      const multiplica = ent(d['multiplicaElDano']);
      const comoElArma = d['dadoExtraComoElArma'] === true;
      // Una mejora que no cambia ningún número no está mejorando nada.
      const cambiaAlgo = Object.values(m).some((n) => (n ?? 0) !== 0)
        || (multiplica ?? 1) !== 1 || comoElArma || tuAtributo != null;
      if (!cambiaAlgo) return null;
      return limpio({
        tipo: 'MejoraAtaque',
        aQuien: opc(d['aQuien']) ?? 'quienLaUsa',
        ...m,
        carasExtra: (dadoExtra ?? 0) > 0 ? ent(d['carasExtra']) : null,
        elementoExtra: elementoExtra === 'neutral' ? null : elementoExtra,
        sumaAlAtaqueTuAtributo: tuAtributo,
        multiplicaElDano: multiplica,
        dadoExtraComoElArma: comoElArma,
        turnos: ent(d['turnos']),
        soloCon: opc(d['soloCon']),
        hastaQueAcierte: d['hastaQueAcierte'] === true,
      });
    }
    case 'Mover al objetivo': {
      const pies = ent(d['pies']);
      const hacia = opc(d['hacia']);
      if (pies == null || pies <= 0 || !hacia) return null;
      return { tipo: 'MueveAlObjetivo', pies, hacia };
    }
    case 'Te desplazas': {
      const pies = ent(d['pies']);
      const hasta = opc(d['hasta']);
      if (pies == null && hasta == null) return null;
      return limpio({ tipo: 'TeDesplazas', pies, hasta });
    }
    case 'Invocación': {
      const name = txt(d['name']);
      if (!name) return null;
      const attacks = ent(d['attacks']) ?? 1;
      return limpio({
        tipo: 'Summons', name, health: ent(d['health']) ?? 1, da: ent(d['da']) ?? 10, die: ent(d['die']),
        attacks: attacks === 1 ? null : attacks,
      });
    }
    case 'Cuando pase algo': {
      const cuando = opc(d['cuando']);
      const hace = dentro(d['hace']);
      if (!cuando || !hace.length) return null;
      return limpio({
        tipo: 'Disparador', cuando, hace,
        repite: d['repite'] === true,
        hastaElFinalDelCombate: d['hastaElFinalDelCombate'] === true,
        contra: opc(d['contra']),
        esReaccion: d['esReaccion'] === true,
        conQue: opc(d['conQue']),
        unaVezPor: opc(d['unaVezPor']),
      });
    }
    case 'Ventaja o desventaja': {
      const mode = opc(d['modo']);
      if (!mode) return null;
      const roll = (incoming: boolean) =>
        limpio({ mode, incoming, uses: ent(d['uses']), turnsLeft: ent(d['turnsLeft']) });
      switch (txt(d['para'])) {
        case 'tuya': return { tipo: 'LeavesPending', roll: roll(false), toSelf: true };
        case 'objetivo': return { tipo: 'LeavesPending', roll: roll(false) };
        case 'contraTi': return { tipo: 'LeavesPending', roll: roll(true), toSelf: true };
        default: return { tipo: 'RollWith', mode };
      }
    }
    case 'Contra el escudo': {
      const loAtraviesa = d['loAtraviesa'] === true;
      const multiplica = ent(d['multiplica']) ?? 1;
      if (!loAtraviesa && multiplica === 1) return null;
      return limpio({ tipo: 'ContraEscudo', loAtraviesa, multiplica: multiplica === 1 ? null : multiplica });
    }
    case 'Requisito': {
      const condition = txt(d['condition']);
      return condition ? { tipo: 'Requires', condition } : null;
    }
    case 'Coste de más': {
      const vida = ent(d['vida']) ?? 0;
      const escudo = ent(d['escudo']) ?? 0;
      if (vida <= 0 && escudo <= 0) return null;
      return limpio({
        tipo: 'Cuesta', vida: vida || null, escudo: escudo || null, deTuInvocacion: d['deTuInvocacion'] === true,
      });
    }
    case 'Suma a una tirada': {
      const que = txt(d['que']);
      if (!que) return null;
      const tuAtributo = txt(d['tuAtributo']);
      if (tuAtributo) return { tipo: 'SumaALaTirada', que, tuAtributo };
      const cuanto = ent(d['cuanto']);
      if (cuanto == null || cuanto === 0) return null;
      return limpio({ tipo: 'SumaALaTirada', que, cuanto: cuanto === 1 ? null : cuanto });
    }
    case 'Cómo tiras': {
      const que = txt(d['que']);
      const modo = opc(d['modo']);
      return que && modo ? { tipo: 'ComoTiras', que, modo } : null;
    }
    case 'Inmunidad': {
      const name = txt(d['name']);
      return name ? { tipo: 'Inmune', condiciones: [name] } : null;
    }
    case 'Ventaja contra una condición': {
      const name = txt(d['name']);
      return name ? { tipo: 'VentajaEnSalvacion', contra: [name] } : null;
    }
    case 'Te duele menos': {
      const cuanto = ent(d['cuanto']);
      if (cuanto == null || cuanto <= 0) return null;
      const minimo = ent(d['minimo']) ?? 0;
      return limpio({
        tipo: 'ReduceElDano', cuanto, minimo: minimo || null, element: opc(d['element']),
        unaVezPor: opc(d['unaVezPor']), soloFisico: d['soloFisico'] === true,
      });
    }
    case 'Este golpe hace más daño': {
      const veces = ent(d['veces']) ?? 2;
      return limpio({ tipo: 'MultiplicaEsteGolpe', veces: veces === 2 ? null : veces });
    }
    case 'Pierde todo su 🛡️': return { tipo: 'PierdeTodoSuEscudo' };
    case 'Mata en el acto': return { tipo: 'MataAlInstante' };
    case 'Caes inconsciente': return { tipo: 'CaesInconsciente' };
    case 'Nadie se cura a tu lado': {
      const pies = ent(d['pies']) ?? 5;
      return limpio({ tipo: 'NadieSeCuraCerca', pies: pies === 5 ? null : pies });
    }
    case 'Estorbas sus salvaciones': {
      const name = txt(d['name']);
      if (!name) return null;
      const pies = ent(d['pies']) ?? 5;
      return limpio({ tipo: 'DesventajaCercaContra', contra: [name], pies: pies === 5 ? null : pies });
    }
    case 'Tope de ❤️ por golpe': {
      const corazones = ent(d['corazones']);
      return corazones == null || corazones < 1 ? null : { tipo: 'TopeDeVidaPorGolpe', corazones };
    }
    case 'Tope de daño por golpe': {
      const cuanto = ent(d['cuanto']);
      return cuanto == null || cuanto < 1 ? null : { tipo: 'TopeDeDanoPorGolpe', cuanto };
    }
    case 'Protege tu último ❤️': return { tipo: 'ProtegeTuUltimoCorazon' };
    case 'Se usa como habilidad': {
      const hace = dentro(d['hace']);
      if (!hace.length) return null;
      return limpio({
        tipo: 'SeUsa',
        acciones: ent(d['acciones']) || null,
        energia: ent(d['energia']) || null,
        mana: ent(d['mana']) || null,
        unaVezAlDia: d['unaVezAlDia'] === true,
        hace,
      });
    }
    case 'Vuelves de caer': {
      const vida = ent(d['vida']);
      if (vida == null || vida < 1) return null;
      const dano = ent(d['dano']) ?? 0;
      return {
        tipo: 'VuelvesDeCaer',
        ...(vida !== 1 ? { vida } : {}),
        ...(dano !== 1 ? { dano } : {}),
        ...(ent(d['siSacas']) != null ? { siSacas: ent(d['siSacas']) } : {}),
        ...(d['unaVezAlDia'] === false ? { unaVezAlDia: false } : {}),
      };
    }
    case 'Puede no gastar 💧': {
      const desde = ent(d['desde']);
      if (desde == null || desde < 1 || desde > 20) return null;
      return limpio({ tipo: 'PuedesNoGastarMana', desde: desde === 11 ? null : desde });
    }
    case 'Ganas 🟢': {
      const cuantas = ent(d['cuantas']);
      if (cuantas == null || cuantas < 1) return null;
      return limpio({ tipo: 'GanasAcciones', cuantas: cuantas === 1 ? null : cuantas });
    }
    case 'Resistencia a un elemento': {
      const element = opc(d['element']);
      const cuanto = ent(d['cuanto']);
      if (!element || cuanto == null || cuanto <= 0) return null;
      return limpio({
        tipo: 'GanaResistencia', element, cuanto: cuanto === 1 ? null : cuanto, turnos: ent(d['turnos']),
        paraAliados: d['paraAliados'] === true,
      });
    }
    case 'A mano': {
      const porQue = txt(d['porQue']);
      return porQue ? { tipo: 'Manual', porQue } : null;
    }
    default:
      return null;
  }
}

// ── Editar lo ya declarado ───────────────────────────────────────────────

const o = (v: unknown, def: unknown = null) => (v === undefined || v === null ? def : v);

/** Los datos del formulario que dieron [e], con su receta: lo contrario de construir (_leer en la app). */
function leer(e: Json): { receta: string; valores: Json } | null {
  const sola = (l: unknown) => (Array.isArray(l) && l.length === 1 ? l[0] : undefined);
  switch (e['tipo']) {
    case 'Damage':
      return { receta: 'Daño', valores: { amount: e['amount'], die: e['die'], element: o(e['element'], 'neutral'), autoHit: !!e['autoHit'] } };
    case 'AppliesCondition':
      return e['toSelf']
        ? { receta: 'Condición a ti', valores: { name: e['name'], turns: o(e['turns']) } }
        : { receta: 'Condición al objetivo', valores: { name: e['name'], turns: o(e['turns']), onDamage: !!e['onDamage'] } };
    case 'GanaEscudo':
      return {
        receta: 'Escudo',
        valores: { cuanto: e['cuanto'], aQuien: e['paraAliados'] ? 'tuyos' : e['aQuien'] === 'elObjetivo' ? 'objetivo' : 'yo' },
      };
    case 'Recupera':
      return {
        receta: 'Curar o recuperar',
        valores: { amount: e['todo'] ? 1 : e['amount'], recurso: o(e['recurso'], 'vida'), todo: !!e['todo'] },
      };
    case 'Alcance':
      return {
        receta: 'Alcance',
        valores: {
          pies: e['pies'], forma: o(e['forma'], 'objetivo'), radio: o(e['radio']),
          incluyeAliados: !!e['incluyeAliados'], seApuntaAUnAliado: !!e['seApuntaAUnAliado'],
        },
      };
    case 'Salvacion':
      return { receta: 'Salvación', valores: { cual: e['cual'], mitadSiSalva: !!e['mitadSiSalva'] } };
    case 'MejoraAtaque':
      return {
        receta: 'Mejora',
        valores: {
          aQuien: e['aQuien'], sumaAlAtaque: o(e['sumaAlAtaque']), sumaAlDano: o(e['sumaAlDano']), sumaDa: o(e['sumaDa']),
          sumaAlMovimiento: o(e['sumaAlMovimiento']), dadoExtra: o(e['dadoExtra']), carasExtra: o(e['carasExtra'], 6),
          elementoExtra: o(e['elementoExtra'], 'neutral'), dadoExtraComoElArma: !!e['dadoExtraComoElArma'],
          subeElDado: o(e['subeElDado']), sumaAlAtaqueTuAtributo: o(e['sumaAlAtaqueTuAtributo']),
          multiplicaElDano: o(e['multiplicaElDano']), turnos: o(e['turnos']), hastaQueAcierte: !!e['hastaQueAcierte'],
          soloCon: o(e['soloCon']),
        },
      };
    case 'MueveAlObjetivo':
      return { receta: 'Mover al objetivo', valores: { pies: e['pies'], hacia: e['hacia'] } };
    case 'TeDesplazas':
      return { receta: 'Te desplazas', valores: { pies: o(e['pies']), hasta: o(e['hasta']) } };
    case 'Summons':
      return {
        receta: 'Invocación',
        valores: { name: e['name'], health: e['health'], da: e['da'], die: o(e['die']), attacks: o(e['attacks'], 1) },
      };
    case 'Disparador':
      return {
        receta: 'Cuando pase algo',
        valores: {
          cuando: e['cuando'], hace: o(e['hace'], []), repite: !!e['repite'],
          hastaElFinalDelCombate: !!e['hastaElFinalDelCombate'], esReaccion: !!e['esReaccion'],
          unaVezPor: o(e['unaVezPor']), contra: o(e['contra']), conQue: o(e['conQue']),
        },
      };
    case 'RollWith':
      return { receta: 'Ventaja o desventaja', valores: { modo: e['mode'], para: 'esta' } };
    case 'LeavesPending': {
      const r = e['roll'] ?? {};
      return {
        receta: 'Ventaja o desventaja',
        valores: {
          modo: r['mode'], para: !e['toSelf'] ? 'objetivo' : r['incoming'] ? 'contraTi' : 'tuya',
          uses: o(r['uses']), turnsLeft: o(r['turnsLeft']),
        },
      };
    }
    case 'ContraEscudo':
      return { receta: 'Contra el escudo', valores: { loAtraviesa: !!e['loAtraviesa'], multiplica: o(e['multiplica'], 1) } };
    case 'Requires':
      return { receta: 'Requisito', valores: { condition: e['condition'] } };
    case 'Cuesta':
      return {
        receta: 'Coste de más',
        valores: { vida: o(e['vida'], 0), escudo: o(e['escudo'], 0), deTuInvocacion: !!e['deTuInvocacion'] },
      };
    case 'SumaALaTirada':
      return { receta: 'Suma a una tirada', valores: { que: e['que'], cuanto: o(e['cuanto'], 1), tuAtributo: o(e['tuAtributo']) } };
    case 'ComoTiras':
      return { receta: 'Cómo tiras', valores: { que: e['que'], modo: e['modo'] } };
    case 'Inmune':
      return sola(e['condiciones']) === undefined ? null : { receta: 'Inmunidad', valores: { name: sola(e['condiciones']) } };
    case 'VentajaEnSalvacion':
      return sola(e['contra']) === undefined ? null
        : { receta: 'Ventaja contra una condición', valores: { name: sola(e['contra']) } };
    case 'ReduceElDano':
      return {
        receta: 'Te duele menos',
        valores: {
          cuanto: e['cuanto'], minimo: o(e['minimo'], 0), element: o(e['element']), unaVezPor: o(e['unaVezPor']),
          soloFisico: !!e['soloFisico'],
        },
      };
    case 'MultiplicaEsteGolpe':
      return { receta: 'Este golpe hace más daño', valores: { veces: o(e['veces'], 2) } };
    case 'PierdeTodoSuEscudo': return { receta: 'Pierde todo su 🛡️', valores: {} };
    case 'MataAlInstante': return { receta: 'Mata en el acto', valores: {} };
    case 'CaesInconsciente': return { receta: 'Caes inconsciente', valores: {} };
    case 'NadieSeCuraCerca':
      return { receta: 'Nadie se cura a tu lado', valores: { pies: o(e['pies'], 5) } };
    case 'DesventajaCercaContra':
      return sola(e['contra']) === undefined ? null
        : { receta: 'Estorbas sus salvaciones', valores: { name: sola(e['contra']), pies: o(e['pies'], 5) } };
    case 'TopeDeVidaPorGolpe':
      return { receta: 'Tope de ❤️ por golpe', valores: { corazones: e['corazones'] } };
    case 'TopeDeDanoPorGolpe':
      return { receta: 'Tope de daño por golpe', valores: { cuanto: e['cuanto'] } };
    case 'ProtegeTuUltimoCorazon': return { receta: 'Protege tu último ❤️', valores: {} };
    case 'SeUsa':
      return {
        receta: 'Se usa como habilidad',
        valores: {
          acciones: o(e['acciones'], 0), energia: o(e['energia'], 0), mana: o(e['mana'], 0),
          unaVezAlDia: !!e['unaVezAlDia'], hace: o(e['hace'], []),
        },
      };
    case 'VuelvesDeCaer':
      return {
        receta: 'Vuelves de caer',
        valores: { vida: o(e['vida'], 1), dano: o(e['dano'], 1), siSacas: o(e['siSacas']), unaVezAlDia: e['unaVezAlDia'] !== false },
      };
    case 'PuedesNoGastarMana':
      return { receta: 'Puede no gastar 💧', valores: { desde: o(e['desde'], 11) } };
    case 'GanasAcciones':
      return { receta: 'Ganas 🟢', valores: { cuantas: o(e['cuantas'], 1) } };
    case 'GanaResistencia':
      return {
        receta: 'Resistencia a un elemento',
        valores: { element: e['element'], cuanto: o(e['cuanto'], 1), turnos: o(e['turnos']), paraAliados: !!e['paraAliados'] },
      };
    case 'Manual':
      return { receta: 'A mano', valores: { porQue: e['porQue'] } };
    default:
      return null;
  }
}

/** El mismo JSON, sin importar el orden de las claves. */
export function mismoJson(a: unknown, b: unknown): boolean {
  const ordena = (v: unknown): unknown =>
    Array.isArray(v) ? v.map(ordena)
      : v && typeof v === 'object'
        ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordena((v as Json)[k])]))
        : v;
  return JSON.stringify(ordena(a)) === JSON.stringify(ordena(b));
}

/** Los valores con que arranca el formulario de una receta. */
export function porDefectoDe(receta: Receta): Json {
  return Object.fromEntries(receta.campos.map((c) => [c.clave, c.porDefecto ?? null]));
}

/**
 * La receta y los datos con que se edita [efecto], o null si no se puede
 * editar en el formulario sin perder nada: solo vale si con esos datos la
 * receta vuelve a dar exactamente el mismo efecto (_paraEditar en la app).
 */
export function paraEditar(efecto: Json, recetas: Receta[]): { receta: Receta; valores: Json } | null {
  const leido = leer(efecto);
  if (!leido) return null;
  const receta = recetas.find((r) => r.nombre === leido.receta);
  if (!receta) return null;
  const valores = { ...porDefectoDe(receta), ...leido.valores };
  const otraVez = construir(receta.nombre, valores);
  return otraVez && mismoJson(otraVez, efecto) ? { receta, valores } : null;
}
