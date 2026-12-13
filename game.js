// Motor del juego: datos, valoraciones, divisiones, copa, simulación, fichajes,
// finanzas, sponsors, estadio, cuerpo técnico e inferiores.
// Todo el dinero se maneja en miles de euros (k€).
(function () {
  'use strict';

  const SAVE_KEY = 'manager-lpf-save-v2';
  const SAVE_VERSION = 2;
  const START_SEASON = 2027;
  const RELEGATED = 2; // descienden de Primera / ascienden de la Nacional
  const CUP_SIZE = 64;
  const CUP_ROUND_NAMES = ['32avos de final', '16avos de final', 'Octavos de final', 'Cuartos de final', 'Semifinal', 'Final'];
  const CUP_PRIZES = [60, 120, 250, 500, 1000, 2500]; // por ganar cada ronda

  // ---------- Utilidades ----------
  const rand = (a, b) => a + Math.random() * (b - a);
  const randInt = (a, b) => Math.floor(rand(a, b + 1));
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = (arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0) / 4294967295;
  }
  function poisson(lambda) { const L = Math.exp(-lambda); let k = 0, p = 1; do { k++; p *= Math.random(); } while (p > L); return k - 1; }
  function weightedPick(items, weightFn) {
    const ws = items.map(weightFn); const total = ws.reduce((s, w) => s + w, 0);
    if (total <= 0) return pick(items);
    let r = Math.random() * total;
    for (let i = 0; i < items.length; i++) { r -= ws[i]; if (r <= 0) return items[i]; }
    return items[items.length - 1];
  }

  // ---------- Posiciones y formaciones ----------
  const POS_NAMES = { GK: 'Arquero', CB: 'Defensor central', LB: 'Lateral izquierdo', RB: 'Lateral derecho', DM: 'Volante central', CM: 'Mediocampista', LM: 'Volante izquierdo', RM: 'Volante derecho', AM: 'Enganche', LW: 'Extremo izquierdo', RW: 'Extremo derecho', SS: 'Media punta', ST: 'Centrodelantero' };
  const POS_SHORT = { GK: 'ARQ', CB: 'DFC', LB: 'LI', RB: 'LD', DM: 'MCD', CM: 'MC', LM: 'MI', RM: 'MD', AM: 'MCO', LW: 'EI', RW: 'ED', SS: 'SD', ST: 'DC' };
  const POS_GROUP = { GK: 'ARQ', CB: 'DEF', LB: 'DEF', RB: 'DEF', DM: 'MED', CM: 'MED', LM: 'MED', RM: 'MED', AM: 'MED', LW: 'DEL', RW: 'DEL', SS: 'DEL', ST: 'DEL' };
  const POS_ORDER = ['GK', 'RB', 'CB', 'LB', 'DM', 'CM', 'RM', 'LM', 'AM', 'RW', 'LW', 'SS', 'ST'];
  const COMPAT = {
    GK: [], CB: ['DM', 'RB', 'LB'], LB: ['LM', 'LW', 'CB'], RB: ['RM', 'RW', 'CB'], DM: ['CM', 'CB'], CM: ['DM', 'AM', 'LM', 'RM'],
    LM: ['LW', 'CM', 'LB'], RM: ['RW', 'CM', 'RB'], AM: ['CM', 'SS', 'LW', 'RW'], LW: ['LM', 'RW', 'SS', 'AM'], RW: ['RM', 'LW', 'SS', 'AM'], SS: ['AM', 'ST', 'LW', 'RW'], ST: ['SS'],
  };
  const SLOT_W = { GK: [0, 0], CB: [0.1, 1], LB: [0.35, 0.75], RB: [0.35, 0.75], DM: [0.3, 0.75], CM: [0.55, 0.5], LM: [0.65, 0.35], RM: [0.65, 0.35], AM: [0.85, 0.2], LW: [0.9, 0.15], RW: [0.9, 0.15], SS: [0.95, 0.1], ST: [1, 0.05] };
  const FORMATIONS = {
    '4-3-3':       ['GK', 'RB', 'CB', 'CB', 'LB', 'DM', 'CM', 'CM', 'RW', 'ST', 'LW'],
    '4-4-2':       ['GK', 'RB', 'CB', 'CB', 'LB', 'RM', 'CM', 'CM', 'LM', 'ST', 'ST'],
    '4-2-3-1':     ['GK', 'RB', 'CB', 'CB', 'LB', 'DM', 'DM', 'RW', 'AM', 'LW', 'ST'],
    '4-4-2 rombo': ['GK', 'RB', 'CB', 'CB', 'LB', 'DM', 'CM', 'CM', 'AM', 'ST', 'ST'],
    '3-5-2':       ['GK', 'CB', 'CB', 'CB', 'RM', 'CM', 'DM', 'CM', 'LM', 'ST', 'ST'],
    '5-3-2':       ['GK', 'RB', 'CB', 'CB', 'CB', 'LB', 'CM', 'DM', 'CM', 'ST', 'ST'],
    '4-1-4-1':     ['GK', 'RB', 'CB', 'CB', 'LB', 'DM', 'RM', 'CM', 'CM', 'LM', 'ST'],
  };
  const FORMATION_XY = {
    '4-3-3':       [[50, 92], [85, 72], [62, 76], [38, 76], [15, 72], [50, 58], [68, 48], [32, 48], [82, 24], [50, 16], [18, 24]],
    '4-4-2':       [[50, 92], [85, 72], [62, 76], [38, 76], [15, 72], [85, 46], [60, 50], [40, 50], [15, 46], [60, 18], [40, 18]],
    '4-2-3-1':     [[50, 92], [85, 72], [62, 76], [38, 76], [15, 72], [62, 58], [38, 58], [82, 34], [50, 36], [18, 34], [50, 14]],
    '4-4-2 rombo': [[50, 92], [85, 72], [62, 76], [38, 76], [15, 72], [50, 60], [70, 48], [30, 48], [50, 34], [62, 16], [38, 16]],
    '3-5-2':       [[50, 92], [72, 76], [50, 78], [28, 76], [88, 46], [68, 48], [50, 58], [32, 48], [12, 46], [60, 18], [40, 18]],
    '5-3-2':       [[50, 92], [90, 66], [70, 76], [50, 78], [30, 76], [10, 66], [70, 48], [50, 56], [30, 48], [60, 18], [40, 18]],
    '4-1-4-1':     [[50, 92], [85, 72], [62, 76], [38, 76], [15, 72], [50, 60], [85, 40], [62, 44], [38, 44], [15, 40], [50, 15]],
  };
  const MENTALITY = { defensiva: [0.92, 1.07], equilibrada: [1, 1], ofensiva: [1.08, 0.93] };

  function fitFactor(playerPos, slotPos) {
    if (playerPos === slotPos) return 1;
    if (playerPos === 'GK' || slotPos === 'GK') return 0.35;
    if (COMPAT[playerPos] && COMPAT[playerPos].includes(slotPos)) return 0.93;
    if (POS_GROUP[playerPos] === POS_GROUP[slotPos]) return 0.85;
    return 0.72;
  }

  // ---------- Cuerpo técnico ----------
  const STAFF_ROLES = {
    entrenador: { name: 'Ayudante de campo', desc: 'Entrena al plantel: los jugadores jóvenes progresan durante la temporada y los veteranos declinan más lento.' },
    preparador: { name: 'Preparador físico', desc: 'Mejora la recuperación física entre fechas y reduce el cansancio.' },
    medico: { name: 'Médico', desc: 'Menos lesiones y recuperaciones más rápidas.' },
    ojeador: { name: 'Jefe de scouting', desc: 'Muestra con más precisión el potencial de los jugadores de otros clubes y abarata los fichajes.' },
  };
  const STAFF_WAGE = [0, 4, 10, 22, 40, 65]; // por fecha, según nivel
  const staffHireFee = (lvl) => STAFF_WAGE[lvl] * 12;
  const ACADEMY_COST = [0, 0, 1200, 3000, 6500, 12000]; // inversión para llegar a cada nivel
  const ACADEMY_UPKEEP = [0, 4, 10, 20, 35, 55];
  // ---------- Estadio (constantes) ----------
  const MAX_CAPACITY = 100000;
  const STANDS = {
    oeste: { name: 'Platea Oeste', type: 'platea', share: 0.32, step: 4000 },
    este: { name: 'Platea Este', type: 'platea', share: 0.28, step: 4000 },
    norte: { name: 'Cabecera Norte', type: 'cabecera', share: 0.2, step: 3000 },
    sur: { name: 'Cabecera Sur', type: 'cabecera', share: 0.2, step: 3000 },
  };
  const STAND_MAX_LEVEL = 6;
  // Cada mejora tiene niveles; "req" devuelve el motivo por el que todavía no se puede hacer (o null).
  const roofs = (st) => Object.values(st.stands).filter((s) => s.roof).length;
  const FACILITIES = {
    palcos: { name: 'Palcos VIP', max: 3, labels: ['Sin palcos', 'Palcos', 'Palcos premium', 'Sector VIP completo'], cost: [0, 1500, 3500, 7000], weeks: [0, 8, 10, 12],
      desc: 'Ingresos extra en cada partido de local.',
      req: (st, l) => (l === 1 && !st.stands.oeste.roof ? 'Requiere techar la Platea Oeste' : l === 2 && st.stands.oeste.level < 3 ? 'Requiere la Platea Oeste en nivel 3' : l === 3 && !(st.stands.oeste.roof && st.stands.este.roof) ? 'Requiere las dos plateas techadas' : null) },
    cesped: { name: 'Campo de juego', max: 3, labels: ['', 'Césped natural', 'Césped mejorado', 'Césped híbrido'], cost: [0, 0, 800, 2500], weeks: [0, 0, 4, 6],
      desc: 'Menos lesiones en los partidos de local.',
      req: (st, l) => (l === 3 && st.facilities.iluminacion < 2 ? 'Requiere iluminación LED (para las lámparas de crecimiento)' : null) },
    iluminacion: { name: 'Iluminación', max: 3, labels: ['', 'Básica', 'LED', 'LED para transmisión'], cost: [0, 0, 1200, 3000], weeks: [0, 0, 5, 7],
      desc: 'Partidos nocturnos televisados: más ingresos por TV.',
      req: (st, l) => (l === 3 && roofs(st) < 2 ? 'Requiere al menos 2 tribunas techadas' : null) },
    accesos: { name: 'Accesos y estacionamiento', max: 3, labels: ['Básicos', 'Mejorados', 'Modernos', 'Estacionamiento propio'], cost: [0, 600, 1500, 3000], weeks: [0, 4, 6, 8],
      desc: 'Va más gente a la cancha.', req: () => null },
    tienda: { name: 'Tienda oficial', max: 3, labels: ['Sin tienda', 'Local chico', 'Tienda grande', 'Megastore'], cost: [0, 500, 1500, 4000], weeks: [0, 3, 5, 7],
      desc: 'Ingresos semanales por venta de camisetas y merchandising.',
      req: (st, l) => (l >= 2 && st.facilities.accesos < 1 ? 'Requiere mejorar los accesos' : null) },
    museo: { name: 'Museo del club', max: 1, labels: ['Sin museo', 'Museo'], cost: [0, 2000], weeks: [0, 10],
      desc: 'Ingresos semanales y más prestigio (reputación) cada temporada.',
      req: (st) => (st.facilities.tienda < 2 ? 'Requiere una tienda grande' : null) },
  };
  const PALCOS_INCOME = [0, 40, 110, 240]; // por partido de local, para un club de reputación 70

  // ---------- Sponsors ----------
  const BRANDS = ['Pampa Seguros', 'Banco del Litoral', 'Cervecería Andina', 'Yerba Tres Ríos', 'Aerolíneas Patagonia', 'Telefónica Sur', 'Lácteos La Serena', 'Petrolera Austral', 'Supermercados Del Plata', 'Autos Cóndor', 'Mate Cocido Rex', 'BilleteraYa', 'Constructora Río Bravo', 'Vinos Altamira', 'TodoFútbol Apuestas', 'Neumáticos Ruta 40', 'Hotel Cumbres', 'Gaseosas Nevada', 'Energía Litoral', 'FinanZas Fintech'];
  const STADIUM_BRANDS = ['Arena', 'Park', 'Stadium', 'Coliseo'];

  // ---------- Valoraciones ----------
  function ratingFromValue(valueK, age, name, div) {
    const v = Math.max(valueK, div === 2 ? 10 : 20);
    let ovr = 63 + 9 * Math.log10(v / 500);
    if (age > 30) ovr += Math.min(8, (age - 30) * 1.3);
    if (age < 21) ovr -= (21 - age) * 0.8;
    if (div === 2) ovr += 4; // la Nacional tiene valores de mercado bajos para su nivel real
    ovr += (hash(name) - 0.5) * 4;
    ovr = Math.round(clamp(ovr, 42, 88));
    const growth = Math.max(0, 25 - age) * (1.6 + hash(name + 'p') * 1.6);
    const pot = Math.round(clamp(ovr + growth, ovr, 92));
    return { ovr, pot };
  }
  function valueFromRating(ovr, pot, age) {
    const base = 450 * Math.pow(10, (ovr - 63) / 9);
    const ageF = age <= 20 ? 1.7 : age <= 23 ? 1.4 : age <= 27 ? 1.0 : age <= 30 ? 0.75 : age <= 33 ? 0.45 : 0.2;
    const potF = 1 + Math.max(0, pot - ovr) / 40;
    return Math.max(10, Math.round(base * ageF * potF / 5) * 5);
  }
  function wageFromValue(valueK, ovr) {
    return Math.max(1.5, Math.round((valueK * 0.0035 + Math.pow(Math.max(ovr - 50, 0), 2) * 0.02) * 10) / 10);
  }

  const FIRST = ['Thiago', 'Bautista', 'Benjamín', 'Mateo', 'Valentín', 'Santino', 'Joaquín', 'Lautaro', 'Tomás', 'Franco', 'Facundo', 'Agustín', 'Bruno', 'Ian', 'Gael', 'Felipe', 'Nicolás', 'Juan Cruz', 'Lisandro', 'Dylan', 'Máximo', 'Lucas', 'Ramiro', 'Gonzalo', 'Emiliano', 'Julián', 'Ciro', 'Tiziano', 'Alejo', 'Kevin', 'Enzo', 'Lionel', 'Matías', 'Santiago', 'Ezequiel'];
  const LAST = ['González', 'Rodríguez', 'Gómez', 'Fernández', 'López', 'Díaz', 'Martínez', 'Pérez', 'Romero', 'Sosa', 'Álvarez', 'Torres', 'Ruiz', 'Ramírez', 'Flores', 'Acosta', 'Benítez', 'Medina', 'Herrera', 'Aguirre', 'Giménez', 'Molina', 'Castro', 'Ortiz', 'Silva', 'Ledesma', 'Vega', 'Ríos', 'Peralta', 'Domínguez', 'Quiroga', 'Cabrera', 'Godoy', 'Ferreyra', 'Juárez', 'Paz', 'Correa', 'Villalba', 'Ojeda', 'Maldonado'];

  // ---------- Estado ----------
  let S = null;
  const G = {};
  const clubData = (id) => window.CLUBS_DATA.find((c) => c.id === id);
  G.clubData = clubData;
  G.clubName = (id) => (id === 'libre' ? 'Libre' : (clubData(id) || { name: id }).name);

  function parsePlayers() {
    const out = {}; let club = null;
    for (const line of window.PLAYERS_RAW.split('\n')) {
      const l = line.trim(); if (!l || l.startsWith('//')) continue;
      if (l.startsWith('#')) { club = l.slice(1); out[club] = []; continue; }
      const [name, pos, age, nat, value] = l.split(';');
      if (!name || !pos) continue;
      out[club].push({ name, pos, age: +age || 25, nat: nat || 'Argentina', value: +value || 0 });
    }
    return out;
  }
  const emptyStats = () => ({ apps: 0, goals: 0, assists: 0, yellows: 0, reds: 0, ratingSum: 0, cupGoals: 0 });
  function makePlayer(id, p, clubId, div) {
    const { ovr, pot } = ratingFromValue(p.value, p.age, p.name, div);
    const value = p.value > 0 ? p.value : valueFromRating(ovr, pot, p.age);
    return { id, name: p.name, pos: p.pos, age: p.age, nat: p.nat, ovr, pot, value, wage: wageFromValue(value, ovr), club: clubId, fitness: 100, morale: 70, injury: 0, suspended: 0, forSale: false, stats: emptyStats(), yellowsAcc: 0 };
  }
  function generatePlayer(clubId, pos, ovrRange, potExtra, age) {
    const id = 'p' + S.nextPid++;
    const ovr = Math.round(clamp(rand(ovrRange[0], ovrRange[1]), 40, 75));
    const pot = Math.round(clamp(ovr + rand(potExtra[0], potExtra[1]), ovr, 92));
    const a = age || randInt(17, 19);
    const p = { id, name: `${pick(FIRST)} ${pick(LAST)}`, pos, age: a, nat: 'Argentina', ovr, pot, value: valueFromRating(ovr, pot, a), wage: 2, club: clubId, fitness: 100, morale: 70, injury: 0, suspended: 0, forSale: false, stats: emptyStats(), yellowsAcc: 0, youth: true };
    return p;
  }

  function defaultStaffLevel(rep) { return clamp(Math.round(rep / 22), 1, 5); }

  G.newGame = function (myClubId) {
    const raw = parsePlayers();
    S = { version: SAVE_VERSION, season: START_SEASON, week: 0, myClub: myClubId, nextPid: 1, players: {}, clubs: {}, divisions: { 1: [], 2: [] }, fixtures: {}, cup: null, news: [], offers: [], history: [], finance: [], titles: [], youthPool: [], sponsorOffers: [] };
    for (const c of window.CLUBS_DATA) {
      S.divisions[c.div].push(c.id);
      const ids = [];
      for (const p of raw[c.id] || []) { const id = 'p' + S.nextPid++; S.players[id] = makePlayer(id, p, c.id, c.div); ids.push(id); }
      // Plantel mínimo: si faltan datos, completamos con juveniles.
      const need = ['GK', 'GK', 'CB', 'CB', 'CB', 'LB', 'RB', 'DM', 'CM', 'CM', 'AM', 'LW', 'RW', 'ST', 'ST', 'CB', 'CM', 'ST'];
      while (ids.length < 18) { const p = generatePlayer(c.id, need[ids.length], [52, 60], [2, 12], randInt(19, 27)); S.players[p.id] = p; ids.push(p.id); }
      const squadValue = ids.reduce((s, id) => s + S.players[id].value, 0);
      const lvl = defaultStaffLevel(c.rep);
      S.clubs[c.id] = {
        id: c.id, rep: c.rep, budget: Math.round(squadValue * 0.08 + c.rep * 25),
        formation: c.id === myClubId ? '4-3-3' : pick(['4-3-3', '4-4-2', '4-2-3-1', '4-4-2 rombo', '4-1-4-1']),
        mentality: 'equilibrada', lineup: [], ticketPrice: Math.round(3 + c.rep / 12), season: { income: 0, expense: 0 },
        capacity: c.capacity, stadiumSponsor: null, sponsor: null,
        staff: { entrenador: lvl, preparador: lvl, medico: lvl, ojeador: lvl }, academy: Math.max(1, lvl - 1),
      };
      if (c.id !== myClubId) S.clubs[c.id].sponsor = makeSponsorOffer(c.id, 'seguro');
    }
    for (const id of Object.keys(S.clubs)) { ensureStadium(id); autoLineup(id); }
    setupSeason();
    S.sponsorOffers = sponsorOffersFor(myClubId);
    addNews(`¡Bienvenido a ${clubData(myClubId).name}! La directiva espera ${objectiveText(myClubId)}.`, true);
    addNews('Tenés ofertas de sponsors para la camiseta: elegí una en Club → Sponsors.', true);
    G.save();
    return S;
  };

  G.state = () => S;
  G.save = function () { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { console.warn('No se pudo guardar', e); } };
  G.load = function () { try { const t = localStorage.getItem(SAVE_KEY); if (t) { const o = JSON.parse(t); if (o.version === SAVE_VERSION) { S = o; migrate(); return true; } } } catch (e) { console.warn(e); } return false; };
  G.hasSave = () => { try { const t = localStorage.getItem(SAVE_KEY); return !!t && JSON.parse(t).version === SAVE_VERSION; } catch (e) { return false; } };
  G.hasOldSave = () => !!localStorage.getItem('manager-lpf-save-v1');
  G.deleteSave = () => { localStorage.removeItem(SAVE_KEY); S = null; };
  G.exportSave = () => JSON.stringify(S);
  G.importSave = function (text) {
    const obj = JSON.parse(text);
    if (!obj || !obj.players || !obj.clubs) throw new Error('Archivo inválido');
    if (obj.version !== SAVE_VERSION) throw new Error('La partida es de una versión anterior del juego');
    S = obj; migrate(); G.save();
  };

  G.squad = (clubId) => Object.values(S.players).filter((p) => p.club === clubId);
  G.player = (id) => S.players[id];
  G.divisionOf = (clubId) => (S.divisions[1].includes(clubId) ? 1 : 2);
  G.divisionName = (d) => (d === 1 ? 'Liga Profesional' : 'Primera Nacional');

  function addNews(text, important) { S.news.unshift({ season: S.season, week: S.week, text, important: !!important }); if (S.news.length > 150) S.news.length = 150; }
  G.addNews = addNews;

  // ---------- Objetivos ----------
  function repRankInDiv(clubId) {
    const div = G.divisionOf(clubId);
    const sorted = [...S.divisions[div]].sort((a, b) => S.clubs[b].rep - S.clubs[a].rep);
    return { rank: sorted.indexOf(clubId) + 1, size: sorted.length, div };
  }
  function objectivePos(clubId) {
    const { rank, size, div } = repRankInDiv(clubId);
    if (div === 2) return rank <= 4 ? 2 : rank <= 12 ? 8 : rank <= 24 ? 18 : size - 4;
    return rank <= 3 ? 3 : rank <= 8 ? 8 : rank <= 16 ? 15 : rank <= 24 ? 22 : size - RELEGATED;
  }
  function objectiveText(clubId) {
    const p = objectivePos(clubId); const div = G.divisionOf(clubId);
    if (div === 2) return p <= 2 ? 'ascender a la Liga Profesional (top 2)' : p <= 8 ? 'pelear arriba (top 8)' : p <= 18 ? 'terminar en la mitad de arriba' : 'una campaña tranquila';
    return p <= 3 ? 'pelear el campeonato (top 3)' : p <= 8 ? 'clasificar a copas (top 8)' : p <= 15 ? 'terminar en la mitad de arriba' : p <= 22 ? 'una campaña tranquila (top 22)' : 'evitar el descenso';
  }
  G.objectiveText = objectiveText; G.objectivePos = objectivePos;

  // ---------- Alineaciones ----------
  const available = (p) => p.injury === 0 && p.suspended === 0;
  G.available = available;
  const effRating = (p, slotPos) => p.ovr * fitFactor(p.pos, slotPos) * (0.75 + 0.25 * p.fitness / 100);
  G.effRating = effRating;

  function autoLineup(clubId) {
    const club = S.clubs[clubId];
    const slots = FORMATIONS[club.formation];
    const pool = G.squad(clubId).filter(available);
    const used = new Set(); const lineup = new Array(slots.length).fill(null);
    const order = slots.map((s, i) => i).sort((a, b) => (slots[a] === 'GK' ? -1 : 0) - (slots[b] === 'GK' ? -1 : 0));
    for (const i of order) {
      let best = null, bestV = -1;
      for (const p of pool) { if (used.has(p.id)) continue; const v = effRating(p, slots[i]); if (v > bestV) { bestV = v; best = p; } }
      if (best) { lineup[i] = best.id; used.add(best.id); }
    }
    club.lineup = lineup;
  }
  G.autoLineup = autoLineup;

  function validateLineup(clubId) {
    const club = S.clubs[clubId];
    const slots = FORMATIONS[club.formation];
    if (!club.lineup || club.lineup.length !== slots.length) { autoLineup(clubId); return; }
    const seen = new Set(); let broken = false;
    club.lineup = club.lineup.map((id) => {
      const p = S.players[id];
      if (!p || p.club !== clubId || !available(p) || seen.has(id)) { broken = true; return null; }
      seen.add(id); return id;
    });
    if (broken) {
      const pool = G.squad(clubId).filter((p) => available(p) && !seen.has(p.id));
      club.lineup.forEach((id, i) => {
        if (id) return;
        let best = null, bestV = -1;
        for (const p of pool) { if (seen.has(p.id)) continue; const v = effRating(p, slots[i]); if (v > bestV) { bestV = v; best = p; } }
        if (best) { club.lineup[i] = best.id; seen.add(best.id); }
      });
    }
  }
  G.validateLineup = validateLineup;
  G.setFormation = function (clubId, f) { S.clubs[clubId].formation = f; autoLineup(clubId); G.save(); };

  function teamStrength(clubId) {
    const club = S.clubs[clubId];
    validateLineup(clubId);
    const slots = FORMATIONS[club.formation];
    let aS = 0, aW = 0, dS = 0, dW = 0, gk = 45, mid = 0, midN = 0;
    club.lineup.forEach((id, i) => {
      const p = S.players[id]; const slot = slots[i];
      const e = p ? effRating(p, slot) : 35;
      if (slot === 'GK') { gk = e; return; }
      const [wa, wd] = SLOT_W[slot];
      aS += e * wa; aW += wa; dS += e * wd; dW += wd;
      if (POS_GROUP[slot] === 'MED') { mid += e; midN++; }
    });
    const missing = club.lineup.filter((x) => !x).length;
    const [ma, md] = MENTALITY[club.mentality] || [1, 1];
    const morale = G.squad(clubId).reduce((s, p) => s + p.morale, 0) / Math.max(1, G.squad(clubId).length);
    const mf = 1 + (morale - 70) / 1000;
    return { att: (aS / Math.max(aW, 1)) * ma * mf - missing * 3, def: ((dS + gk * 2.2) / (dW + 2.2)) * md * mf - missing * 3, mid: (midN ? mid / midN : 60) * mf, gk };
  }
  G.teamStrength = teamStrength;

  // ---------- Temporada: liga + copa ----------
  function roundRobin(ids) {
    const teams = shuffle(ids); if (teams.length % 2) teams.push(null);
    const n = teams.length; const rounds = []; const arr = [...teams];
    for (let r = 0; r < n - 1; r++) {
      const matches = [];
      for (let i = 0; i < n / 2; i++) {
        const a = arr[i], b = arr[n - 1 - i];
        if (a && b) { const home = (r + i) % 2 === 0 ? a : b; matches.push({ h: home, a: home === a ? b : a, hg: null, ag: null, played: false }); }
      }
      rounds.push(matches); arr.splice(1, 0, arr.pop());
    }
    return rounds;
  }

  function setupSeason() {
    S.fixtures = { 1: roundRobin(S.divisions[1]), 2: roundRobin(S.divisions[2]) };
    S.weeks = Math.max(S.fixtures[1].length, S.fixtures[2].length) + 0;
    // Primera juega 29 fechas; las 6 semanas libres son de Copa Argentina.
    const totalWeeks = Math.max(S.fixtures[2].length, S.fixtures[1].length + CUP_ROUND_NAMES.length);
    S.weeks = totalWeeks;
    const cupWeeks = []; const step = totalWeeks / CUP_ROUND_NAMES.length;
    for (let i = 0; i < CUP_ROUND_NAMES.length; i++) cupWeeks.push(Math.min(totalWeeks - 1, Math.round(step * i + step * 0.6)));
    S.schedule = []; let r1 = 0, r2 = 0;
    for (let w = 0; w < totalWeeks; w++) {
      const cupRound = cupWeeks.indexOf(w);
      const entry = { d1: null, d2: null, cup: cupRound >= 0 ? cupRound : null };
      if (cupRound < 0 && r1 < S.fixtures[1].length) entry.d1 = r1++;
      if (r2 < S.fixtures[2].length) entry.d2 = r2++;
      S.schedule.push(entry);
    }
    // Copa Argentina: 64 equipos (toda la Primera + la Nacional por reputación).
    const d2 = [...S.divisions[2]].sort((a, b) => S.clubs[b].rep - S.clubs[a].rep);
    const entrants = shuffle([...S.divisions[1], ...d2].slice(0, CUP_SIZE));
    const first = []; for (let i = 0; i < entrants.length; i += 2) first.push({ h: entrants[i], a: entrants[i + 1], hg: null, ag: null, played: false, cup: true });
    S.cup = { rounds: [first], champion: null, alive: entrants };
    S.seasonOver = false;
  }

  G.weekInfo = (w = S.week) => S.schedule[w] || null;
  G.totalWeeks = () => S.weeks;

  // Partido del club en una semana dada (liga o copa)
  G.matchesOfWeek = function (w = S.week) {
    const e = S.schedule[w]; if (!e) return [];
    const out = [];
    if (e.d1 !== null) for (const m of S.fixtures[1][e.d1]) out.push({ m, comp: 'd1', label: `${G.divisionName(1)} · Fecha ${e.d1 + 1}` });
    if (e.d2 !== null) for (const m of S.fixtures[2][e.d2]) out.push({ m, comp: 'd2', label: `${G.divisionName(2)} · Fecha ${e.d2 + 1}` });
    if (e.cup !== null && S.cup.rounds[e.cup]) for (const m of S.cup.rounds[e.cup]) out.push({ m, comp: 'cup', label: `Copa Argentina · ${CUP_ROUND_NAMES[e.cup]}` });
    return out;
  };
  G.myNextMatch = function () {
    for (let w = S.week; w < S.weeks; w++) {
      const mine = G.matchesOfWeek(w).find((x) => x.m.h === S.myClub || x.m.a === S.myClub);
      if (mine) return { ...mine, week: w };
      const e = S.schedule[w];
      if (e.cup !== null && !S.cup.rounds[e.cup] && S.cup.alive.includes(S.myClub)) return { m: null, comp: 'cup', label: `Copa Argentina · ${CUP_ROUND_NAMES[e.cup]} (rival a definir)`, week: w };
    }
    return null;
  };
  G.cupRoundNames = CUP_ROUND_NAMES;

  // ---------- Tablas ----------
  G.table = function (div) {
    const t = {};
    for (const id of S.divisions[div]) t[id] = { id, pj: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0, pts: 0, form: [] };
    for (const round of S.fixtures[div]) for (const m of round) {
      if (!m.played || !t[m.h] || !t[m.a]) continue;
      const H = t[m.h], A = t[m.a];
      H.pj++; A.pj++; H.gf += m.hg; H.gc += m.ag; A.gf += m.ag; A.gc += m.hg;
      if (m.hg > m.ag) { H.g++; A.p++; H.pts += 3; H.form.push('G'); A.form.push('P'); }
      else if (m.hg < m.ag) { A.g++; H.p++; A.pts += 3; A.form.push('G'); H.form.push('P'); }
      else { H.e++; A.e++; H.pts++; A.pts++; H.form.push('E'); A.form.push('E'); }
    }
    return Object.values(t).sort((x, y) => y.pts - x.pts || (y.gf - y.gc) - (x.gf - x.gc) || y.gf - x.gf || G.clubName(x.id).localeCompare(G.clubName(y.id)));
  };
  G.position = (clubId) => { const div = G.divisionOf(clubId); return G.table(div).findIndex((r) => r.id === clubId) + 1; };
  G.leagueRoundsPlayed = (div) => S.fixtures[div].filter((r) => r[0] && r[0].played).length;

  // ---------- Simulación ----------
  function simulateMatch(m, opts = {}) {
    const H = teamStrength(m.h), A = teamStrength(m.a);
    const homeAdv = opts.neutral ? 1.0 : 1.12 * G.atmosphere(m.h);
    let lh = 1.12 * Math.exp((H.att - A.def) / 12) * homeAdv * (1 + (H.mid - A.mid) / 120);
    let la = 0.92 * Math.exp((A.att - H.def) / 12) * (opts.neutral ? 1.12 : 1) * (1 + (A.mid - H.mid) / 120);
    lh = clamp(lh, 0.15, 4.5); la = clamp(la, 0.15, 4.5);
    const hg = poisson(lh), ag = poisson(la);
    const possH = Math.round(clamp(50 + (H.mid - A.mid) * 1.2 + rand(-4, 4) + (opts.neutral ? 0 : 2), 28, 72));
    const events = [];
    const lineupH = S.clubs[m.h].lineup.filter(Boolean), lineupA = S.clubs[m.a].lineup.filter(Boolean);
    const addGoals = (n, clubId) => {
      const club = S.clubs[clubId]; const slots = FORMATIONS[club.formation];
      for (let i = 0; i < n; i++) {
        const idx = club.lineup.map((id, k) => ({ id, slot: slots[k] })).filter((x) => x.id);
        const scorer = weightedPick(idx, (x) => (SLOT_W[x.slot][0] ** 2) * Math.pow(S.players[x.id].ovr / 60, 3) + 0.01);
        const others = idx.filter((x) => x.id !== scorer.id);
        const assist = Math.random() < 0.75 ? weightedPick(others, (x) => SLOT_W[x.slot][0] * Math.pow(S.players[x.id].ovr / 60, 2) + 0.02) : null;
        const pen = Math.random() < 0.1;
        events.push({ min: randInt(1, 90), type: 'goal', club: clubId, player: scorer.id, assist: pen ? null : assist && assist.id, pen });
      }
    };
    addGoals(hg, m.h); addGoals(ag, m.a);
    for (const [clubId, lineup] of [[m.h, lineupH], [m.a, lineupA]]) {
      const med = S.clubs[clubId].staff.medico;
      for (const id of lineup) {
        if (Math.random() < 0.075) events.push({ min: randInt(5, 90), type: 'yellow', club: clubId, player: id });
        else if (Math.random() < 0.007) events.push({ min: randInt(10, 90), type: 'red', club: clubId, player: id });
      }
      const pitch = opts.neutral ? 1 : [1, 1.1, 1, 0.82][ensureStadium(m.h).facilities.cesped];
      if (Math.random() < 0.09 * (1.25 - 0.1 * med) * pitch) events.push({ min: randInt(3, 88), type: 'injury', club: clubId, player: pick(lineup), weeks: Math.max(1, randInt(1, 6) - Math.floor(med / 2)) });
    }
    events.sort((x, y) => x.min - y.min);
    const sentOff = {};
    for (const e of events) {
      if (e.type === 'red') sentOff[e.player] = e.min;
      if (e.type === 'goal' && sentOff[e.player] !== undefined) { const alt = (e.club === m.h ? lineupH : lineupA).filter((id) => sentOff[id] === undefined); if (alt.length) e.player = pick(alt); }
    }
    m.hg = hg; m.ag = ag; m.played = true; m.events = events; m.possH = possH;
    m.shotsH = Math.max(hg + randInt(2, 6), Math.round(lh * 4 + rand(0, 4))); m.shotsA = Math.max(ag + randInt(2, 6), Math.round(la * 4 + rand(0, 4)));
    if (opts.cup && hg === ag) {
      // penales
      const hs = H.att + H.gk + rand(-12, 12), as = A.att + A.gk + rand(-12, 12);
      let ph = randInt(3, 5), pa = randInt(3, 5);
      if (ph === pa) { if (hs >= as) ph++; else pa++; }
      if ((ph > pa) !== (hs >= as) && Math.random() < 0.5) [ph, pa] = [pa, ph];
      m.pens = [ph, pa];
    }
    m.ratings = {};
    m.xi = { [m.h]: lineupH.slice(), [m.a]: lineupA.slice() };
    for (const [clubId, lineup, gf, ga] of [[m.h, lineupH, hg, ag], [m.a, lineupA, ag, hg]]) {
      for (const id of lineup) {
        let r = 6.2 + (gf - ga) * 0.25 + rand(-0.6, 0.6) + (S.players[id].ovr - 65) / 40;
        for (const e of events) {
          if (e.player === id && e.type === 'goal') r += 1;
          if (e.assist === id) r += 0.5;
          if (e.player === id && e.type === 'red') r -= 1.5;
          if (e.player === id && e.type === 'yellow') r -= 0.2;
        }
        if (POS_GROUP[S.players[id].pos] !== 'DEL' && ga === 0) r += 0.4;
        m.ratings[id] = Math.round(clamp(r, 3, 10) * 10) / 10;
      }
    }
    applyMatchEffects(m, lineupH.concat(lineupA), opts);
  }
  G.winnerOf = (m) => (m.hg > m.ag ? m.h : m.hg < m.ag ? m.a : m.pens ? (m.pens[0] > m.pens[1] ? m.h : m.a) : null);

  function applyMatchEffects(m, played, opts) {
    const playedSet = new Set(played);
    for (const id of played) {
      const p = S.players[id]; if (!p) continue;
      if (!opts.cup) { p.stats.apps++; p.stats.ratingSum += m.ratings[id] || 6; }
      const prep = S.clubs[p.club].staff.preparador;
      p.fitness = clamp(p.fitness - randInt(14, 22) - (p.age > 31 ? 4 : 0) + prep, 30, 100);
    }
    for (const e of m.events) {
      const p = S.players[e.player]; if (!p) continue;
      if (e.type === 'goal') {
        if (opts.cup) p.stats.cupGoals++; else { p.stats.goals++; if (e.assist && S.players[e.assist]) S.players[e.assist].stats.assists++; }
      }
      if (e.type === 'yellow' && !opts.cup) { p.stats.yellows++; p.yellowsAcc++; if (p.yellowsAcc >= 5) { p.suspended = Math.max(p.suspended, 1); p.yellowsAcc = 0; if (p.club === S.myClub) addNews(`${p.name} llegó a 5 amarillas y se pierde la próxima fecha.`); } }
      if (e.type === 'red') { p.stats.reds++; p.suspended = Math.max(p.suspended, randInt(1, 3)); e.newSusp = true; if (p.club === S.myClub) addNews(`${p.name} fue expulsado y tiene ${p.suspended} fecha(s) de suspensión.`, true); }
      if (e.type === 'injury') { p.injury = Math.max(p.injury, e.weeks); if (p.club === S.myClub) addNews(`${p.name} se lesionó: ${e.weeks} semana(s) afuera.`, true); }
    }
    const res = m.hg === m.ag ? [0, 0] : m.hg > m.ag ? [4, -4] : [-4, 4];
    for (const [clubId, d] of [[m.h, res[0]], [m.a, res[1]]]) {
      for (const p of G.squad(clubId)) p.morale = clamp(p.morale + d + (playedSet.has(p.id) ? 1 : -1), 20, 100);
    }
  }

  // ---------- Finanzas ----------
  G.tvIncome = (clubId) => { const c = S.clubs[clubId]; const rep = c.rep; const base = G.divisionOf(clubId) === 1 ? Math.round(45 + rep * rep * 0.055) : Math.round(20 + rep * rep * 0.022); const ilum = c.stadium ? c.stadium.facilities.iluminacion : 1; return Math.round(base * (1 + 0.04 * (ilum - 1))) + (c.parachute || 0); };
  G.staffWages = (clubId) => Object.values(S.clubs[clubId].staff).reduce((s, l) => s + STAFF_WAGE[l], 0);
  G.wageBill = (clubId) => G.squad(clubId).reduce((s, p) => s + p.wage, 0);
  function expectedTicket(c) { return 3 + c.rep / 12; }

  function homeGate(clubId, m) {
    const club = S.clubs[clubId]; const pos = G.position(clubId);
    const big = (S.clubs[m.a] ? S.clubs[m.a].rep : 50) / 400;
    let demand = 0.4 + club.rep / 220 + (12 - pos) / 80 + big - (club.ticketPrice - expectedTicket(club)) * 0.03;
    if (club.stadiumSponsor) demand -= 0.04;
    if (G.divisionOf(clubId) === 2) demand -= 0.08;
    const st = ensureStadium(clubId);
    demand += st.facilities.accesos * 0.03 + roofs(st) * 0.012;
    demand = clamp(demand, 0.12, 1);
    const attendance = Math.round(club.capacity * demand);
    m.attendance = attendance; st.lastFill = demand;
    const palcos = Math.round(PALCOS_INCOME[st.facilities.palcos] * club.rep / 70);
    m.palcos = palcos;
    return Math.round(attendance * club.ticketPrice / 1000) + palcos;
  }

  function weeklyFinances(weekMatches) {
    for (const id of Object.keys(S.clubs)) {
      const club = S.clubs[id];
      const wages = Math.round(G.wageBill(id));
      const staff = G.staffWages(id) + ACADEMY_UPKEEP[club.academy];
      const tv = G.tvIncome(id);
      let gate = 0, sponsor = 0, bonus = 0;
      for (const { m } of weekMatches) if (m.h === id) gate += homeGate(id, m);
      if (club.sponsor) {
        sponsor += club.sponsor.perWeek;
        const myM = weekMatches.find(({ m, comp }) => comp !== 'cup' && (m.h === id || m.a === id));
        if (myM && G.winnerOf(myM.m) === id) bonus += club.sponsor.winBonus;
      }
      if (club.stadiumSponsor) sponsor += club.stadiumSponsor.perWeek;
      const merch = G.merchIncome(id);
      const income = tv + gate + sponsor + bonus + merch, expense = wages + staff;
      club.budget = Math.round(club.budget + income - expense);
      club.season.income += income; club.season.expense += expense;
      if (id === S.myClub) S.finance.push({ season: S.season, week: S.week + 1, tv, gate, sponsor: sponsor + bonus, merch, wages, staff, balance: club.budget });
    }
    if (S.finance.length > 250) S.finance.splice(0, S.finance.length - 250);
  }

  // ---------- Jugar semana ----------
  G.playWeek = function () {
    if (S.seasonOver) return null;
    if (S.sponsorOffers.length && !S.clubs[S.myClub].sponsor) autoChooseSponsor();
    const entry = S.schedule[S.week];
    for (const id of Object.keys(S.clubs)) if (id !== S.myClub) { S.clubs[id].mentality = Math.random() < 0.15 ? pick(['defensiva', 'ofensiva']) : 'equilibrada'; autoLineup(id); }
    validateLineup(S.myClub);
    const matches = G.matchesOfWeek(S.week);
    for (const x of matches) simulateMatch(x.m, { cup: x.comp === 'cup', neutral: x.comp === 'cup' && x.m.neutral });
    if (entry.cup !== null) advanceCup(entry.cup);
    weeklyFinances(matches);
    weeklyTraining();
    // recuperación y sanciones
    const playedClubs = new Set(); for (const { m } of matches) { playedClubs.add(m.h); playedClubs.add(m.a); }
    const cardedNow = new Set(); for (const { m } of matches) for (const e of m.events || []) if (e.type === 'red' || (e.type === 'yellow')) cardedNow.add(e.player);
    for (const p of Object.values(S.players)) {
      const prep = S.clubs[p.club] ? S.clubs[p.club].staff.preparador : 2;
      p.fitness = clamp(p.fitness + randInt(12, 17) + prep, 0, 100);
      if (p.injury > 0) p.injury--;
      if (p.suspended > 0 && playedClubs.has(p.club) && !cardedNow.has(p.id)) p.suspended--;
    }
    updateConstruction();
    const mine = matches.find((x) => x.m.h === S.myClub || x.m.a === S.myClub) || null;
    const weekIdx = S.week;
    S.week++;
    aiTransfers(); generateOffers();
    if (S.week >= S.weeks) S.seasonOver = true;
    G.save();
    return { week: weekIdx, matches, mine };
  };

  function advanceCup(r) {
    const round = S.cup.rounds[r];
    const winners = round.map((m) => G.winnerOf(m));
    for (const m of round) {
      const w = G.winnerOf(m);
      S.clubs[w].budget += CUP_PRIZES[r];
      if (m.h === S.myClub || m.a === S.myClub) {
        if (w === S.myClub) addNews(r === CUP_ROUND_NAMES.length - 1 ? '🏆 ¡CAMPEONES DE LA COPA ARGENTINA!' : `Copa Argentina: pasamos de ${CUP_ROUND_NAMES[r]} (premio ${G.money(CUP_PRIZES[r])}).`, true);
        else addNews(`Copa Argentina: quedamos eliminados en ${CUP_ROUND_NAMES[r]}.`, true);
      }
    }
    S.cup.alive = winners;
    if (winners.length === 1) { S.cup.champion = winners[0]; if (winners[0] !== S.myClub) addNews(`${G.clubName(winners[0])} es el campeón de la Copa Argentina.`, true); return; }
    const next = []; for (let i = 0; i < winners.length; i += 2) next.push({ h: winners[i], a: winners[i + 1], hg: null, ag: null, played: false, cup: true, neutral: winners.length <= 4 });
    S.cup.rounds.push(next);
  }

  function weeklyTraining() {
    for (const p of Object.values(S.players)) {
      const club = S.clubs[p.club]; if (!club) continue;
      const lvl = club.staff.entrenador;
      if (p.age <= 24 && p.ovr < p.pot && Math.random() < 0.004 * lvl) { p.ovr++; if (p.club === S.myClub && Math.random() < 0.5) addNews(`${p.name} viene mejorando en los entrenamientos (media ${p.ovr}).`); }
    }
  }

  function updateConstruction() {
    for (const club of Object.values(S.clubs)) {
      const st = club.stadium; if (!st || !st.work) continue;
      st.work.weeksLeft--;
      if (st.work.weeksLeft > 0) continue;
      const w = st.work; st.work = null;
      if (w.kind === 'ampliar') { const s = st.stands[w.key]; s.cap += w.seats; s.level++; }
      else if (w.kind === 'techo') st.stands[w.key].roof = true;
      else st.facilities[w.key] = w.level;
      club.capacity = stadiumCapacity(st);
      if (club.id === S.myClub) addNews(`🏗️ Obra terminada: ${w.title}.${w.kind === 'ampliar' ? ` Nueva capacidad: ${club.capacity.toLocaleString('es-AR')}.` : ''}`, true);
    }
  }

  // ---------- Sponsors ----------
  function sponsorBase(clubId) { const rep = S.clubs[clubId].rep; return (G.divisionOf(clubId) === 1 ? 1 : 0.4) * (20 + rep * rep * 0.035); }
  function makeSponsorOffer(clubId, type) {
    const base = sponsorBase(clubId);
    const brand = pick(BRANDS);
    const seasons = randInt(1, 3);
    if (type === 'seguro') return { brand, type, label: 'Monto fijo alto', perWeek: Math.round(base * rand(0.95, 1.1)), winBonus: 0, objBonus: 0, seasons };
    if (type === 'rendimiento') return { brand, type, label: 'Premios por victoria', perWeek: Math.round(base * rand(0.5, 0.6)), winBonus: Math.round(base * rand(1.6, 2.1)), objBonus: 0, seasons };
    return { brand, type, label: 'Premio por objetivo', perWeek: Math.round(base * rand(0.7, 0.8)), winBonus: 0, objBonus: Math.round(base * rand(14, 18)), seasons };
  }
  function sponsorOffersFor(clubId) {
    const used = new Set(); const offers = [];
    for (const t of ['seguro', 'rendimiento', 'objetivo']) { let o; do { o = makeSponsorOffer(clubId, t); } while (used.has(o.brand)); used.add(o.brand); offers.push(o); }
    return offers;
  }
  G.chooseSponsor = function (i) {
    const o = S.sponsorOffers[i]; if (!o) return;
    S.clubs[S.myClub].sponsor = { ...o, seasonsLeft: o.seasons };
    S.sponsorOffers = [];
    addNews(`Firmaste con ${o.brand} como sponsor de camiseta por ${o.seasons} temporada(s).`, true); G.save();
  };
  function autoChooseSponsor() { G.chooseSponsor(0); }
  G.stadiumSponsorOffer = function () {
    const club = S.clubs[S.myClub];
    if (club.stadiumSponsor) return null;
    if (!club.stadiumOffer || club.stadiumOffer.season !== S.season) {
      const brand = pick(BRANDS).split(' ').slice(-1)[0];
      club.stadiumOffer = { season: S.season, name: `${brand} ${pick(STADIUM_BRANDS)}`, perWeek: Math.round(sponsorBase(S.myClub) * rand(0.35, 0.5) + club.capacity / 1000), seasons: 3 };
    }
    return club.stadiumOffer;
  };
  G.acceptStadiumSponsor = function () {
    const club = S.clubs[S.myClub]; const o = G.stadiumSponsorOffer(); if (!o) return;
    club.stadiumSponsor = { name: o.name, perWeek: o.perWeek, seasonsLeft: o.seasons };
    for (const p of G.squad(S.myClub)) p.morale = clamp(p.morale - 2, 20, 100);
    addNews(`El estadio pasa a llamarse "${o.name}" (${G.money(o.perWeek)} por semana). A los hinchas no les gustó mucho.`, true); G.save();
  };
  G.stadiumName = (clubId) => { const c = S.clubs[clubId]; return c && c.stadiumSponsor ? c.stadiumSponsor.name : clubData(clubId).stadium; };

  // ---------- Estadio ----------
  const stadiumCapacity = (st) => Object.values(st.stands).reduce((s, x) => s + x.cap, 0);
  function ensureStadium(clubId) {
    const club = S.clubs[clubId];
    if (club.stadium) return club.stadium;
    const rep = club.rep; const total = club.capacity;
    const stands = {};
    for (const [k, info] of Object.entries(STANDS)) {
      const cap = Math.round(total * info.share / 100) * 100;
      stands[k] = { cap, level: clamp(Math.round(cap / (info.step * 1.6)), 1, 4), roof: false };
    }
    stands.oeste.roof = rep >= 60; stands.este.roof = rep >= 85;
    if (rep >= 92) { stands.norte.roof = true; stands.sur.roof = true; }
    stands.oeste.cap += total - stadiumCapacity({ stands });
    club.stadium = {
      stands, work: null, lastFill: 0.6,
      facilities: {
        palcos: rep >= 85 ? 2 : rep >= 65 ? 1 : 0, cesped: rep >= 70 ? 2 : 1, iluminacion: rep >= 60 ? 2 : 1,
        accesos: rep >= 75 ? 2 : rep >= 50 ? 1 : 0, tienda: rep >= 80 ? 2 : rep >= 55 ? 1 : 0, museo: rep >= 90 ? 1 : 0,
      },
    };
    if (club.stadium.facilities.palcos >= 1 && !stands.oeste.roof) club.stadium.facilities.palcos = 0;
    club.capacity = stadiumCapacity(club.stadium);
    return club.stadium;
  }
  G.ensureStadium = ensureStadium;
  function migrate() {
    for (const [id, club] of Object.entries(S.clubs)) {
      const old = club.construction;
      ensureStadium(id);
      if (old) { club.stadium.stands.oeste.cap += old.seats; club.capacity = stadiumCapacity(club.stadium); }
      delete club.construction;
    }
  }
  const costScale = (clubId) => clamp(0.45 + S.clubs[clubId].rep / 110, 0.6, 1.35);
  G.merchIncome = (clubId) => { const c = S.clubs[clubId]; const st = c.stadium; if (!st) return 0; return Math.round(st.facilities.tienda * (6 + c.rep * 0.35) + st.facilities.museo * (15 + c.rep * 0.25)); };
  G.atmosphere = (clubId) => { const st = ensureStadium(clubId); return clamp(1 + (st.lastFill - 0.6) * 0.08 + roofs(st) * 0.008, 0.97, 1.06); };
  G.roofs = roofs;
  G.STANDS = STANDS; G.FACILITIES = FACILITIES; G.PALCOS_INCOME = PALCOS_INCOME; G.STAND_MAX_LEVEL = STAND_MAX_LEVEL; G.MAX_CAPACITY = MAX_CAPACITY;
  G.stadiumProjects = function () {
    const id = S.myClub; const st = ensureStadium(id); const sc = costScale(id); const total = stadiumCapacity(st);
    const out = [];
    for (const [k, info] of Object.entries(STANDS)) {
      const s = st.stands[k];
      if (s.level < STAND_MAX_LEVEL) {
        const seats = info.step;
        let blocked = total + seats > MAX_CAPACITY ? 'El estadio llegó a la capacidad máxima' : null;
        if (!blocked && s.level >= 3 && !s.roof) blocked = 'Para crecer más, primero hay que techarla';
        out.push({ id: 'ampliar:' + k, kind: 'ampliar', key: k, group: 'tribunas', title: `Ampliar ${info.name} (+${seats.toLocaleString('es-AR')} lugares)`, cost: Math.round(seats * 0.35 * (1 + s.level * 0.2) * sc), weeks: 6 + s.level * 2, seats, blocked });
      }
      if (!s.roof) out.push({ id: 'techo:' + k, kind: 'techo', key: k, group: 'tribunas', title: `Techar ${info.name}`, cost: Math.round((300 + s.cap * 0.09) * sc), weeks: 8, blocked: s.level < 2 ? 'La tribuna es muy chica: ampliala primero' : null });
    }
    for (const [k, f] of Object.entries(FACILITIES)) {
      const cur = st.facilities[k]; if (cur >= f.max) continue;
      const l = cur + 1;
      out.push({ id: 'fac:' + k, kind: 'fac', key: k, level: l, group: 'instalaciones', title: `${f.name}: ${f.labels[l]}`, cost: Math.round(f.cost[l] * sc), weeks: f.weeks[l], blocked: f.req(st, l) });
    }
    return out;
  };
  G.startProject = function (projId) {
    const club = S.clubs[S.myClub]; const st = ensureStadium(S.myClub);
    if (st.work) return { ok: false, msg: 'Ya hay una obra en curso. Esperá a que termine.' };
    const p = G.stadiumProjects().find((x) => x.id === projId); if (!p) return { ok: false, msg: 'Esa obra ya no está disponible.' };
    if (p.blocked) return { ok: false, msg: p.blocked + '.' };
    if (club.budget < p.cost) return { ok: false, msg: 'No te alcanza el presupuesto.' };
    club.budget -= p.cost;
    st.work = { kind: p.kind, key: p.key, level: p.level, seats: p.seats, title: p.title, weeksLeft: p.weeks, weeksTotal: p.weeks };
    addNews(`Arrancó la obra: ${p.title} (${p.weeks} semanas, ${G.money(p.cost)}).`, true); G.save();
    return { ok: true, msg: 'Obra iniciada.' };
  };

  // ---------- Cuerpo técnico ----------
  G.STAFF_ROLES = STAFF_ROLES; G.STAFF_WAGE = STAFF_WAGE; G.staffHireFee = staffHireFee;
  G.setStaffLevel = function (role, lvl) {
    const club = S.clubs[S.myClub]; const cur = club.staff[role];
    if (lvl < 1 || lvl > 5 || lvl === cur) return { ok: false, msg: '' };
    if (lvl > cur) {
      const fee = staffHireFee(lvl);
      if (club.budget < fee) return { ok: false, msg: 'No te alcanza para la contratación.' };
      club.budget -= fee;
    } else {
      club.budget -= STAFF_WAGE[cur] * 4; // indemnización
    }
    club.staff[role] = lvl;
    addNews(`Nuevo ${STAFF_ROLES[role].name.toLowerCase()} (nivel ${lvl}).`); G.save();
    return { ok: true, msg: 'Cambio realizado.' };
  };
  // Potencial visible según el scouting (exacto en tu club)
  G.potView = function (p) {
    if (p.club === S.myClub) return { text: String(p.pot), exact: true };
    const lvl = S.clubs[S.myClub].staff.ojeador;
    const err = (5 - lvl) * 3;
    if (err === 0) return { text: String(p.pot), exact: true };
    const off = Math.round((hash(p.id + S.season) - 0.5) * err);
    const lo = clamp(p.pot + off - err / 2, p.ovr, 95), hi = clamp(p.pot + off + err / 2, p.ovr, 95);
    return { text: `${Math.round(lo)}-${Math.round(hi)}`, exact: false };
  };

  // ---------- Inferiores ----------
  G.ACADEMY_COST = ACADEMY_COST; G.ACADEMY_UPKEEP = ACADEMY_UPKEEP;
  G.upgradeAcademy = function () {
    const club = S.clubs[S.myClub]; const next = club.academy + 1;
    if (next > 5) return { ok: false, msg: 'Ya tenés las mejores inferiores.' };
    if (club.budget < ACADEMY_COST[next]) return { ok: false, msg: 'No te alcanza el presupuesto.' };
    club.budget -= ACADEMY_COST[next]; club.academy = next;
    addNews(`Invertiste en las inferiores: ahora son nivel ${next}.`, true); G.save();
    return { ok: true, msg: `Inferiores mejoradas a nivel ${next}.` };
  };
  function youthIntake(clubId) {
    const club = S.clubs[clubId]; const lvl = club.academy;
    const n = 3 + Math.floor(lvl / 2) + randInt(0, 1);
    const divBonus = G.divisionOf(clubId) === 1 ? 2 : 0;
    const list = [];
    for (let i = 0; i < n; i++) {
      const pos = pick(['GK', 'CB', 'CB', 'LB', 'RB', 'DM', 'CM', 'CM', 'AM', 'LW', 'RW', 'ST', 'ST']);
      list.push(generatePlayer(clubId, pos, [44 + lvl * 2 + divBonus, 52 + lvl * 2.5 + divBonus], [6 + lvl * 2, 16 + lvl * 4]));
    }
    return list;
  }
  G.promoteYouth = function (pid) {
    const i = S.youthPool.findIndex((p) => p.id === pid); if (i < 0) return { ok: false, msg: '' };
    if (G.squad(S.myClub).length >= 40) return { ok: false, msg: 'Tu plantel ya tiene 40 jugadores.' };
    const p = S.youthPool.splice(i, 1)[0]; p.club = S.myClub; S.players[p.id] = p;
    addNews(`${p.name} firmó su primer contrato profesional.`); G.save();
    return { ok: true, msg: `${p.name} sube al plantel profesional.` };
  };
  G.releaseYouth = function (pid) { S.youthPool = S.youthPool.filter((p) => p.id !== pid); G.save(); };

  // ---------- Mercado ----------
  G.askingPrice = function (p) {
    const squad = G.squad(p.club).sort((a, b) => b.ovr - a.ovr);
    const rank = squad.findIndex((x) => x.id === p.id);
    let f = 1.15;
    if (rank < 11) f += 0.3; if (rank < 4) f += 0.25;
    if (p.age <= 22) f += 0.2;
    if (p.forSale) f = 0.9;
    f *= 1 - (S.clubs[S.myClub].staff.ojeador - 1) * 0.025;
    return Math.round(p.value * f / 5) * 5;
  };
  G.canBuy = function (p) {
    if (p.club === S.myClub) return 'Ya es tuyo.';
    if (G.squad(S.myClub).length >= 40) return 'Tu plantel ya tiene 40 jugadores.';
    const theirs = G.squad(p.club);
    if (theirs.length <= 18) return 'El club no quiere desprenderse de más jugadores (plantel corto).';
    if (p.pos === 'GK' && theirs.filter((x) => x.pos === 'GK').length <= 2) return 'No venden arqueros: les quedarían menos de 2.';
    if (S.clubs[S.myClub].budget <= 0) return 'No tenés presupuesto.';
    return null;
  };
  G.makeOffer = function (pid, fee) {
    const p = S.players[pid];
    const err = G.canBuy(p); if (err) return { ok: false, msg: err };
    const me = S.clubs[S.myClub];
    if (fee > me.budget) return { ok: false, msg: 'No te alcanza el presupuesto.' };
    // A los buenos jugadores de Primera les cuesta bajar a la Nacional.
    if (G.divisionOf(S.myClub) === 2 && G.divisionOf(p.club) === 1 && p.ovr >= 70 && hash(p.id + 'baja') < 0.6) return { ok: false, msg: `${p.name} no quiere jugar en la Primera Nacional.` };
    const ask = G.askingPrice(p);
    if (fee >= ask || (fee >= ask * 0.9 && Math.random() < 0.5)) {
      transfer(p, S.myClub, fee);
      p.wage = Math.round(p.wage * 1.15 * 10) / 10;
      addNews(`¡Fichaje! ${p.name} llega desde ${G.clubName(p.prevClub)} por ${G.money(fee)}.`, true);
      G.save();
      return { ok: true, msg: `${p.name} es nuevo jugador de ${clubData(S.myClub).name}.` };
    }
    return { ok: false, msg: `${G.clubName(p.club)} rechazó la oferta. Pretenden cerca de ${G.money(ask)}.`, ask };
  };
  function transfer(p, toClub, fee) {
    const from = p.club;
    if (S.clubs[from]) S.clubs[from].budget += fee;
    S.clubs[toClub].budget -= fee;
    p.prevClub = from; p.club = toClub; p.forSale = false; p.morale = 75;
    if (S.clubs[from]) S.clubs[from].lineup = S.clubs[from].lineup.map((id) => (id === p.id ? null : id));
    S.history.push({ season: S.season, week: S.week, pid: p.id, name: p.name, from, to: toClub, fee });
    if (S.history.length > 400) S.history.splice(0, S.history.length - 400);
  }
  G.toggleForSale = function (pid) { const p = S.players[pid]; p.forSale = !p.forSale; G.save(); return p.forSale; };
  G.releasePlayer = function (pid) {
    const p = S.players[pid]; const cost = Math.round(p.wage * 8); const squad = G.squad(S.myClub);
    if (squad.length <= 16) return { ok: false, msg: 'Necesitás al menos 16 jugadores en el plantel.' };
    if (p.pos === 'GK' && squad.filter((x) => x.pos === 'GK').length <= 2) return { ok: false, msg: 'Necesitás al menos 2 arqueros.' };
    S.clubs[S.myClub].budget -= cost;
    p.club = 'libre'; p.prevClub = S.myClub; p.forSale = false;
    S.clubs[S.myClub].lineup = S.clubs[S.myClub].lineup.map((id) => (id === pid ? null : id));
    addNews(`Rescindiste el contrato de ${p.name} (costo: ${G.money(cost)}).`); G.save();
    return { ok: true, msg: `${p.name} quedó libre.` };
  };
  G.freeAgents = () => Object.values(S.players).filter((p) => p.club === 'libre');
  G.signFree = function (pid) {
    const p = S.players[pid];
    if (G.squad(S.myClub).length >= 40) return { ok: false, msg: 'Tu plantel ya tiene 40 jugadores.' };
    const bonus = Math.round(p.wage * 4);
    if (S.clubs[S.myClub].budget < bonus) return { ok: false, msg: 'No te alcanza para la prima de fichaje.' };
    S.clubs[S.myClub].budget -= bonus; p.club = S.myClub; p.morale = 70;
    addNews(`Firmó ${p.name} como jugador libre (prima ${G.money(bonus)}).`, true); G.save();
    return { ok: true, msg: `${p.name} firmó con tu club.` };
  };

  function generateOffers() {
    S.offers = S.offers.filter((o) => o.expires > S.week && S.players[o.pid] && S.players[o.pid].club === S.myClub);
    for (const p of G.squad(S.myClub)) {
      const chance = p.forSale ? 0.35 : (p.ovr >= 72 ? 0.03 : 0.01);
      if (Math.random() > chance || S.offers.some((o) => o.pid === p.id)) continue;
      const buyers = Object.keys(S.clubs).filter((id) => id !== S.myClub && S.clubs[id].budget > p.value * 0.8 && G.squad(id).length < 36 && (G.divisionOf(id) === 1 || p.ovr < 70));
      if (!buyers.length) continue;
      const buyer = weightedPick(buyers, (id) => S.clubs[id].rep);
      const fee = Math.round(p.value * rand(p.forSale ? 0.75 : 0.95, p.forSale ? 1.1 : 1.35) / 5) * 5;
      S.offers.push({ id: 'o' + Date.now() + Math.random().toString(36).slice(2, 6), pid: p.id, club: buyer, fee, expires: S.week + 3 });
      addNews(`${G.clubName(buyer)} ofrece ${G.money(fee)} por ${p.name}.`, true);
    }
  }
  G.answerOffer = function (offerId, accept) {
    const o = S.offers.find((x) => x.id === offerId); if (!o) return { ok: false, msg: 'La oferta ya no existe.' };
    const p = S.players[o.pid];
    if (!accept) { S.offers = S.offers.filter((x) => x.id !== offerId); addNews(`Rechazaste la oferta de ${G.clubName(o.club)} por ${p.name}.`); p.morale = clamp(p.morale - 3, 20, 100); G.save(); return { ok: true, msg: 'Oferta rechazada.' }; }
    const squad = G.squad(S.myClub);
    if (squad.length <= 16) return { ok: false, msg: 'No podés quedarte con menos de 16 jugadores.' };
    if (p.pos === 'GK' && squad.filter((x) => x.pos === 'GK').length <= 2) return { ok: false, msg: 'No podés quedarte con menos de 2 arqueros.' };
    S.offers = S.offers.filter((x) => x.id !== offerId);
    transfer(p, o.club, o.fee);
    addNews(`Vendiste a ${p.name} a ${G.clubName(o.club)} por ${G.money(o.fee)}.`, true); G.save();
    return { ok: true, msg: `${p.name} fue vendido.` };
  };

  function aiTransfers() {
    const ai = Object.keys(S.clubs).filter((id) => id !== S.myClub);
    for (const id of ai) {
      if (S.clubs[id].budget >= 0) continue;
      const squad = G.squad(id); if (squad.length <= 20) continue;
      const p = [...squad].filter((x) => x.pos !== 'GK').sort((a, b) => b.wage - a.wage)[1]; if (!p) continue;
      const buyers = ai.filter((b) => b !== id && S.clubs[b].budget > p.value && G.wageBill(b) + p.wage < G.tvIncome(b) * 1.3 && G.squad(b).length < 34);
      if (buyers.length) { const b = pick(buyers); const fee = Math.round(p.value * rand(0.8, 1.05) / 5) * 5; transfer(p, b, fee); addNews(`Mercado: ${G.clubName(id)} vende a ${p.name} a ${G.clubName(b)} por ${G.money(fee)}.`); }
      else if (Math.random() < 0.5) { const cheap = [...squad].sort((a, b) => a.ovr - b.ovr)[0]; cheap.prevClub = id; cheap.club = 'libre'; S.clubs[id].lineup = S.clubs[id].lineup.map((x) => (x === cheap.id ? null : x)); }
    }
    if (Math.random() < 0.55) {
      const cands = ai.filter((id) => S.clubs[id].budget > 0 && G.squad(id).length < 34);
      const buyer = cands.length ? weightedPick(cands, (id) => Math.sqrt(S.clubs[id].budget)) : null;
      if (buyer) {
        const room = G.tvIncome(buyer) * 1.25 + (S.clubs[buyer].sponsor ? S.clubs[buyer].sponsor.perWeek : 0) - G.wageBill(buyer);
        const targets = Object.values(S.players).filter((p) => p.club !== S.myClub && p.club !== buyer && p.club !== 'libre' && p.value <= S.clubs[buyer].budget * 0.6 && p.wage <= room && G.squad(p.club).length > 22 && p.pos !== 'GK');
        if (targets.length) {
          const p = weightedPick(targets, (x) => Math.pow(x.ovr / 60, 6));
          const fee = Math.round(p.value * rand(1, 1.3) / 5) * 5; const from = p.club;
          transfer(p, buyer, fee); addNews(`Mercado: ${p.name} pasa de ${G.clubName(from)} a ${G.clubName(buyer)} por ${G.money(fee)}.`);
        }
      }
    }
    for (const fa of G.freeAgents()) {
      const c = ai.find((x) => G.squad(x).length < 22);
      if (!c || Math.random() < 0.5) break;
      fa.club = c;
    }
  }

  // Los clubes de la IA ajustan su masa salarial a lo que pueden pagar.
  function aiBalanceWages(id) {
    const club = S.clubs[id];
    const income = () => G.tvIncome(id) + (club.sponsor ? club.sponsor.perWeek : 0) + club.capacity * 0.45 * club.ticketPrice / 2000;
    let guard = 0;
    while ((G.wageBill(id) > income() * 1.15 || club.budget < 0) && G.squad(id).length > 22 && guard++ < 12) {
      const squad = G.squad(id).sort((a, b) => b.ovr - a.ovr);
      const p = squad.slice(3).filter((x) => x.pos !== 'GK').sort((a, b) => b.wage - a.wage)[0]; if (!p) break;
      const buyers = Object.keys(S.clubs).filter((b) => b !== id && b !== S.myClub && S.clubs[b].budget > p.value && G.wageBill(b) + p.wage < G.tvIncome(b) * 1.3 && G.squad(b).length < 32);
      if (buyers.length) { const b = pick(buyers); const fee = Math.round(p.value * rand(0.7, 0.95) / 5) * 5; transfer(p, b, fee); }
      else { p.prevClub = id; p.club = 'libre'; p.wage = Math.max(1.5, Math.round(p.wage * 0.6 * 10) / 10); }
    }
  }

  // ---------- Fin de temporada ----------
  G.seasonSummary = function () {
    const t1 = G.table(1), t2 = G.table(2);
    const myDiv = G.divisionOf(S.myClub);
    const myPos = G.position(S.myClub);
    const players = Object.values(S.players).filter((p) => p.club !== 'libre');
    const scorers = (div) => players.filter((p) => S.divisions[div].includes(p.club)).sort((a, b) => b.stats.goals - a.stats.goals).slice(0, 5);
    return {
      champ1: t1[0].id, champ2: t2[0].id, cupChamp: S.cup.champion, myDiv, myPos, objective: objectivePos(S.myClub),
      relegated: t1.slice(-RELEGATED).map((r) => r.id), promoted: t2.slice(0, RELEGATED).map((r) => r.id),
      scorers1: scorers(1), scorers2: scorers(2),
    };
  };

  G.startNewSeason = function () {
    const sum = G.seasonSummary();
    const t1 = G.table(1), t2 = G.table(2);
    // premios de liga
    t1.forEach((r, i) => { S.clubs[r.id].budget += Math.round((t1.length - i) * 110 + (i === 0 ? 3000 : 0)); });
    t2.forEach((r, i) => { S.clubs[r.id].budget += Math.round((t2.length - i) * 25 + (i < 2 ? 800 : 0)); });
    // sponsors: premio por objetivo y fin de contratos
    for (const id of Object.keys(S.clubs)) {
      const club = S.clubs[id];
      if (club.sponsor) {
        if (club.sponsor.objBonus && G.position(id) <= objectivePos(id)) { club.budget += club.sponsor.objBonus; if (id === S.myClub) addNews(`${club.sponsor.brand} paga ${G.money(club.sponsor.objBonus)} por cumplir el objetivo.`, true); }
        club.sponsor.seasonsLeft = (club.sponsor.seasonsLeft || club.sponsor.seasons) - 1;
        if (club.sponsor.seasonsLeft <= 0) club.sponsor = id === S.myClub ? null : makeSponsorOffer(id, 'seguro');
      }
      if (club.stadiumSponsor) { club.stadiumSponsor.seasonsLeft--; if (club.stadiumSponsor.seasonsLeft <= 0) { if (id === S.myClub) addNews(`Terminó el contrato del nombre del estadio: vuelve a llamarse ${clubData(id).stadium}.`, true); club.stadiumSponsor = null; } }
    }
    // reputación
    t1.forEach((r, i) => { const c = S.clubs[r.id]; c.rep = clamp(c.rep + (i < 3 ? 2 : i < 8 ? 1 : i >= t1.length - 5 ? -1 : 0), 25, 99); });
    t2.forEach((r, i) => { const c = S.clubs[r.id]; c.rep = clamp(c.rep + (i < 2 ? 3 : i >= t2.length - 6 ? -1 : 0), 20, 99); });
    for (const c of Object.values(S.clubs)) if (c.stadium && c.stadium.facilities.museo) c.rep = clamp(c.rep + 1, 20, 99);
    if (sum.cupChamp) S.clubs[sum.cupChamp].rep = clamp(S.clubs[sum.cupChamp].rep + 2, 20, 99);
    S.titles.push({ season: S.season, champ1: sum.champ1, champ2: sum.champ2, cup: sum.cupChamp, myDiv: sum.myDiv, myPos: sum.myPos });
    // ascensos y descensos
    S.divisions[1] = S.divisions[1].filter((id) => !sum.relegated.includes(id)).concat(sum.promoted);
    S.divisions[2] = S.divisions[2].filter((id) => !sum.promoted.includes(id)).concat(sum.relegated);
    for (const id of Object.keys(S.clubs)) S.clubs[id].parachute = 0;
    for (const id of sum.relegated) { const rep = S.clubs[id].rep; S.clubs[id].parachute = Math.round((45 + rep * rep * 0.055) * 0.5); }
    if (sum.promoted.includes(S.myClub)) addNews(`🎉 ¡ASCENSO! ${clubData(S.myClub).name} vuelve a la Liga Profesional.`, true);
    if (sum.relegated.includes(S.myClub)) addNews(`Descendimos a la Primera Nacional. Toca reconstruir.`, true);
    // evolución de jugadores
    const retired = [];
    for (const p of Object.values(S.players)) {
      const club = S.clubs[p.club]; const coach = club ? club.staff.entrenador : 2;
      p.age++;
      if (p.age <= 23) p.ovr = Math.min(p.pot, p.ovr + randInt(1, 4) + (coach >= 4 ? 1 : 0));
      else if (p.age <= 27) p.ovr = Math.min(p.pot, p.ovr + randInt(0, 2));
      else if (p.age >= 32) p.ovr = Math.max(40, p.ovr - Math.max(0, randInt(1, p.age >= 35 ? 5 : 3) - (coach >= 4 ? 1 : 0)));
      const avg = p.stats.apps ? p.stats.ratingSum / p.stats.apps : 0;
      if (p.stats.apps >= 10 && avg >= 7) p.ovr = Math.min(p.pot + 2, p.ovr + 1);
      p.pot = Math.max(p.pot, p.ovr);
      p.value = valueFromRating(p.ovr, p.pot, p.age);
      p.wage = Math.max(1.5, Math.round((p.wage * 0.6 + wageFromValue(p.value, p.ovr) * 0.4) * 10) / 10);
      p.stats = emptyStats(); p.fitness = 100; p.injury = 0; p.suspended = 0; p.yellowsAcc = 0;
      if ((p.age >= 37 && Math.random() < 0.55) || p.age >= 40) retired.push(p);
    }
    for (const p of retired) { if (p.club === S.myClub) addNews(`${p.name} anunció su retiro a los ${p.age} años.`); delete S.players[p.id]; }
    // inferiores
    S.youthPool = [];
    for (const id of Object.keys(S.clubs)) {
      const intake = youthIntake(id);
      if (id === S.myClub) { S.youthPool = intake; addNews(`Llegaron ${intake.length} juveniles nuevos de las inferiores. Revisalos en Club → Inferiores.`, true); continue; }
      const size = G.squad(id).length;
      const take = size >= 30 ? 0 : Math.max(1, 24 - size);
      intake.sort((a, b) => b.pot - a.pot).slice(0, take).forEach((p) => { S.players[p.id] = p; });
    }
    for (const id of Object.keys(S.clubs)) if (id !== S.myClub) aiBalanceWages(id);
    for (const id of Object.keys(S.clubs)) { S.clubs[id].season = { income: 0, expense: 0 }; autoLineup(id); }
    S.season++; S.week = 0; S.offers = [];
    setupSeason();
    if (!S.clubs[S.myClub].sponsor) { S.sponsorOffers = sponsorOffersFor(S.myClub); addNews('Tenés nuevas ofertas de sponsor de camiseta (Club → Sponsors).', true); }
    addNews(`Arranca la temporada ${S.season} en la ${G.divisionName(G.divisionOf(S.myClub))}. Objetivo: ${objectiveText(S.myClub)}.`, true);
    G.save();
  };

  G.money = function (k) {
    const neg = k < 0; const a = Math.abs(k);
    const s = a >= 1000 ? `€${(a / 1000).toLocaleString('es-AR', { maximumFractionDigits: 2 })} M` : `€${Math.round(a).toLocaleString('es-AR')} mil`;
    return neg ? '-' + s : s;
  };
  G.crestUrl = (clubId) => { const c = clubData(clubId); return c && c.tm ? `https://img.a.transfermarkt.technology/wappen/head/${c.tm}.png` : null; };

  Object.assign(G, { FORMATIONS, FORMATION_XY, POS_NAMES, POS_SHORT, POS_GROUP, POS_ORDER, MENTALITY, fitFactor, valueFromRating, RELEGATED });
  window.Game = G;
})();
