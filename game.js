// Motor del juego: datos, valoraciones, fixture, simulación, fichajes y finanzas.
// Todo el dinero se maneja en miles de euros (k€).
(function () {
  'use strict';

  const SAVE_KEY = 'manager-lpf-save-v1';
  const START_SEASON = 2027;

  // ---------- Utilidades ----------
  const rand = (a, b) => a + Math.random() * (b - a);
  const randInt = (a, b) => Math.floor(rand(a, b + 1));
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0) / 4294967295; // 0..1 determinístico
  }
  function poisson(lambda) {
    const L = Math.exp(-lambda); let k = 0, p = 1;
    do { k++; p *= Math.random(); } while (p > L);
    return k - 1;
  }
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
  // Peso ofensivo y defensivo de cada puesto en la cancha.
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
  // Coordenadas (x%, y%) de cada puesto para dibujar la cancha (y=0 arco rival).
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

  // ---------- Valoraciones ----------
  function ratingFromValue(valueK, age, name) {
    const v = Math.max(valueK, 20);
    let ovr = 63 + 9 * Math.log10(v / 500);
    if (age > 30) ovr += Math.min(8, (age - 30) * 1.3); // los veteranos valen menos de lo que juegan
    if (age < 21) ovr -= (21 - age) * 0.8;               // los juveniles valen más de lo que juegan
    ovr += (hash(name) - 0.5) * 4;
    ovr = Math.round(clamp(ovr, 45, 88));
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
    // sueldo por fecha (k€)
    return Math.max(2, Math.round((valueK * 0.0035 + Math.pow(Math.max(ovr - 50, 0), 2) * 0.02) * 10) / 10);
  }

  // ---------- Nombres para juveniles (únicos ficticios del juego) ----------
  const FIRST = ['Thiago', 'Bautista', 'Benjamín', 'Mateo', 'Valentín', 'Santino', 'Joaquín', 'Lautaro', 'Tomás', 'Franco', 'Facundo', 'Agustín', 'Bruno', 'Ian', 'Gael', 'Felipe', 'Nicolás', 'Juan Cruz', 'Lisandro', 'Dylan', 'Máximo', 'Lucas', 'Ramiro', 'Gonzalo', 'Emiliano', 'Julián', 'Ciro', 'Tiziano', 'Alejo', 'Kevin'];
  const LAST = ['González', 'Rodríguez', 'Gómez', 'Fernández', 'López', 'Díaz', 'Martínez', 'Pérez', 'Romero', 'Sosa', 'Álvarez', 'Torres', 'Ruiz', 'Ramírez', 'Flores', 'Acosta', 'Benítez', 'Medina', 'Herrera', 'Aguirre', 'Giménez', 'Molina', 'Castro', 'Ortiz', 'Silva', 'Ledesma', 'Vega', 'Ríos', 'Peralta', 'Domínguez', 'Quiroga', 'Cabrera', 'Godoy', 'Ferreyra', 'Juárez'];

  // ---------- Estado ----------
  let S = null; // estado de la partida
  const G = {};

  function parsePlayers() {
    const out = {}; let club = null;
    for (const line of window.PLAYERS_RAW.split('\n')) {
      const l = line.trim(); if (!l) continue;
      if (l.startsWith('#')) { club = l.slice(1); out[club] = []; continue; }
      const [name, pos, age, nat, value] = l.split(';');
      out[club].push({ name, pos, age: +age, nat, value: +value });
    }
    return out;
  }

  function newPlayer(p, clubId, id) {
    const { ovr, pot } = ratingFromValue(p.value, p.age, p.name);
    const value = p.value > 0 ? p.value : valueFromRating(ovr, pot, p.age);
    return {
      id, name: p.name, pos: p.pos, age: p.age, nat: p.nat, ovr, pot, value,
      wage: wageFromValue(value, ovr), club: clubId, fitness: 100, morale: 70, injury: 0, suspended: 0,
      forSale: false, stats: { apps: 0, goals: 0, assists: 0, yellows: 0, reds: 0, ratingSum: 0 }, yellowsAcc: 0,
    };
  }

  G.newGame = function (myClubId) {
    const raw = parsePlayers();
    S = { version: 1, season: START_SEASON, round: 0, myClub: myClubId, nextPid: 1, players: {}, clubs: {}, fixtures: [], news: [], offers: [], history: [], finance: [] };
    for (const c of window.CLUBS_DATA) {
      const list = raw[c.id] || [];
      const ids = [];
      for (const p of list) { const id = 'p' + S.nextPid++; S.players[id] = newPlayer(p, c.id, id); ids.push(id); }
      const squadValue = ids.reduce((s, id) => s + S.players[id].value, 0);
      S.clubs[c.id] = {
        id: c.id, budget: Math.round(squadValue * 0.08 + c.rep * 25),
        formation: c.id === myClubId ? '4-3-3' : pick(['4-3-3', '4-4-2', '4-2-3-1', '4-4-2 rombo', '4-1-4-1']),
        mentality: 'equilibrada', lineup: [], ticketPrice: Math.round(4 + c.rep / 12), season: { income: 0, expense: 0 },
      };
      autoLineup(c.id);
    }
    S.fixtures = makeFixtures(window.CLUBS_DATA.map((c) => c.id));
    addNews(`¡Bienvenido a ${clubData(myClubId).name}! La directiva espera ${objectiveText(myClubId)}.`);
    G.save();
    return S;
  };

  G.state = () => S;
  G.save = function () { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { console.warn('No se pudo guardar', e); } };
  G.load = function () { try { const t = localStorage.getItem(SAVE_KEY); if (t) { S = JSON.parse(t); return true; } } catch (e) { console.warn(e); } return false; };
  G.hasSave = () => !!localStorage.getItem(SAVE_KEY);
  G.deleteSave = () => { localStorage.removeItem(SAVE_KEY); S = null; };
  G.exportSave = () => JSON.stringify(S);
  G.importSave = function (text) { const obj = JSON.parse(text); if (!obj || !obj.players || !obj.clubs) throw new Error('Archivo inválido'); S = obj; G.save(); };

  function clubData(id) { return window.CLUBS_DATA.find((c) => c.id === id); }
  G.clubData = clubData;
  G.squad = (clubId) => Object.values(S.players).filter((p) => p.club === clubId);
  G.player = (id) => S.players[id];

  function addNews(text, important) { S.news.unshift({ season: S.season, round: S.round, text, important: !!important }); if (S.news.length > 120) S.news.length = 120; }
  G.addNews = addNews;

  // ---------- Objetivos de la directiva ----------
  function repRank(clubId) { const sorted = [...window.CLUBS_DATA].sort((a, b) => b.rep - a.rep); return sorted.findIndex((c) => c.id === clubId) + 1; }
  function objectivePos(clubId) { const r = repRank(clubId); return r <= 3 ? 3 : r <= 8 ? 8 : r <= 16 ? 15 : r <= 24 ? 22 : 27; }
  function objectiveText(clubId) {
    const p = objectivePos(clubId);
    return p <= 3 ? 'pelear el campeonato (terminar entre los 3 primeros)' : p <= 8 ? 'clasificar a copas (top 8)' : p <= 15 ? 'terminar en la mitad de arriba' : p <= 22 ? 'una campaña tranquila (top 22)' : 'evitar los últimos puestos';
  }
  G.objectiveText = objectiveText; G.objectivePos = objectivePos;

  // ---------- Alineaciones ----------
  function available(p) { return p.injury === 0 && p.suspended === 0; }
  G.available = available;
  function effRating(p, slotPos) { return p.ovr * fitFactor(p.pos, slotPos) * (0.75 + 0.25 * p.fitness / 100); }
  G.effRating = effRating;

  function autoLineup(clubId) {
    const club = S.clubs[clubId];
    const slots = FORMATIONS[club.formation];
    const pool = G.squad(clubId).filter(available);
    const used = new Set(); const lineup = new Array(slots.length).fill(null);
    // Primero los puestos más específicos (arquero y laterales), luego el resto.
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
    const seen = new Set();
    let broken = false;
    club.lineup = club.lineup.map((id) => {
      const p = S.players[id];
      if (!p || p.club !== clubId || !available(p) || seen.has(id)) { broken = true; return null; }
      seen.add(id); return id;
    });
    if (broken) {
      // completar huecos con el mejor disponible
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

  G.setFormation = function (clubId, f) {
    const club = S.clubs[clubId]; club.formation = f; autoLineup(clubId); G.save();
  };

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
    const missing = club.lineup.filter((x) => !x).length; // jugar con menos de 11
    const [ma, md] = MENTALITY[club.mentality] || [1, 1];
    const att = (aS / Math.max(aW, 1)) * ma - missing * 3;
    const def = ((dS + gk * 2.2) / (dW + 2.2)) * md - missing * 3;
    return { att, def, mid: midN ? mid / midN : (att + def) / 2, gk };
  }
  G.teamStrength = teamStrength;

  // ---------- Fixture ----------
  function makeFixtures(ids) {
    const teams = [...ids].sort(() => Math.random() - 0.5);
    if (teams.length % 2) teams.push(null);
    const n = teams.length; const rounds = [];
    const arr = [...teams];
    for (let r = 0; r < n - 1; r++) {
      const matches = [];
      for (let i = 0; i < n / 2; i++) {
        const a = arr[i], b = arr[n - 1 - i];
        if (a && b) {
          const home = (r + i) % 2 === 0 ? a : b; const away = home === a ? b : a;
          matches.push({ h: home, a: away, hg: null, ag: null, played: false });
        }
      }
      rounds.push(matches);
      arr.splice(1, 0, arr.pop()); // rotación del método del círculo
    }
    return rounds;
  }
  G.totalRounds = () => S.fixtures.length;
  G.nextMatch = function (clubId) {
    const round = S.fixtures[S.round]; if (!round) return null;
    return round.find((m) => m.h === clubId || m.a === clubId) || null;
  };

  // ---------- Tabla ----------
  G.table = function () {
    const t = {};
    for (const c of window.CLUBS_DATA) t[c.id] = { id: c.id, pj: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0, pts: 0, form: [] };
    for (const round of S.fixtures) for (const m of round) {
      if (!m.played) continue;
      const H = t[m.h], A = t[m.a];
      H.pj++; A.pj++; H.gf += m.hg; H.gc += m.ag; A.gf += m.ag; A.gc += m.hg;
      if (m.hg > m.ag) { H.g++; A.p++; H.pts += 3; H.form.push('G'); A.form.push('P'); }
      else if (m.hg < m.ag) { A.g++; H.p++; A.pts += 3; A.form.push('G'); H.form.push('P'); }
      else { H.e++; A.e++; H.pts++; A.pts++; H.form.push('E'); A.form.push('E'); }
    }
    return Object.values(t).sort((x, y) => y.pts - x.pts || (y.gf - y.gc) - (x.gf - x.gc) || y.gf - x.gf || clubData(x.id).name.localeCompare(clubData(y.id).name));
  };
  G.position = (clubId) => G.table().findIndex((r) => r.id === clubId) + 1;

  // ---------- Simulación de partido ----------
  function simulateMatch(m) {
    const H = teamStrength(m.h), A = teamStrength(m.a);
    const homeAdv = 1.12;
    let lh = 1.12 * Math.exp((H.att - A.def) / 12) * homeAdv * (1 + (H.mid - A.mid) / 120);
    let la = 0.92 * Math.exp((A.att - H.def) / 12) * (1 + (A.mid - H.mid) / 120);
    lh = clamp(lh, 0.15, 4.5); la = clamp(la, 0.15, 4.5);
    const hg = poisson(lh), ag = poisson(la);
    const possH = Math.round(clamp(50 + (H.mid - A.mid) * 1.2 + rand(-4, 4) + 2, 28, 72));
    const events = [];
    const lineupH = S.clubs[m.h].lineup.filter(Boolean), lineupA = S.clubs[m.a].lineup.filter(Boolean);
    const slotsH = FORMATIONS[S.clubs[m.h].formation], slotsA = FORMATIONS[S.clubs[m.a].formation];
    const addGoals = (n, clubId, lineup, slots) => {
      const club = S.clubs[clubId];
      for (let i = 0; i < n; i++) {
        const idx = club.lineup.map((id, k) => ({ id, slot: slots[k] })).filter((x) => x.id);
        const scorer = weightedPick(idx, (x) => (SLOT_W[x.slot][0] ** 2) * Math.pow(S.players[x.id].ovr / 60, 3) + 0.01);
        const others = idx.filter((x) => x.id !== scorer.id);
        const assist = Math.random() < 0.75 ? weightedPick(others, (x) => SLOT_W[x.slot][0] * Math.pow(S.players[x.id].ovr / 60, 2) + 0.02) : null;
        const pen = Math.random() < 0.1;
        events.push({ min: randInt(1, 90), type: 'goal', club: clubId, player: scorer.id, assist: pen ? null : assist && assist.id, pen });
      }
    };
    addGoals(hg, m.h, lineupH, slotsH); addGoals(ag, m.a, lineupA, slotsA);
    for (const [clubId, lineup] of [[m.h, lineupH], [m.a, lineupA]]) {
      for (const id of lineup) {
        if (Math.random() < 0.075) events.push({ min: randInt(5, 90), type: 'yellow', club: clubId, player: id });
        else if (Math.random() < 0.007) events.push({ min: randInt(10, 90), type: 'red', club: clubId, player: id });
      }
      if (Math.random() < 0.09) events.push({ min: randInt(3, 88), type: 'injury', club: clubId, player: pick(lineup), weeks: randInt(1, 6) });
    }
    events.sort((x, y) => x.min - y.min);
    // Un expulsado no hace goles después de su roja: los reasignamos a otro compañero.
    const sentOff = {};
    for (const e of events) {
      if (e.type === 'red') sentOff[e.player] = e.min;
      if (e.type === 'goal' && sentOff[e.player] !== undefined) {
        const lineup = e.club === m.h ? lineupH : lineupA;
        const alt = lineup.filter((id) => sentOff[id] === undefined);
        if (alt.length) e.player = pick(alt);
      }
    }
    m.hg = hg; m.ag = ag; m.played = true; m.events = events; m.possH = possH;
    m.shotsH = Math.max(hg + randInt(2, 6), Math.round(lh * 4 + rand(0, 4))); m.shotsA = Math.max(ag + randInt(2, 6), Math.round(la * 4 + rand(0, 4)));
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
    applyMatchEffects(m, lineupH.concat(lineupA));
  }

  function applyMatchEffects(m, played) {
    const playedSet = new Set(played);
    for (const p of Object.values(S.players)) {
      if (p.club !== m.h && p.club !== m.a) continue;
      if (playedSet.has(p.id)) {
        p.stats.apps++; p.stats.ratingSum += m.ratings[p.id] || 6;
        p.fitness = clamp(p.fitness - randInt(14, 22) - (p.age > 31 ? 4 : 0), 30, 100);
      }
    }
    for (const e of m.events) {
      const p = S.players[e.player]; if (!p) continue;
      if (e.type === 'goal') { p.stats.goals++; if (e.assist && S.players[e.assist]) S.players[e.assist].stats.assists++; }
      if (e.type === 'yellow') { p.stats.yellows++; p.yellowsAcc++; if (p.yellowsAcc >= 5) { p.suspended = Math.max(p.suspended, 1); p.yellowsAcc = 0; if (p.club === S.myClub) addNews(`${p.name} llegó a 5 amarillas y se pierde la próxima fecha.`); } }
      if (e.type === 'red') { p.stats.reds++; p.suspended = Math.max(p.suspended, randInt(1, 3)); if (p.club === S.myClub) addNews(`${p.name} fue expulsado y tiene ${p.suspended} fecha(s) de suspensión.`, true); }
      if (e.type === 'injury') { p.injury = Math.max(p.injury, e.weeks); if (p.club === S.myClub) addNews(`${p.name} se lesionó: ${e.weeks} fecha(s) afuera.`, true); }
    }
    // moral según resultado
    const res = m.hg === m.ag ? [0, 0] : m.hg > m.ag ? [4, -4] : [-4, 4];
    for (const p of Object.values(S.players)) {
      if (p.club === m.h) p.morale = clamp(p.morale + res[0] + (playedSet.has(p.id) ? 1 : -1), 20, 100);
      if (p.club === m.a) p.morale = clamp(p.morale + res[1] + (playedSet.has(p.id) ? 1 : -1), 20, 100);
    }
  }

  // ---------- Finanzas ----------
  function weeklyFinances(round) {
    for (const c of window.CLUBS_DATA) {
      const club = S.clubs[c.id];
      const wages = G.squad(c.id).reduce((s, p) => s + p.wage, 0);
      const tv = G.tvIncome(c.id);
      let gate = 0;
      const m = round.find((x) => x.h === c.id);
      if (m) {
        const pos = G.position(c.id);
        const demand = clamp(0.45 + c.rep / 200 + (15 - pos) / 60 - (club.ticketPrice - (4 + c.rep / 12)) * 0.03, 0.15, 1);
        const attendance = Math.round(c.capacity * demand);
        gate = Math.round(attendance * club.ticketPrice / 1000);
        m.attendance = attendance;
      }
      const income = tv + gate, expense = Math.round(wages);
      club.budget = Math.round(club.budget + income - expense);
      club.season.income += income; club.season.expense += expense;
      if (c.id === S.myClub) S.finance.push({ season: S.season, round: S.round + 1, tv, gate, wages: expense, balance: club.budget });
    }
    if (S.finance.length > 200) S.finance.splice(0, S.finance.length - 200);
  }

  // ---------- Jugar fecha ----------
  G.playRound = function () {
    const round = S.fixtures[S.round]; if (!round) return null;
    for (const c of window.CLUBS_DATA) if (c.id !== S.myClub) { aiAdjust(c.id); autoLineup(c.id); }
    validateLineup(S.myClub);
    for (const m of round) simulateMatch(m);
    weeklyFinances(round);
    // recuperación
    for (const p of Object.values(S.players)) {
      p.fitness = clamp(p.fitness + randInt(12, 18), 0, 100);
      if (p.injury > 0) p.injury--;
    }
    // las suspensiones se cumplen en la fecha siguiente: bajamos las que ya existían antes de esta fecha
    for (const m of round) for (const p of Object.values(S.players)) {
      if ((p.club === m.h || p.club === m.a) && p.suspended > 0 && !(m.events || []).some((e) => e.player === p.id && (e.type === 'red' || e.type === 'yellow'))) p.suspended--;
    }
    const my = round.find((m) => m.h === S.myClub || m.a === S.myClub);
    S.round++;
    aiTransfers(); generateOffers();
    if (S.round >= S.fixtures.length) S.seasonOver = true;
    G.save();
    return { round, my };
  };

  function aiAdjust(clubId) {
    const club = S.clubs[clubId];
    // las IA alternan mentalidad según rival y localía: simple
    club.mentality = Math.random() < 0.15 ? pick(['defensiva', 'ofensiva']) : 'equilibrada';
  }

  // ---------- Mercado ----------
  G.askingPrice = function (p) {
    const squad = G.squad(p.club).sort((a, b) => b.ovr - a.ovr);
    const rank = squad.findIndex((x) => x.id === p.id);
    let f = 1.15;
    if (rank < 11) f += 0.3; if (rank < 4) f += 0.25;
    if (p.age <= 22) f += 0.2;
    if (p.forSale) f = 0.9;
    return Math.round(p.value * f / 5) * 5;
  };

  G.canBuy = function (p) {
    const me = S.clubs[S.myClub];
    if (p.club === S.myClub) return 'Ya es tuyo.';
    if (G.squad(S.myClub).length >= 40) return 'Tu plantel ya tiene 40 jugadores.';
    const theirs = G.squad(p.club);
    if (theirs.length <= 18) return 'El club no quiere desprenderse de más jugadores (plantel corto).';
    if (p.pos === 'GK' && theirs.filter((x) => x.pos === 'GK').length <= 2) return 'No venden arqueros: les quedarían menos de 2.';
    if (me.budget <= 0) return 'No tenés presupuesto.';
    return null;
  };

  G.makeOffer = function (pid, fee) {
    const p = S.players[pid];
    const err = G.canBuy(p); if (err) return { ok: false, msg: err };
    const me = S.clubs[S.myClub];
    if (fee > me.budget) return { ok: false, msg: 'No te alcanza el presupuesto.' };
    const ask = G.askingPrice(p);
    if (fee >= ask || (fee >= ask * 0.9 && Math.random() < 0.5)) {
      transfer(p, S.myClub, fee);
      p.wage = Math.round(p.wage * 1.15 * 10) / 10;
      addNews(`¡Fichaje! ${p.name} llega desde ${clubData(p.prevClub).name} por ${G.money(fee)}.`, true);
      G.save();
      return { ok: true, msg: `${p.name} es nuevo jugador de ${clubData(S.myClub).name}.` };
    }
    return { ok: false, msg: `${clubData(p.club).name} rechazó la oferta. Pretenden cerca de ${G.money(ask)}.`, ask };
  };

  function transfer(p, toClub, fee) {
    const from = p.club;
    S.clubs[from].budget += fee; S.clubs[toClub].budget -= fee;
    p.prevClub = from; p.club = toClub; p.forSale = false; p.morale = 75;
    S.clubs[from].lineup = S.clubs[from].lineup.map((id) => (id === p.id ? null : id));
    S.history.push({ season: S.season, round: S.round, pid: p.id, name: p.name, from, to: toClub, fee });
  }

  G.toggleForSale = function (pid) { const p = S.players[pid]; p.forSale = !p.forSale; G.save(); return p.forSale; };

  G.releasePlayer = function (pid) {
    const p = S.players[pid];
    const cost = Math.round(p.wage * 8);
    const squad = G.squad(S.myClub);
    if (squad.length <= 16) return { ok: false, msg: 'Necesitás al menos 16 jugadores en el plantel.' };
    if (p.pos === 'GK' && squad.filter((x) => x.pos === 'GK').length <= 2) return { ok: false, msg: 'Necesitás al menos 2 arqueros.' };
    S.clubs[S.myClub].budget -= cost;
    p.club = 'libre'; p.prevClub = S.myClub; p.forSale = false;
    S.clubs[S.myClub].lineup = S.clubs[S.myClub].lineup.map((id) => (id === pid ? null : id));
    addNews(`Rescindiste el contrato de ${p.name} (costo: ${G.money(cost)}).`);
    G.save();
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
    // Ofertas de clubes de la IA por tus jugadores
    S.offers = S.offers.filter((o) => o.expires > S.round && S.players[o.pid] && S.players[o.pid].club === S.myClub);
    const mine = G.squad(S.myClub);
    for (const p of mine) {
      const chance = p.forSale ? 0.35 : (p.ovr >= 72 ? 0.03 : 0.01);
      if (Math.random() > chance) continue;
      if (S.offers.some((o) => o.pid === p.id)) continue;
      const buyers = window.CLUBS_DATA.filter((c) => c.id !== S.myClub && S.clubs[c.id].budget > p.value * 0.8 && G.squad(c.id).length < 36);
      if (!buyers.length) continue;
      const buyer = weightedPick(buyers, (c) => c.rep);
      const fee = Math.round(p.value * rand(p.forSale ? 0.75 : 0.95, p.forSale ? 1.1 : 1.35) / 5) * 5;
      S.offers.push({ id: 'o' + Date.now() + Math.random().toString(36).slice(2, 6), pid: p.id, club: buyer.id, fee, expires: S.round + 3 });
      addNews(`${buyer.name} ofrece ${G.money(fee)} por ${p.name}.`, true);
    }
  }

  G.answerOffer = function (offerId, accept) {
    const o = S.offers.find((x) => x.id === offerId); if (!o) return { ok: false, msg: 'La oferta ya no existe.' };
    S.offers = S.offers.filter((x) => x.id !== offerId);
    const p = S.players[o.pid];
    if (!accept) { addNews(`Rechazaste la oferta de ${clubData(o.club).name} por ${p.name}.`); p.morale = clamp(p.morale - 3, 20, 100); G.save(); return { ok: true, msg: 'Oferta rechazada.' }; }
    const squad = G.squad(S.myClub);
    if (squad.length <= 16) return { ok: false, msg: 'No podés quedarte con menos de 16 jugadores.' };
    if (p.pos === 'GK' && squad.filter((x) => x.pos === 'GK').length <= 2) return { ok: false, msg: 'No podés quedarte con menos de 2 arqueros.' };
    transfer(p, o.club, o.fee);
    addNews(`Vendiste a ${p.name} a ${clubData(o.club).name} por ${G.money(o.fee)}.`, true);
    G.save();
    return { ok: true, msg: `${p.name} fue vendido.` };
  };

  G.tvIncome = (clubId) => { const c = clubData(clubId); return Math.round(60 + c.rep * c.rep * 0.065); };
  const wageBill = (clubId) => G.squad(clubId).reduce((s, p) => s + p.wage, 0);

  function aiTransfers() {
    // 1) Clubes de la IA en rojo: venden o liberan a su jugador más caro de los que no son titulares fijos.
    for (const c of window.CLUBS_DATA) {
      if (c.id === S.myClub || S.clubs[c.id].budget >= 0) continue;
      const squad = G.squad(c.id); if (squad.length <= 20) continue;
      const p = [...squad].filter((x) => x.pos !== 'GK').sort((a, b) => b.wage - a.wage)[1];
      if (!p) continue;
      const buyers = window.CLUBS_DATA.filter((b) => b.id !== c.id && b.id !== S.myClub && S.clubs[b.id].budget > p.value && wageBill(b.id) + p.wage < G.tvIncome(b.id) * 1.2 && G.squad(b.id).length < 34);
      if (buyers.length) {
        const b = pick(buyers); const fee = Math.round(p.value * rand(0.8, 1.05) / 5) * 5;
        transfer(p, b.id, fee); addNews(`Mercado: ${clubData(c.id).name} vende a ${p.name} a ${b.name} por ${G.money(fee)}.`);
      } else if (Math.random() < 0.5) {
        const cheap = [...squad].sort((a, b) => a.ovr - b.ovr)[0];
        cheap.prevClub = c.id; cheap.club = 'libre'; S.clubs[c.id].lineup = S.clubs[c.id].lineup.map((id) => (id === cheap.id ? null : id));
      }
    }
    // 2) Movimiento normal de mercado entre clubes de la IA.
    if (Math.random() > 0.3) return;
    const buyer = pick(window.CLUBS_DATA.filter((c) => c.id !== S.myClub && S.clubs[c.id].budget > 0 && G.squad(c.id).length < 34));
    if (!buyer) return;
    const bClub = S.clubs[buyer.id];
    const room = G.tvIncome(buyer.id) * 1.15 - wageBill(buyer.id);
    const targets = Object.values(S.players).filter((p) => p.club !== S.myClub && p.club !== buyer.id && p.club !== 'libre' && p.value <= bClub.budget * 0.6 && p.wage <= room && G.squad(p.club).length > 22 && p.pos !== 'GK');
    if (!targets.length) return;
    const p = weightedPick(targets, (x) => Math.pow(x.ovr / 60, 6));
    const fee = Math.round(p.value * rand(1, 1.3) / 5) * 5;
    const from = p.club;
    transfer(p, buyer.id, fee);
    addNews(`Mercado: ${p.name} pasa de ${clubData(from).name} a ${buyer.name} por ${G.money(fee)}.`);
    // 3) Los clubes de la IA a veces fichan libres para completar planteles cortos.
    for (const fa of G.freeAgents()) {
      const c = window.CLUBS_DATA.find((x) => x.id !== S.myClub && G.squad(x.id).length < 22);
      if (!c || Math.random() < 0.5) break;
      fa.club = c.id;
    }
  }

  // ---------- Fin de temporada ----------
  G.seasonSummary = function () {
    const table = G.table();
    const champ = table[0].id;
    const myPos = table.findIndex((r) => r.id === S.myClub) + 1;
    const players = Object.values(S.players).filter((p) => p.club !== 'libre');
    const scorers = [...players].sort((a, b) => b.stats.goals - a.stats.goals).slice(0, 5);
    return { champ, myPos, objective: objectivePos(S.myClub), scorers, table };
  };

  G.startNewSeason = function () {
    const table = G.table();
    // premios por posición
    table.forEach((r, i) => { S.clubs[r.id].budget += Math.round((30 - i) * 120 + (i === 0 ? 3000 : 0)); });
    const champ = table[0].id;
    const myPos = table.findIndex((r) => r.id === S.myClub) + 1;
    S.titles = S.titles || [];
    S.titles.push({ season: S.season, champ, myPos });
    // evolución de jugadores
    const retired = [];
    for (const p of Object.values(S.players)) {
      p.age++;
      if (p.age <= 23) p.ovr = Math.min(p.pot, p.ovr + randInt(1, 5));
      else if (p.age <= 27) p.ovr = Math.min(p.pot, p.ovr + randInt(0, 2));
      else if (p.age >= 32) p.ovr = Math.max(40, p.ovr - randInt(1, p.age >= 35 ? 5 : 3));
      const avgRating = p.stats.apps ? p.stats.ratingSum / p.stats.apps : 0;
      if (p.stats.apps >= 10 && avgRating >= 7) p.ovr = Math.min(p.pot + 2, p.ovr + 1);
      p.pot = Math.max(p.pot, p.ovr);
      p.value = valueFromRating(p.ovr, p.pot, p.age);
      p.wage = Math.max(2, Math.round((p.wage * 0.6 + wageFromValue(p.value, p.ovr) * 0.4) * 10) / 10);
      p.stats = { apps: 0, goals: 0, assists: 0, yellows: 0, reds: 0, ratingSum: 0 };
      p.fitness = 100; p.injury = 0; p.suspended = 0; p.yellowsAcc = 0;
      if (p.age >= 37 && Math.random() < 0.55 || p.age >= 40) retired.push(p);
    }
    for (const p of retired) {
      if (p.club === S.myClub) addNews(`${p.name} anunció su retiro a los ${p.age} años.`);
      delete S.players[p.id];
    }
    // juveniles: cada club suma 2 y completa hasta 24 jugadores
    for (const c of window.CLUBS_DATA) {
      const size = G.squad(c.id).length;
      const n = size >= 30 ? 0 : Math.max(1, 24 - size);
      for (let i = 0; i < n; i++) {
        const pos = pick(['GK', 'CB', 'CB', 'LB', 'RB', 'DM', 'CM', 'CM', 'AM', 'LW', 'RW', 'ST', 'ST']);
        const id = 'p' + S.nextPid++;
        const ovr = Math.round(clamp(rand(48, 58) + c.rep / 20, 45, 66));
        const pot = Math.round(clamp(ovr + rand(6, 24), ovr, 88));
        const name = `${pick(FIRST)} ${pick(LAST)}`;
        S.players[id] = { id, name, pos, age: randInt(17, 19), nat: 'Argentina', ovr, pot, value: valueFromRating(ovr, pot, 18), wage: 3, club: c.id, fitness: 100, morale: 70, injury: 0, suspended: 0, forSale: false, stats: { apps: 0, goals: 0, assists: 0, yellows: 0, reds: 0, ratingSum: 0 }, yellowsAcc: 0, youth: true };
        if (c.id === S.myClub) addNews(`Sube a Primera desde las inferiores: ${name} (${POS_NAMES[pos]}, potencial ${pot}).`);
      }
    }
    for (const c of window.CLUBS_DATA) { S.clubs[c.id].season = { income: 0, expense: 0 }; autoLineup(c.id); }
    S.season++; S.round = 0; S.seasonOver = false; S.offers = [];
    S.fixtures = makeFixtures(window.CLUBS_DATA.map((c) => c.id));
    addNews(`Arranca la temporada ${S.season}. Objetivo: ${objectiveText(S.myClub)}.`, true);
    G.save();
  };

  // ---------- Formato ----------
  G.money = function (k) {
    const neg = k < 0; const a = Math.abs(k);
    const s = a >= 1000 ? `€${(a / 1000).toLocaleString('es-AR', { maximumFractionDigits: 2 })} M` : `€${Math.round(a).toLocaleString('es-AR')} mil`;
    return neg ? '-' + s : s;
  };

  Object.assign(G, { FORMATIONS, FORMATION_XY, POS_NAMES, POS_SHORT, POS_GROUP, POS_ORDER, MENTALITY, fitFactor, valueFromRating });
  window.Game = G;
})();
