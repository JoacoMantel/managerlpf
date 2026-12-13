// Interfaz: vistas, navegación y eventos.
(function () {
  'use strict';
  const G = window.Game;
  const $app = document.getElementById('app');
  const $modal = document.getElementById('modal');
  const $modalBox = document.getElementById('modal-box');
  const $toast = document.getElementById('toast');

  const ui = { view: 'panel', squadSort: 'pos', marketFilter: { q: '', pos: '', max: '', minOvr: '', club: '', div: '' }, marketTab: 'buscar', tacticSel: null, viewClub: null, tableTab: 'd1', clubTab: 'sponsors' };

  // ---------- Helpers ----------
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const S = () => G.state();
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  function textOn(hex) { const n = parseInt(hex.slice(1), 16); const l = ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000; return l > 150 ? '#111' : '#fff'; }
  function crest(clubId, size = '') {
    const c = G.clubData(clubId); if (!c) return '';
    const url = G.crestUrl(clubId);
    return `<span class="crest ${size}" style="background:linear-gradient(135deg, ${c.colors[0]} 50%, ${c.colors[1]} 50%);color:${textOn(c.colors[0])}" title="${esc(c.name)}">${esc(c.short)}${url ? `<img src="${url}" alt="" loading="lazy" referrerpolicy="no-referrer" onload="this.parentNode.classList.add('ok')" onerror="this.remove()">` : ''}</span>`;
  }
  function ovrTag(v) { const c = v >= 75 ? 'a' : v >= 69 ? 'b' : v >= 62 ? 'c' : 'd'; return `<span class="ovr ${c}">${v}</span>`; }
  function posTag(pos) { return `<span class="pos ${G.POS_GROUP[pos]}" title="${G.POS_NAMES[pos]}">${G.POS_SHORT[pos]}</span>`; }
  function bar(v, color) { return `<span class="bar"><i style="width:${Math.max(0, Math.min(100, v))}%;${color ? 'background:' + color : ''}"></i></span>`; }
  function statusTags(p) {
    let s = '';
    if (p.injury) s += `<span class="tag inj" title="Lesionado">🩹 ${p.injury}</span>`;
    if (p.suspended) s += `<span class="tag sus" title="Suspendido">🟥 ${p.suspended}</span>`;
    if (p.forSale) s += '<span class="tag sale">En venta</span>';
    if (p.youth) s += '<span class="tag youth">Juvenil</span>';
    return s;
  }
  function stars(rep) { const n = Math.max(1, Math.round(rep / 20)); return '★'.repeat(n) + '☆'.repeat(5 - n); }
  function toast(msg) { if (!msg) return; $toast.textContent = msg; $toast.classList.remove('hidden'); clearTimeout(toast.t); toast.t = setTimeout(() => $toast.classList.add('hidden'), 3200); }
  function openModal(html, wide) { $modalBox.innerHTML = html; $modalBox.classList.toggle('wide', !!wide); $modal.classList.remove('hidden'); }
  function closeModal() { $modal.classList.add('hidden'); $modalBox.innerHTML = ''; }
  $modal.addEventListener('click', (e) => { if (e.target === $modal) closeModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });
  const avgRating = (p) => (p.stats.apps ? (p.stats.ratingSum / p.stats.apps).toFixed(2) : '-');
  const tabs = (list, cur, action) => `<div class="row" style="margin-bottom:12px">${list.map(([k, l]) => `<button class="btn sm ${cur === k ? 'primary' : ''}" data-action="${action}" data-tab="${k}">${l}</button>`).join('')}</div>`;
  const scoreText = (m) => (m.played ? `${m.hg} - ${m.ag}${m.pens ? ` <span class="muted small">(${m.pens[0]}-${m.pens[1]} p)</span>` : ''}` : '-');

  // ---------- Pantalla inicial ----------
  function renderStart() {
    const group = (div) => [...window.CLUBS_DATA].filter((c) => c.div === div).sort((a, b) => b.rep - a.rep).map((c) => {
      const squad = (window.PLAYERS_RAW.split('#' + c.id + '\n')[1] || '').split('#')[0].trim().split('\n').filter(Boolean);
      const val = squad.reduce((s, l) => s + (+l.split(';')[4] || 0), 0);
      return `<button class="club-card" data-action="pick-club" data-id="${c.id}">${crest(c.id, 'lg')}
        <div><div><b>${esc(c.name)}</b></div><div class="stars">${stars(c.rep)}</div><div class="muted small">Plantel: ${G.money(val)}</div></div></button>`;
    }).join('');
    $app.innerHTML = `
      <div class="hero">
        <h1>⚽ Manager LPF</h1>
        <p class="muted">Dirigí a un club del fútbol argentino con sus planteles reales. Ascensos, descensos y Copa Argentina.</p>
        ${G.hasSave() ? '<p><button class="btn primary" data-action="continue">Continuar partida guardada</button></p>' : ''}
        ${!G.hasSave() && G.hasOldSave() ? '<p class="muted small">Tu partida anterior es de una versión vieja del juego y no es compatible: empezá una nueva.</p>' : ''}
        <p class="row" style="justify-content:center"><button class="btn sm" data-action="import-start">Importar partida (.json)</button></p>
      </div>
      <h3 class="group-title">Liga Profesional</h3><div class="club-pick">${group(1)}</div>
      <h3 class="group-title">Primera Nacional <span class="muted small">— el desafío: llevarlo a Primera</span></h3><div class="club-pick">${group(2)}</div>`;
  }

  // ---------- Estructura principal ----------
  const VIEWS = [['panel', 'Panel'], ['plantel', 'Plantel'], ['tactica', 'Táctica'], ['calendario', 'Calendario'], ['tablas', 'Tablas'], ['mercado', 'Mercado'], ['club', 'Club'], ['finanzas', 'Finanzas'], ['clubes', 'Clubes'], ['opciones', 'Opciones']];
  function render() {
    if (!S()) return renderStart();
    const s = S(); const me = s.clubs[s.myClub]; const cd = G.clubData(s.myClub); const div = G.divisionOf(s.myClub);
    const played = G.leagueRoundsPlayed(div);
    const badges = { mercado: s.offers.length, club: (s.sponsorOffers.length ? 1 : 0) + (s.youthPool.length ? 1 : 0) };
    $app.innerHTML = `
      <header class="topbar">
        <div class="brand">${crest(s.myClub)} <span>${esc(cd.name)}</span></div>
        <div class="topinfo">
          <span>${G.divisionName(div)} <b>${s.season}</b></span>
          <span>Semana <b>${Math.min(s.week + 1, G.totalWeeks())}/${G.totalWeeks()}</b></span>
          <span>Posición <b>${played ? G.position(s.myClub) + 'º' : '–'}</b></span>
          <span>Presupuesto <b style="color:${me.budget < 0 ? 'var(--bad)' : 'inherit'}">${G.money(me.budget)}</b></span>
        </div>
        <div class="spacer"></div>
        ${s.seasonOver ? '<button class="btn primary" data-action="season-end">Cerrar temporada ▶</button>' : '<button class="btn primary" data-action="play">Jugar semana ▶</button>'}
      </header>
      <nav class="nav">${VIEWS.map(([k, l]) => `<button data-action="nav" data-view="${k}" class="${ui.view === k ? 'active' : ''}">${l}${badges[k] ? `<span class="badge">${badges[k]}</span>` : ''}</button>`).join('')}</nav>
      <main id="view"></main>`;
    const fn = { panel: viewPanel, plantel: viewSquad, tactica: viewTactics, calendario: viewCalendar, tablas: viewTables, mercado: viewMarket, club: viewClub, finanzas: viewFinance, clubes: viewClubs, opciones: viewOptions }[ui.view];
    document.getElementById('view').innerHTML = fn();
    if (ui.view === 'tactica') bindTactics();
  }

  // ---------- Panel ----------
  function viewPanel() {
    const s = S(); const next = G.myNextMatch(); const div = G.divisionOf(s.myClub);
    const table = G.table(div); const myRow = table.find((r) => r.id === s.myClub); const pos = G.position(s.myClub); const played = G.leagueRoundsPlayed(div);
    let nextHtml = '<p class="muted">La temporada terminó. Cerrala para ver el resumen, los ascensos y descensos, y arrancar la siguiente.</p>';
    if (next && next.m) {
      const m = next.m; const home = m.h === s.myClub; const rival = home ? m.a : m.h;
      const rs = G.teamStrength(rival), ms = G.teamStrength(s.myClub);
      const venue = next.comp === 'cup' && m.neutral ? 'Estadio neutral' : `${esc(G.stadiumName(m.h))} · ${esc(G.clubData(m.h).city)}`;
      nextHtml = `<p class="small" style="text-align:center;margin-top:0"><b>${esc(next.label)}</b>${next.week > s.week ? ` <span class="muted">(semana ${next.week + 1})</span>` : ''}</p>
        <div class="match-head"><div class="team">${crest(m.h, 'lg')}${esc(G.clubName(m.h))}</div><div class="muted">vs</div><div class="team">${crest(m.a, 'lg')}${esc(G.clubName(m.a))}</div></div>
        <p class="muted small" style="text-align:center">${venue}${next.comp === 'cup' ? '' : home ? ' · Local' : ' · Visitante'}</p>
        <div class="statline"><b>${ms.att.toFixed(0)}</b><span class="muted small" style="text-align:center">Ataque (vos / rival)</span><b>${rs.att.toFixed(0)}</b></div>
        <div class="statline"><b>${ms.mid.toFixed(0)}</b><span class="muted small" style="text-align:center">Mediocampo</span><b>${rs.mid.toFixed(0)}</b></div>
        <div class="statline"><b>${ms.def.toFixed(0)}</b><span class="muted small" style="text-align:center">Defensa</span><b>${rs.def.toFixed(0)}</b></div>
        <p class="small muted">${G.divisionOf(rival) !== div ? `Rival de la ${G.divisionName(G.divisionOf(rival))} · ` : played ? `Rival en la tabla: ${G.position(rival)}º · ` : ''}Formación ${esc(s.clubs[rival].formation)}</p>`;
    } else if (next) {
      nextHtml = `<p><b>${esc(next.label)}</b></p><p class="muted">Esta semana no jugás.</p>`;
    }
    const pending = [];
    if (s.sponsorOffers.length) pending.push('<li>Elegí el <b>sponsor de camiseta</b> en <a href="#" data-action="go-club" data-tab="sponsors">Club → Sponsors</a>.</li>');
    if (s.youthPool.length) pending.push(`<li>Hay <b>${s.youthPool.length} juveniles</b> esperando en <a href="#" data-action="go-club" data-tab="inferiores">Club → Inferiores</a>.</li>`);
    if (s.offers.length) pending.push(`<li>Tenés <b>${s.offers.length} oferta(s)</b> por jugadores en el Mercado.</li>`);
    const cupStatus = s.cup.champion ? `Campeón: ${esc(G.clubName(s.cup.champion))}` : s.cup.alive.includes(s.myClub) ? 'Seguimos en carrera' : 'Eliminados';
    const myPlayers = G.squad(s.myClub);
    const topScorer = [...myPlayers].sort((a, b) => b.stats.goals - a.stats.goals)[0];
    const unavailable = myPlayers.filter((p) => !G.available(p));
    return `<div class="grid two">
      <div class="card"><h3>Próximo partido</h3>${nextHtml}</div>
      <div class="card"><h3>${G.divisionName(div)} ${s.season}</h3>
        <div class="grid three" style="gap:10px">
          <div><div class="muted small">Posición</div><div class="stat">${played ? pos + 'º' : '–'}</div></div>
          <div><div class="muted small">Puntos</div><div class="stat">${myRow.pts}</div></div>
          <div><div class="muted small">G-E-P</div><div class="stat" style="font-size:22px">${myRow.g}-${myRow.e}-${myRow.p}</div></div>
        </div>
        <p class="small">Objetivo de la directiva: <b>${G.objectiveText(s.myClub)}</b> ${played ? (pos <= G.objectivePos(s.myClub) ? '✅' : '⚠️') : ''}</p>
        <p class="small">Copa Argentina: <b>${cupStatus}</b></p>
        <p class="small">Racha: <span class="form">${myRow.form.slice(-5).map((f) => `<span class="${f}">${f}</span>`).join('')}</span></p>
        ${topScorer && topScorer.stats.goals ? `<p class="small">Goleador: <b>${esc(topScorer.name)}</b> (${topScorer.stats.goals})</p>` : ''}
        ${unavailable.length ? `<p class="small">Bajas: ${unavailable.map((p) => esc(p.name) + statusTags(p)).join(', ')}</p>` : ''}
      </div>
      ${pending.length ? `<div class="card"><h3>Pendientes</h3><ul class="small" style="margin:0;padding-left:18px">${pending.join('')}</ul></div>` : ''}
      ${s.offers.length ? `<div class="card"><h3>Ofertas recibidas</h3>${s.offers.map(offerRow).join('')}</div>` : ''}
      <div class="card"><h3>Noticias</h3><ul class="news">${s.news.slice(0, 40).map((n) => `<li class="${n.important ? 'imp' : ''}"><span class="when">T${n.season} S${n.week}</span>${esc(n.text)}</li>`).join('')}</ul></div>
    </div>`;
  }
  function offerRow(o) {
    const p = G.player(o.pid);
    return `<div class="row between" style="padding:8px 0;border-bottom:1px solid var(--line)">
      <div>${crest(o.club, 'sm')} <b>${esc(G.clubName(o.club))}</b> ofrece <b>${G.money(o.fee)}</b> por ${esc(p.name)} <span class="muted small">(valor ${G.money(p.value)})</span></div>
      <div class="row"><button class="btn sm primary" data-action="offer-accept" data-id="${o.id}">Aceptar</button><button class="btn sm" data-action="offer-reject" data-id="${o.id}">Rechazar</button></div></div>`;
  }

  // ---------- Plantel ----------
  function sortPlayers(list, key) {
    const posIdx = (p) => G.POS_ORDER.indexOf(p.pos);
    const f = {
      pos: (a, b) => posIdx(a) - posIdx(b) || b.ovr - a.ovr, ovr: (a, b) => b.ovr - a.ovr, pot: (a, b) => b.pot - a.pot, age: (a, b) => a.age - b.age,
      value: (a, b) => b.value - a.value, wage: (a, b) => b.wage - a.wage, goals: (a, b) => b.stats.goals - a.stats.goals, apps: (a, b) => b.stats.apps - a.stats.apps,
      name: (a, b) => a.name.localeCompare(b.name), fit: (a, b) => b.fitness - a.fitness,
    }[key] || (() => 0);
    return [...list].sort(f);
  }
  function potCell(p) { const v = G.potView(p); return `<span class="${v.exact ? '' : 'muted'}" title="${v.exact ? '' : 'Estimación del scouting'}">${v.text}</span>`; }
  function playersTable(list, opts = {}) {
    const sortable = (k, label, cls = '') => `<th class="sortable ${cls}" data-action="sort" data-key="${k}">${label}${ui.squadSort === k ? ' ▾' : ''}</th>`;
    return `<div class="table-wrap"><table><thead><tr>
      ${sortable('pos', 'Pos')}${sortable('name', 'Jugador')}${opts.club ? '<th>Club</th>' : ''}${sortable('age', 'Edad', 'num')}<th class="hide-sm">Nac.</th>
      ${sortable('ovr', 'Media', 'num')}${sortable('pot', 'Pot.', 'num')}${opts.market ? '' : sortable('fit', 'Físico')}${opts.market ? '' : '<th class="hide-sm">Moral</th>'}
      ${sortable('value', 'Valor', 'num')}${sortable('wage', 'Sueldo/s', 'num hide-sm')}
      ${opts.market ? '<th class="num">Piden</th>' : `${sortable('apps', 'PJ', 'num')}${sortable('goals', 'G', 'num')}<th class="num">A</th><th class="num">Prom</th>`}
    </tr></thead><tbody>
    ${list.map((p) => `<tr class="clickable" data-action="player" data-id="${p.id}">
      <td>${posTag(p.pos)}</td><td><b>${esc(p.name)}</b>${statusTags(p)}</td>${opts.club ? `<td>${crest(p.club, 'sm')} <span class="small">${esc(G.clubData(p.club).short)}</span></td>` : ''}
      <td class="num">${p.age}</td><td class="hide-sm muted">${esc(p.nat)}</td><td class="num">${ovrTag(p.ovr)}</td><td class="num">${potCell(p)}</td>
      ${opts.market ? '' : `<td>${bar(p.fitness, p.fitness < 70 ? 'var(--warn)' : '')}</td><td class="hide-sm">${bar(p.morale, 'var(--blue)')}</td>`}
      <td class="num">${G.money(p.value)}</td><td class="num hide-sm">${G.money(p.wage)}</td>
      ${opts.market ? `<td class="num">${p.club === 'libre' ? '—' : G.money(G.askingPrice(p))}</td>` : `<td class="num">${p.stats.apps}</td><td class="num">${p.stats.goals}</td><td class="num">${p.stats.assists}</td><td class="num">${avgRating(p)}</td>`}
    </tr>`).join('')}</tbody></table></div>`;
  }
  function viewSquad() {
    const s = S(); const list = sortPlayers(G.squad(s.myClub), ui.squadSort);
    const wages = list.reduce((a, p) => a + p.wage, 0); const value = list.reduce((a, p) => a + p.value, 0);
    return `<div class="card"><div class="row between"><h2>Plantel (${list.length})</h2>
      <span class="muted small">Valor total ${G.money(value)} · Sueldos por semana ${G.money(wages)}</span></div>
      <p class="muted small">Tocá un jugador para ver su ficha, ponerlo en venta o rescindirle el contrato.</p>${playersTable(list)}</div>`;
  }
  function playerModal(pid) {
    const s = S(); const p = G.player(pid); const mine = p.club === s.myClub;
    const fits = Object.keys(G.POS_NAMES).filter((k) => G.fitFactor(p.pos, k) >= 0.93 && k !== p.pos).map((k) => G.POS_NAMES[k]);
    let actions = '';
    if (mine) {
      actions = `<button class="btn" data-action="toggle-sale" data-id="${p.id}">${p.forSale ? 'Sacar de la lista de venta' : 'Poner en venta'}</button>
        <button class="btn danger" data-action="release" data-id="${p.id}">Rescindir (${G.money(Math.round(p.wage * 8))})</button>`;
    } else if (p.club === 'libre') {
      actions = `<button class="btn primary" data-action="sign-free" data-id="${p.id}">Fichar libre (prima ${G.money(Math.round(p.wage * 4))})</button>`;
    } else {
      const err = G.canBuy(p); const ask = G.askingPrice(p);
      actions = err ? `<p class="muted">${esc(err)}</p>` : `<div class="row"><label>Oferta (miles de €): <input id="offer-fee" type="number" min="0" step="50" value="${ask}" style="width:130px"></label>
        <button class="btn primary" data-action="make-offer" data-id="${p.id}">Ofertar</button></div>
        <p class="muted small">Piden aproximadamente ${G.money(ask)}. Tu presupuesto: ${G.money(s.clubs[s.myClub].budget)}.</p>`;
    }
    const pv = G.potView(p);
    openModal(`<div class="row between"><h2>${esc(p.name)}</h2><button class="btn sm" data-action="close">✕</button></div>
      <div class="row" style="margin-bottom:12px">${p.club !== 'libre' ? crest(p.club) : ''} <span>${esc(G.clubName(p.club))}</span> ${posTag(p.pos)} ${ovrTag(p.ovr)} ${statusTags(p)}</div>
      <dl class="kv">
        <dt>Posición</dt><dd>${G.POS_NAMES[p.pos]}${fits.length ? ` <span class="muted small">(también: ${fits.join(', ')})</span>` : ''}</dd>
        <dt>Edad</dt><dd>${p.age} años</dd><dt>Nacionalidad</dt><dd>${esc(p.nat)}</dd>
        <dt>Media / Potencial</dt><dd>${p.ovr} / ${pv.text}${pv.exact ? '' : ' <span class="muted small">(estimación del scouting)</span>'}</dd>
        <dt>Valor de mercado</dt><dd>${G.money(p.value)}</dd><dt>Sueldo por semana</dt><dd>${G.money(p.wage)}</dd>
        <dt>Físico</dt><dd>${bar(p.fitness)} ${p.fitness}%</dd><dt>Moral</dt><dd>${bar(p.morale, 'var(--blue)')} ${p.morale}</dd>
        <dt>Temporada</dt><dd>${p.stats.apps} PJ · ${p.stats.goals} goles · ${p.stats.assists} asistencias · prom. ${avgRating(p)} · ${p.stats.yellows} 🟨 ${p.stats.reds} 🟥${p.stats.cupGoals ? ` · ${p.stats.cupGoals} goles en Copa` : ''}</dd>
      </dl>
      <div class="row" style="margin-top:16px">${actions}</div>`);
  }

  // ---------- Táctica ----------
  function viewTactics() {
    const s = S(); const club = s.clubs[s.myClub];
    G.validateLineup(s.myClub);
    const slots = G.FORMATIONS[club.formation]; const xy = G.FORMATION_XY[club.formation];
    const cd = G.clubData(s.myClub);
    const inXI = new Set(club.lineup);
    const bench = sortPlayers(G.squad(s.myClub).filter((p) => !inXI.has(p.id)), 'pos');
    const str = G.teamStrength(s.myClub); const selSlot = ui.tacticSel;
    return `<div class="grid two">
      <div class="card">
        <div class="row between"><h2>Alineación</h2><button class="btn sm" data-action="auto-xi">Alineación automática</button></div>
        <div class="row" style="margin-bottom:12px">
          <label>Formación <select id="formation">${Object.keys(G.FORMATIONS).map((f) => `<option ${f === club.formation ? 'selected' : ''}>${f}</option>`).join('')}</select></label>
          <label>Mentalidad <select id="mentality">${Object.keys(G.MENTALITY).map((m) => `<option value="${m}" ${m === club.mentality ? 'selected' : ''}>${m[0].toUpperCase() + m.slice(1)}</option>`).join('')}</select></label>
        </div>
        <div class="pitch"><div class="box top"></div><div class="box bottom"></div>
          ${slots.map((slot, i) => {
            const p = G.player(club.lineup[i]); const bad = p && G.fitFactor(p.pos, slot) < 0.9;
            return `<button class="slot ${selSlot === i ? 'sel' : ''} ${bad ? 'bad' : ''}" style="left:${xy[i][0]}%;top:${xy[i][1]}%" data-action="slot" data-i="${i}" title="${G.POS_NAMES[slot]}">
              <span class="dot" style="background:${cd.colors[0]};color:${textOn(cd.colors[0])};border-color:${cd.colors[1]}">${p ? p.ovr : '?'}</span>
              <span class="nm">${G.POS_SHORT[slot]} · ${p ? esc(p.name.split(' ').slice(-1)[0]) : '—'}</span></button>`;
          }).join('')}
        </div>
        <p class="muted small">Tocá un puesto en la cancha y después un jugador de la lista para ponerlo ahí. El borde rojo indica un jugador fuera de su posición.</p>
        <div class="statline"><span class="muted small">Ataque</span>${bar(str.att)}<b>${str.att.toFixed(1)}</b></div>
        <div class="statline"><span class="muted small">Medio</span>${bar(str.mid)}<b>${str.mid.toFixed(1)}</b></div>
        <div class="statline"><span class="muted small">Defensa</span>${bar(str.def)}<b>${str.def.toFixed(1)}</b></div>
      </div>
      <div class="card">
        <h3>${selSlot != null ? `Elegí para ${G.POS_NAMES[slots[selSlot]]}` : 'Suplentes y reservas'}</h3>
        <div class="table-wrap"><table><thead><tr><th>Pos</th><th>Jugador</th><th class="num">Media</th>${selSlot != null ? '<th class="num">En el puesto</th>' : ''}<th>Físico</th></tr></thead><tbody>
        ${(selSlot != null ? G.squad(s.myClub).sort((a, b) => G.effRating(b, slots[selSlot]) - G.effRating(a, slots[selSlot])) : bench).map((p) => `
          <tr class="clickable ${inXI.has(p.id) ? 'me' : ''}" data-action="pick-for-slot" data-id="${p.id}">
          <td>${posTag(p.pos)}</td><td>${esc(p.name)}${statusTags(p)}${inXI.has(p.id) ? ' <span class="muted small">(titular)</span>' : ''}</td><td class="num">${ovrTag(p.ovr)}</td>
          ${selSlot != null ? `<td class="num">${G.effRating(p, slots[selSlot]).toFixed(0)}</td>` : ''}<td>${bar(p.fitness, p.fitness < 70 ? 'var(--warn)' : '')}</td></tr>`).join('')}
        </tbody></table></div></div></div>`;
  }
  function bindTactics() {
    const s = S();
    document.getElementById('formation').addEventListener('change', (e) => { G.setFormation(s.myClub, e.target.value); ui.tacticSel = null; render(); });
    document.getElementById('mentality').addEventListener('change', (e) => { s.clubs[s.myClub].mentality = e.target.value; G.save(); render(); });
  }
  function pickForSlot(pid) {
    const s = S(); const club = s.clubs[s.myClub]; const i = ui.tacticSel; const p = G.player(pid);
    if (i == null) { toast('Primero tocá un puesto en la cancha.'); return; }
    if (!G.available(p)) { toast(`${p.name} no está disponible.`); return; }
    const cur = club.lineup.indexOf(pid);
    if (cur >= 0) club.lineup[cur] = club.lineup[i];
    club.lineup[i] = pid; ui.tacticSel = null; G.save(); render();
  }

  // ---------- Calendario ----------
  function viewCalendar() {
    const s = S(); const rows = [];
    for (let w = 0; w < G.totalWeeks(); w++) {
      const x = G.matchesOfWeek(w).find((y) => y.m.h === s.myClub || y.m.a === s.myClub);
      const e = G.weekInfo(w);
      if (!x) {
        const label = e.cup !== null ? `Copa Argentina · ${G.cupRoundNames[e.cup]}` : 'Sin partido';
        rows.push(`<tr class="${w === s.week ? 'me' : ''} ${w < s.week ? 'clickable' : ''}" ${w < s.week ? `data-action="week-results" data-w="${w}"` : ''}><td>${w + 1}</td><td colspan="4" class="muted small">${label}${e.cup !== null && !s.cup.alive.includes(s.myClub) ? ' (eliminados)' : ''}</td></tr>`);
        continue;
      }
      const m = x.m; const win = m.played && G.winnerOf(m) === s.myClub; const draw = m.played && !G.winnerOf(m);
      rows.push(`<tr class="${m.played ? 'clickable' : ''} ${w === s.week ? 'me' : ''}" ${m.played ? `data-action="week-results" data-w="${w}"` : ''}>
        <td>${w + 1}</td><td class="small muted hide-sm">${x.comp === 'cup' ? '🏆 Copa' : 'Liga'}</td><td>${crest(m.h, 'sm')} ${esc(G.clubName(m.h))}</td>
        <td class="num"><b style="color:${m.played ? (win ? 'var(--accent)' : draw ? 'var(--muted)' : 'var(--bad)') : 'inherit'}">${scoreText(m)}</b></td>
        <td>${crest(m.a, 'sm')} ${esc(G.clubName(m.a))}</td></tr>`);
    }
    return `<div class="card"><h2>Calendario ${s.season}</h2><div class="table-wrap"><table><thead><tr><th>Sem.</th><th class="hide-sm">Comp.</th><th>Local</th><th class="num">Resultado</th><th>Visitante</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>
      <p class="muted small">Tocá una semana jugada para ver todos los resultados.</p></div>`;
  }
  function resultsTable(list, w) {
    return `<table><tbody>${list.map(({ m }) => `<tr class="clickable ${m.h === S().myClub || m.a === S().myClub ? 'me' : ''}" data-action="match-report" data-w="${w}" data-h="${m.h}">
      <td>${crest(m.h, 'sm')} ${esc(G.clubName(m.h))}</td><td class="num"><b>${scoreText(m)}</b></td><td>${crest(m.a, 'sm')} ${esc(G.clubName(m.a))}</td></tr>`).join('')}</tbody></table>`;
  }
  function weekResultsHtml(w) {
    const groups = {};
    for (const x of G.matchesOfWeek(w)) (groups[x.label] = groups[x.label] || []).push(x);
    const myDivKey = G.divisionName(G.divisionOf(S().myClub));
    return Object.entries(groups).sort(([a], [b]) => (b.includes(myDivKey) ? 1 : 0) - (a.includes(myDivKey) ? 1 : 0)).map(([label, list]) => `<h3 style="margin-top:16px">${esc(label)}</h3>${resultsTable(list, w)}`).join('');
  }
  function weekModal(w) { openModal(`<div class="row between"><h2>Semana ${w + 1}</h2><button class="btn sm" data-action="close">✕</button></div>${weekResultsHtml(w)}`, true); }
  function eventText(e) {
    const p = G.player(e.player); const n = p ? esc(p.name) : 'Jugador';
    if (e.type === 'goal') { const a = e.assist && G.player(e.assist); return `⚽ <b>${n}</b>${e.pen ? ' (penal)' : ''}${a ? ` <span class="muted small">asist. ${esc(a.name)}</span>` : ''}`; }
    if (e.type === 'yellow') return `🟨 ${n}`;
    if (e.type === 'red') return `🟥 ${n} es expulsado`;
    if (e.type === 'injury') return `🩹 ${n} se lesiona (${e.weeks} sem.)`;
    return '';
  }
  function matchReportHtml(m) {
    const ratings = m.ratings || {};
    const lineupList = (clubId) => ((m.xi && m.xi[clubId]) || []).filter((id) => G.player(id) && ratings[id] != null);
    const possA = 100 - m.possH;
    return `<div class="match-head"><div class="team">${crest(m.h, 'lg')}${esc(G.clubName(m.h))}</div>
        <div><div class="score">${m.hg} - ${m.ag}</div>${m.pens ? `<div class="muted small" style="text-align:center">Penales: ${m.pens[0]} - ${m.pens[1]}</div>` : ''}</div>
        <div class="team">${crest(m.a, 'lg')}${esc(G.clubName(m.a))}</div></div>
      <p class="muted small" style="text-align:center">${m.neutral ? 'Estadio neutral' : esc(G.stadiumName(m.h))}${m.attendance ? ` · ${m.attendance.toLocaleString('es-AR')} espectadores` : ''}</p>
      <div class="statline"><b>${m.possH}%</b><span class="split"><i style="width:${m.possH}%"></i><i style="width:${possA}%"></i></span><b style="text-align:right">${possA}%</b></div>
      <div class="statline"><b>${m.shotsH}</b><span class="muted small" style="text-align:center">Remates</span><b style="text-align:right">${m.shotsA}</b></div>
      <div class="feed">${(m.events || []).map((e) => `<div class="ev ${e.club === m.h ? 'home' : 'away'}"><span class="minute">${e.min}'</span> ${eventText(e)}</div>`).join('') || '<div class="muted">Sin incidencias destacadas.</div>'}</div>
      <div class="grid two" style="margin-top:12px">${[m.h, m.a].map((c) => `<div><h3>${esc(G.clubData(c).short)} · puntajes</h3><table><tbody>${lineupList(c).sort((a, b) => ratings[b] - ratings[a]).map((id) => `<tr><td>${posTag(G.player(id).pos)} ${esc(G.player(id).name)}</td><td class="num"><b>${ratings[id].toFixed(1)}</b></td></tr>`).join('')}</tbody></table></div>`).join('')}</div>`;
  }
  function matchReportModal(w, h) {
    const x = G.matchesOfWeek(w).find((y) => y.m.h === h); if (!x) return;
    openModal(`<div class="row between"><h2>${esc(x.label)}</h2><button class="btn sm" data-action="close">✕</button></div>${matchReportHtml(x.m)}`, true);
  }

  // ---------- Tablas ----------
  function leagueTable(div) {
    const s = S(); const t = G.table(div); const n = t.length;
    const zoneTop = div === 1 ? 4 : G.RELEGATED;
    return `<div class="card"><h2>${G.divisionName(div)} ${s.season}</h2><div class="table-wrap"><table><thead><tr><th>#</th><th>Club</th><th class="num">PJ</th><th class="num">G</th><th class="num">E</th><th class="num">P</th><th class="num hide-sm">GF</th><th class="num hide-sm">GC</th><th class="num">DG</th><th class="num">Pts</th><th class="hide-sm">Racha</th></tr></thead><tbody>
      ${t.map((r, i) => `<tr class="clickable ${r.id === s.myClub ? 'me' : ''} ${i < zoneTop ? 'zone-top' : ''} ${div === 1 && i >= n - G.RELEGATED ? 'zone-bottom' : ''}" data-action="view-club" data-id="${r.id}">
        <td>${i + 1}</td><td>${crest(r.id, 'sm')} ${esc(G.clubName(r.id))}</td><td class="num">${r.pj}</td><td class="num">${r.g}</td><td class="num">${r.e}</td><td class="num">${r.p}</td>
        <td class="num hide-sm">${r.gf}</td><td class="num hide-sm">${r.gc}</td><td class="num">${r.gf - r.gc}</td><td class="num"><b>${r.pts}</b></td>
        <td class="hide-sm form">${r.form.slice(-5).map((f) => `<span class="${f}">${f}</span>`).join('')}</td></tr>`).join('')}
      </tbody></table></div><p class="muted small">${div === 1 ? 'Verde: puestos de Copa Libertadores. Rojo: descenso a la Primera Nacional.' : 'Verde: ascenso directo a la Liga Profesional.'}</p></div>`;
  }
  function cupView() {
    const s = S(); const c = s.cup;
    const rounds = c.rounds.map((round, r) => `<div class="card"><h3>${G.cupRoundNames[r]}</h3><div class="table-wrap"><table class="cup"><tbody>${round.map((m) => {
      const w = m.played ? G.winnerOf(m) : null;
      return `<tr class="${m.h === s.myClub || m.a === s.myClub ? 'me' : ''}"><td style="${w && w !== m.h ? 'opacity:.55' : ''}">${crest(m.h, 'sm')} ${esc(G.clubName(m.h))}</td><td class="num"><b>${scoreText(m)}</b></td><td style="${w && w !== m.a ? 'opacity:.55' : ''}">${crest(m.a, 'sm')} ${esc(G.clubName(m.a))}</td></tr>`;
    }).join('')}</tbody></table></div></div>`).reverse().join('');
    return `<div class="card" style="margin-bottom:16px"><h2>Copa Argentina ${s.season}</h2><p class="muted small">64 equipos, eliminación directa a partido único; si hay empate, penales. Premio por cada ronda ganada; el campeón se lleva ${G.money(2500)}.</p>
      ${c.champion ? `<p class="row">${crest(c.champion, 'lg')} <b>Campeón: ${esc(G.clubName(c.champion))}</b></p>` : ''}</div><div class="grid two">${rounds}</div>`;
  }
  function statsView() {
    const s = S(); const div = ui.statsDiv || G.divisionOf(s.myClub);
    const players = Object.values(s.players).filter((p) => s.divisions[div].includes(p.club));
    const played = G.leagueRoundsPlayed(div);
    const list = (arr, fn) => `<table><tbody>${arr.map((p, i) => `<tr><td>${i + 1}</td><td>${crest(p.club, 'sm')} ${esc(p.name)}</td><td class="num"><b>${fn(p)}</b></td></tr>`).join('')}</tbody></table>`;
    const scorers = [...players].sort((a, b) => b.stats.goals - a.stats.goals || a.stats.apps - b.stats.apps).slice(0, 15);
    const assists = [...players].sort((a, b) => b.stats.assists - a.stats.assists).slice(0, 10);
    const best = players.filter((p) => p.stats.apps >= Math.max(3, Math.floor(played / 3))).sort((a, b) => b.stats.ratingSum / b.stats.apps - a.stats.ratingSum / a.stats.apps).slice(0, 10);
    return `${tabs([['1', 'Liga Profesional'], ['2', 'Primera Nacional']], String(div), 'stats-div')}
      <div class="grid three"><div class="card"><h3>Goleadores</h3>${list(scorers, (p) => p.stats.goals)}</div>
      <div class="card"><h3>Asistencias</h3>${list(assists, (p) => p.stats.assists)}</div>
      <div class="card"><h3>Mejor promedio</h3>${best.length ? list(best, (p) => (p.stats.ratingSum / p.stats.apps).toFixed(2)) : '<p class="muted">Faltan partidos.</p>'}</div></div>`;
  }
  function viewTables() {
    const t = [['d1', 'Liga Profesional'], ['d2', 'Primera Nacional'], ['copa', 'Copa Argentina'], ['stats', 'Estadísticas'], ['palmares', 'Historial']];
    let body;
    if (ui.tableTab === 'd1') body = leagueTable(1);
    else if (ui.tableTab === 'd2') body = leagueTable(2);
    else if (ui.tableTab === 'copa') body = cupView();
    else if (ui.tableTab === 'stats') body = statsView();
    else {
      const h = S().titles;
      body = `<div class="card"><h2>Historial</h2>${h.length ? `<table><thead><tr><th>Temp.</th><th>Liga Profesional</th><th>Primera Nacional</th><th>Copa Argentina</th><th>Tu club</th></tr></thead><tbody>${[...h].reverse().map((x) => `<tr><td>${x.season}</td><td>${crest(x.champ1, 'sm')} ${esc(G.clubName(x.champ1))}</td><td>${crest(x.champ2, 'sm')} ${esc(G.clubName(x.champ2))}</td><td>${x.cup ? crest(x.cup, 'sm') + ' ' + esc(G.clubName(x.cup)) : '-'}</td><td>${x.myPos}º en ${x.myDiv === 1 ? 'Primera' : 'la Nacional'}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Todavía no terminó ninguna temporada.</p>'}</div>`;
    }
    return tabs(t, ui.tableTab, 'table-tab') + body;
  }

  // ---------- Mercado ----------
  function viewMarket() {
    const s = S(); const f = ui.marketFilter;
    const t = [['buscar', 'Buscar jugadores'], ['libres', 'Libres'], ['ofertas', `Ofertas recibidas (${s.offers.length})`], ['historial', 'Movimientos']];
    let body = '';
    const norm = (x) => x.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
    if (ui.marketTab === 'buscar') {
      let list = Object.values(s.players).filter((p) => p.club !== s.myClub && p.club !== 'libre');
      if (f.q) list = list.filter((p) => norm(p.name).includes(norm(f.q)));
      if (f.pos) list = list.filter((p) => p.pos === f.pos || G.POS_GROUP[p.pos] === f.pos);
      if (f.club) list = list.filter((p) => p.club === f.club);
      if (f.div) list = list.filter((p) => G.divisionOf(p.club) === +f.div);
      if (f.max) list = list.filter((p) => G.askingPrice(p) <= +f.max * 1000);
      if (f.minOvr) list = list.filter((p) => p.ovr >= +f.minOvr);
      list = sortPlayers(list, ui.squadSort === 'pos' ? 'ovr' : ui.squadSort).slice(0, 150);
      const clubs = [...window.CLUBS_DATA].filter((c) => c.id !== s.myClub).sort((a, b) => a.name.localeCompare(b.name));
      body = `<div class="row" style="margin-bottom:12px">
        <input id="f-q" placeholder="Buscar por nombre" value="${esc(f.q)}" style="width:170px">
        <select id="f-pos"><option value="">Todas las posiciones</option>${['ARQ', 'DEF', 'MED', 'DEL'].map((g) => `<option value="${g}" ${f.pos === g ? 'selected' : ''}>${g}</option>`).join('')}${G.POS_ORDER.map((k) => `<option value="${k}" ${f.pos === k ? 'selected' : ''}>${G.POS_NAMES[k]}</option>`).join('')}</select>
        <select id="f-div"><option value="">Todas las divisiones</option><option value="1" ${f.div === '1' ? 'selected' : ''}>Liga Profesional</option><option value="2" ${f.div === '2' ? 'selected' : ''}>Primera Nacional</option></select>
        <select id="f-club"><option value="">Todos los clubes</option>${clubs.map((c) => `<option value="${c.id}" ${f.club === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
        <input id="f-max" type="number" placeholder="Precio máx. (M€)" value="${esc(f.max)}" style="width:140px">
        <input id="f-ovr" type="number" placeholder="Media mín." value="${esc(f.minOvr)}" style="width:100px">
        <button class="btn" data-action="market-filter">Filtrar</button><button class="btn sm" data-action="market-clear">Limpiar</button></div>
        <p class="muted small">Presupuesto disponible: <b>${G.money(s.clubs[s.myClub].budget)}</b>. El potencial de otros clubes es una estimación de tu scouting (nivel ${s.clubs[s.myClub].staff.ojeador}). Se muestran hasta 150 resultados.</p>
        ${playersTable(list, { market: true, club: true })}`;
    } else if (ui.marketTab === 'libres') {
      const list = sortPlayers(G.freeAgents(), 'ovr');
      body = list.length ? playersTable(list, { market: true }) : '<p class="muted">No hay jugadores libres por ahora. Aparecen cuando un club rescinde un contrato.</p>';
    } else if (ui.marketTab === 'ofertas') {
      body = s.offers.length ? s.offers.map(offerRow).join('') : '<p class="muted">No tenés ofertas. Poné jugadores en venta desde su ficha para recibir más.</p>';
    } else {
      const h = [...s.history].reverse().slice(0, 100);
      body = h.length ? `<table><thead><tr><th>Temp.</th><th>Jugador</th><th>De</th><th>A</th><th class="num">Monto</th></tr></thead><tbody>${h.map((x) => `<tr class="${x.from === s.myClub || x.to === s.myClub ? 'me' : ''}"><td>${x.season} S${x.week}</td><td>${esc(x.name)}</td><td>${crest(x.from, 'sm')}</td><td>${crest(x.to, 'sm')}</td><td class="num">${G.money(x.fee)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Todavía no hubo transferencias.</p>';
    }
    return `<div class="card">${tabs(t, ui.marketTab, 'market-tab')}${body}</div>`;
  }

  // ---------- Club: sponsors, estadio, cuerpo técnico, inferiores ----------
  function viewClub() {
    const t = [['sponsors', 'Sponsors'], ['estadio', 'Estadio'], ['staff', 'Cuerpo técnico'], ['inferiores', `Inferiores${S().youthPool.length ? ` (${S().youthPool.length})` : ''}`]];
    const body = { sponsors: clubSponsors, estadio: clubStadium, staff: clubStaff, inferiores: clubAcademy }[ui.clubTab]();
    return tabs(t, ui.clubTab, 'club-tab') + body;
  }
  function sponsorCard(o, i, current) {
    return `<div class="card ${current ? 'current' : ''}"><h3>${esc(o.label)}</h3><div class="stat" style="font-size:20px">${esc(o.brand)}</div>
      <dl class="kv" style="margin:10px 0"><dt>Fijo por semana</dt><dd>${G.money(o.perWeek)}</dd>
      ${o.winBonus ? `<dt>Por victoria en liga</dt><dd>${G.money(o.winBonus)}</dd>` : ''}${o.objBonus ? `<dt>Si cumplís el objetivo</dt><dd>${G.money(o.objBonus)}</dd>` : ''}
      <dt>Duración</dt><dd>${current ? `${o.seasonsLeft} temporada(s) restante(s)` : `${o.seasons} temporada(s)`}</dd></dl>
      ${current ? '<span class="tag sale">Contrato vigente</span>' : `<button class="btn primary" data-action="choose-sponsor" data-i="${i}">Firmar</button>`}</div>`;
  }
  function clubSponsors() {
    const s = S(); const club = s.clubs[s.myClub];
    const shirt = club.sponsor ? `<div class="grid three">${sponsorCard(club.sponsor, -1, true)}</div>` : s.sponsorOffers.length
      ? `<p class="small">Elegí una oferta. Si jugás una semana sin elegir, se firma automáticamente la primera.</p><div class="grid three">${s.sponsorOffers.map((o, i) => sponsorCard(o, i, false)).join('')}</div>`
      : '<p class="muted">Sin sponsor. Al empezar la próxima temporada llegan nuevas ofertas.</p>';
    const so = G.stadiumSponsorOffer();
    const stadium = club.stadiumSponsor
      ? `<p>El estadio se llama <b>${esc(club.stadiumSponsor.name)}</b>: ${G.money(club.stadiumSponsor.perWeek)} por semana, ${club.stadiumSponsor.seasonsLeft} temporada(s) restante(s).</p>`
      : so ? `<p>Oferta: renombrar el estadio a <b>${esc(so.name)}</b> por <b>${G.money(so.perWeek)}</b> por semana durante ${so.seasons} temporadas.</p>
        <p class="muted small">Va un poco menos de gente a la cancha y el plantel pierde algo de moral.</p><button class="btn" data-action="stadium-sponsor">Aceptar nombre comercial</button>` : '';
    return `<div class="card" style="margin-bottom:16px"><h2>Sponsor de camiseta</h2>${shirt}</div><div class="card"><h2>Nombre del estadio</h2>${stadium}</div>`;
  }
  function stadiumSvg(clubId) {
    const st = G.ensureStadium(clubId); const cd = G.clubData(clubId); const f = st.facilities;
    const W = 460, H = 360, px = 150, py = 120, pw = 160, ph = 120; // cancha
    const th = (cap) => Math.round(clamp(16 + cap / 700, 16, 62)); // grosor según capacidad
    const s = st.stands; const tN = th(s.norte.cap), tS = th(s.sur.cap), tO = th(s.oeste.cap), tE = th(s.este.cap);
    const gap = 6; const color = cd.colors[0] === '#ffffff' ? cd.colors[1] : cd.colors[0];
    const work = st.work;
    const standRect = (key, x, y, w, h, label, lx, ly, vertical) => {
      const d = s[key]; const building = work && work.key === key && work.kind !== 'fac';
      return `<g class="stand"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${color}" fill-opacity="${0.35 + d.level * 0.1}" stroke="${building ? 'var(--warn)' : '#ffffff55'}" stroke-width="${building ? 3 : 1}" ${building ? 'stroke-dasharray="6 4"' : ''}/>
        ${d.roof ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="url(#roof)"/>` : ''}
        ${vertical ? `<text transform="translate(${x + w / 2 - 2} ${y + h / 2}) rotate(-90)" text-anchor="middle" class="svg-label">${label}</text>
        <text transform="translate(${x + w / 2 + 10} ${y + h / 2}) rotate(-90)" text-anchor="middle" class="svg-sub svg-on">${d.cap.toLocaleString('es-AR')}</text>`
        : `<text x="${lx}" y="${ly}" text-anchor="middle" class="svg-label">${label}</text>
        <text x="${lx}" y="${ly + 13}" text-anchor="middle" class="svg-sub">${d.cap.toLocaleString('es-AR')}${d.roof ? ' · techada' : ''}</text>`}</g>`;
    };
    const lights = [[px - tO - gap - 12, py - tN - gap - 12], [px + pw + tE + gap + 12, py - tN - gap - 12], [px - tO - gap - 12, py + ph + tS + gap + 12], [px + pw + tE + gap + 12, py + ph + tS + gap + 12]];
    return `<svg viewBox="0 0 ${W} ${H}" class="stadium-svg" role="img" aria-label="Plano del estadio">
      <defs><pattern id="roof" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" stroke="#ffffff" stroke-opacity=".28" stroke-width="3"/></pattern>
        <pattern id="grass" width="20" height="${ph}" patternUnits="userSpaceOnUse"><rect width="10" height="${ph}" fill="${f.cesped >= 3 ? '#21804a' : f.cesped === 2 ? '#1f7041' : '#2a6a38'}"/><rect x="10" width="10" height="${ph}" fill="${f.cesped >= 3 ? '#1d7443' : f.cesped === 2 ? '#1b633a' : '#255f32'}"/></pattern></defs>
      ${f.accesos >= 3 ? `<rect x="8" y="8" width="70" height="40" rx="4" fill="#2a3541"/><text x="43" y="32" text-anchor="middle" class="svg-sub">🅿 Estacionamiento</text>` : ''}
      ${f.tienda ? `<rect x="${W - 92}" y="8" width="84" height="30" rx="4" fill="#2a3541"/><text x="${W - 50}" y="27" text-anchor="middle" class="svg-sub">🛍 ${esc(G.FACILITIES.tienda.labels[f.tienda])}</text>` : ''}
      ${f.museo ? `<rect x="${W - 92}" y="${H - 38}" width="84" height="30" rx="4" fill="#2a3541"/><text x="${W - 50}" y="${H - 19}" text-anchor="middle" class="svg-sub">🏛 Museo</text>` : ''}
      ${standRect('norte', px, py - tN - gap, pw, tN, 'Cabecera Norte', px + pw / 2, py - tN - gap - 18)}
      ${standRect('sur', px, py + ph + gap, pw, tS, 'Cabecera Sur', px + pw / 2, py + ph + gap + tS + 14)}
      ${standRect('oeste', px - tO - gap, py - 10, tO, ph + 20, 'Platea Oeste', 0, 0, true)}
      ${standRect('este', px + pw + gap, py - 10, tE, ph + 20, 'Platea Este', 0, 0, true)}
      ${f.palcos ? `<rect x="${px - gap - 5}" y="${py + ph / 2 - 10 - f.palcos * 6}" width="5" height="${20 + f.palcos * 12}" fill="#f2b33d"><title>Palcos VIP</title></rect>` : ''}
      <rect x="${px}" y="${py}" width="${pw}" height="${ph}" fill="url(#grass)" stroke="#ffffffaa"/>
      <line x1="${px + pw / 2}" y1="${py}" x2="${px + pw / 2}" y2="${py + ph}" stroke="#ffffffaa"/><circle cx="${px + pw / 2}" cy="${py + ph / 2}" r="14" fill="none" stroke="#ffffffaa"/>
      <rect x="${px}" y="${py + ph / 2 - 22}" width="20" height="44" fill="none" stroke="#ffffffaa"/><rect x="${px + pw - 20}" y="${py + ph / 2 - 22}" width="20" height="44" fill="none" stroke="#ffffffaa"/>
      ${lights.map(([x, y]) => `<g>${Array.from({ length: f.iluminacion }, (_, i) => `<circle cx="${x + (i - (f.iluminacion - 1) / 2) * 7}" cy="${y}" r="3" fill="${f.iluminacion >= 2 ? '#fff6b0' : '#c9b77a'}"/>`).join('')}</g>`).join('')}
    </svg>`;
  }
  function clubStadium() {
    const s = S(); const club = s.clubs[s.myClub]; const cd = G.clubData(s.myClub); const st = G.ensureStadium(s.myClub); const f = st.facilities;
    const projects = G.stadiumProjects();
    const lastGates = s.finance.filter((x) => x.gate > 0).slice(-5);
    const avgGate = lastGates.length ? lastGates.reduce((a, x) => a + x.gate, 0) / lastGates.length : 0;
    const fac = Object.entries(G.FACILITIES).map(([k, d]) => `<tr><td>${d.name}</td><td><b>${esc(d.labels[f[k]] || '—')}</b></td><td class="stars">${'★'.repeat(f[k])}${'☆'.repeat(d.max - f[k])}</td></tr>`).join('');
    const projRow = (p) => `<tr class="${p.blocked ? 'blocked' : ''}"><td><b>${esc(p.title)}</b>${p.kind === 'fac' ? `<div class="muted small">${esc(G.FACILITIES[p.key].desc)}</div>` : ''}${p.blocked ? `<div class="small" style="color:var(--warn)">🔒 ${esc(p.blocked)}</div>` : ''}</td>
      <td class="num">${G.money(p.cost)}</td><td class="num muted">${p.weeks} sem.</td>
      <td>${p.blocked || st.work ? '' : `<button class="btn sm ${club.budget >= p.cost ? 'primary' : ''}" data-action="project" data-id="${p.id}">Construir</button>`}</td></tr>`;
    const group = (g) => projects.filter((p) => p.group === g).sort((a, b) => !!a.blocked - !!b.blocked).map(projRow).join('');
    return `<div class="grid two">
      <div class="card"><div class="row between"><h2 style="margin:0">${esc(G.stadiumName(s.myClub))}</h2><span class="muted small">${esc(cd.city)}</span></div>
        ${stadiumSvg(s.myClub)}
        ${st.work ? `<div class="work"><b>🏗️ ${esc(st.work.title)}</b><div class="progress"><i style="width:${Math.round((1 - st.work.weeksLeft / st.work.weeksTotal) * 100)}%"></i></div><span class="muted small">Faltan ${st.work.weeksLeft} semana(s)</span></div>` : '<p class="muted small">No hay obras en curso. Se puede hacer una obra por vez.</p>'}
      </div>
      <div class="card"><h3>Resumen</h3>
        <dl class="kv"><dt>Capacidad</dt><dd><b>${club.capacity.toLocaleString('es-AR')}</b> <span class="muted small">(máximo ${G.MAX_CAPACITY.toLocaleString('es-AR')})</span></dd>
        <dt>Tribunas techadas</dt><dd>${G.roofs(st)} de 4</dd>
        <dt>Ocupación del último partido</dt><dd>${Math.round(st.lastFill * 100)}%</dd>
        <dt>Factor localía</dt><dd>${((G.atmosphere(s.myClub) - 1) * 100).toFixed(1)}% <span class="muted small">(lleno y techos ayudan)</span></dd>
        ${avgGate ? `<dt>Recaudación promedio</dt><dd>${G.money(avgGate)} por partido</dd>` : ''}
        <dt>Palcos por partido</dt><dd>${G.money(Math.round(G.PALCOS_INCOME[f.palcos] * club.rep / 70))}</dd>
        <dt>Tienda y museo</dt><dd>${G.money(G.merchIncome(s.myClub))} por semana</dd></dl>
        <table style="margin-top:10px"><tbody>${fac}</tbody></table>
        <div class="row" style="margin-top:12px"><label>Precio de la entrada (€): <input id="ticket" type="number" min="1" max="60" value="${club.ticketPrice}" style="width:80px"></label><button class="btn sm" data-action="set-ticket">Guardar</button></div>
        <p class="muted small">Entradas más caras recaudan más por persona, pero va menos gente.</p></div>
      <div class="card"><h3>Tribunas</h3><p class="muted small">Cada ampliación suma lugares. Para pasar del nivel 3, la tribuna tiene que estar techada.</p>
        <div class="table-wrap"><table><tbody>${Object.entries(G.STANDS).map(([k, d]) => `<tr><td>${d.name}</td><td class="num">${st.stands[k].cap.toLocaleString('es-AR')}</td><td>Nivel ${st.stands[k].level}/${G.STAND_MAX_LEVEL}</td><td>${st.stands[k].roof ? '☂️ Techada' : '<span class="muted">Sin techo</span>'}</td></tr>`).join('')}</tbody></table></div>
        <div class="table-wrap" style="margin-top:10px"><table class="projects"><tbody>${group('tribunas') || '<tr><td class="muted">No hay más obras posibles en las tribunas.</td></tr>'}</tbody></table></div></div>
      <div class="card"><h3>Instalaciones</h3><p class="muted small">Algunas mejoras necesitan que antes construyas otras (🔒).</p>
        <div class="table-wrap"><table class="projects"><tbody>${group('instalaciones') || '<tr><td class="muted">Todas las instalaciones están al máximo.</td></tr>'}</tbody></table></div></div>
    </div>`;
  }
  function clubStaff() {
    const s = S(); const club = s.clubs[s.myClub];
    return `<div class="card"><h2>Cuerpo técnico</h2><p class="muted small">Mejor nivel = mejor efecto, pero más sueldo. Contratar uno mejor cuesta una prima; bajar de nivel paga una indemnización.</p>
      <div class="table-wrap"><table><thead><tr><th>Puesto</th><th>Nivel</th><th class="num">Sueldo/s</th><th class="hide-sm">Efecto</th><th>Cambiar</th></tr></thead><tbody>
      ${Object.entries(G.STAFF_ROLES).map(([k, r]) => { const lvl = club.staff[k]; return `<tr><td><b>${r.name}</b></td><td class="stars">${'★'.repeat(lvl)}${'☆'.repeat(5 - lvl)}</td><td class="num">${G.money(G.STAFF_WAGE[lvl])}</td><td class="hide-sm small muted" style="white-space:normal;max-width:360px">${r.desc}</td>
        <td><div class="row">${lvl > 1 ? `<button class="btn sm" data-action="staff" data-role="${k}" data-lvl="${lvl - 1}">− Bajar</button>` : ''}${lvl < 5 ? `<button class="btn sm primary" data-action="staff" data-role="${k}" data-lvl="${lvl + 1}">+ Nivel ${lvl + 1} (${G.money(G.staffHireFee(lvl + 1))})</button>` : ''}</div></td></tr>`; }).join('')}
      </tbody></table></div><p class="small">Gasto total en cuerpo técnico: <b>${G.money(G.staffWages(s.myClub))}</b> por semana.</p></div>`;
  }
  function clubAcademy() {
    const s = S(); const club = s.clubs[s.myClub]; const lvl = club.academy;
    const youth = [...s.youthPool].sort((a, b) => b.pot - a.pot);
    return `<div class="grid two"><div class="card"><h2>Inferiores</h2>
        <p>Nivel <span class="stars">${'★'.repeat(lvl)}${'☆'.repeat(5 - lvl)}</span> · mantenimiento ${G.money(G.ACADEMY_UPKEEP[lvl])} por semana</p>
        <p class="muted small">Cada temporada suben juveniles. Con mejores inferiores llegan más chicos y con más potencial.</p>
        ${lvl < 5 ? `<button class="btn primary" data-action="academy-up">Mejorar a nivel ${lvl + 1} (${G.money(G.ACADEMY_COST[lvl + 1])})</button>` : '<p><b>Inferiores al máximo nivel.</b></p>'}</div>
      <div class="card"><h2>Juveniles de esta camada</h2>
        ${youth.length ? `<table><thead><tr><th>Pos</th><th>Jugador</th><th class="num">Edad</th><th class="num">Media</th><th class="num">Pot.</th><th></th></tr></thead><tbody>${youth.map((p) => `<tr><td>${posTag(p.pos)}</td><td>${esc(p.name)}</td><td class="num">${p.age}</td><td class="num">${ovrTag(p.ovr)}</td><td class="num"><b>${p.pot}</b></td>
          <td><div class="row"><button class="btn sm primary" data-action="youth-promote" data-id="${p.id}">Subir al plantel</button><button class="btn sm" data-action="youth-release" data-id="${p.id}">Dejar ir</button></div></td></tr>`).join('')}</tbody></table>
          <p class="muted small">Los que no subas antes del final de la temporada se van.</p>` : '<p class="muted">La próxima camada llega al empezar la temporada siguiente.</p>'}</div></div>`;
  }

  // ---------- Finanzas ----------
  function viewFinance() {
    const s = S(); const club = s.clubs[s.myClub];
    const wages = G.wageBill(s.myClub);
    const hist = s.finance.filter((f) => f.season === s.season);
    const maxAbs = Math.max(1, ...hist.map((f) => Math.abs(f.tv + f.gate + f.sponsor + (f.merch || 0) - f.wages - f.staff)));
    const sum = (k) => hist.reduce((a, f) => a + (f[k] || 0), 0);
    return `<div class="grid two">
      <div class="card"><h3>Resumen</h3>
        <div class="stat" style="color:${club.budget < 0 ? 'var(--bad)' : 'var(--accent)'}">${G.money(club.budget)}</div><p class="muted small">Presupuesto disponible</p>
        <dl class="kv"><dt>Sueldos de jugadores / semana</dt><dd>${G.money(wages)}</dd><dt>Cuerpo técnico e inferiores / semana</dt><dd>${G.money(G.staffWages(s.myClub) + G.ACADEMY_UPKEEP[club.academy])}</dd>
        <dt>TV / semana</dt><dd>${G.money(G.tvIncome(s.myClub))}</dd><dt>Sponsors / semana</dt><dd>${G.money((club.sponsor ? club.sponsor.perWeek : 0) + (club.stadiumSponsor ? club.stadiumSponsor.perWeek : 0))}</dd></dl></div>
      <div class="card"><h3>Temporada ${s.season}</h3>
        <dl class="kv"><dt>TV</dt><dd>${G.money(sum('tv'))}</dd><dt>Entradas y palcos</dt><dd>${G.money(sum('gate'))}</dd><dt>Tienda y museo</dt><dd>${G.money(sum('merch'))}</dd><dt>Sponsors y premios</dt><dd>${G.money(sum('sponsor'))}</dd>
        <dt>Sueldos</dt><dd>-${G.money(sum('wages'))}</dd><dt>Cuerpo técnico e inferiores</dt><dd>-${G.money(sum('staff'))}</dd></dl>
        <p class="muted small">Los premios de liga y de copa, los fichajes y las obras se cobran o pagan aparte.</p></div>
      <div class="card" style="grid-column:1/-1"><h3>Resultado por semana</h3>
        ${hist.length ? `<div class="bars">${hist.map((f) => { const net = f.tv + f.gate + f.sponsor + (f.merch || 0) - f.wages - f.staff; return `<div class="${net < 0 ? 'neg' : ''}" style="height:${Math.abs(net) / maxAbs * 100}%" title="Semana ${f.week}: ${G.money(net)}"></div>`; }).join('')}</div>` : '<p class="muted">Todavía no se jugaron semanas.</p>'}</div>
    </div>`;
  }

  // ---------- Clubes ----------
  function viewClubs() {
    const s = S(); const id = ui.viewClub || s.myClub; const cd = G.clubData(id); const club = s.clubs[id];
    const squad = sortPlayers(G.squad(id), 'pos'); const div = G.divisionOf(id);
    return `<div class="card"><div class="row between"><div class="row">${crest(id, 'lg')}<div><h2 style="margin:0">${esc(cd.name)}</h2><span class="muted">${esc(cd.city)} · ${G.divisionName(div)}</span></div></div>
      <select id="club-select">${[1, 2].map((d) => `<optgroup label="${G.divisionName(d)}">${s.divisions[d].map((c) => G.clubData(c)).sort((a, b) => a.name.localeCompare(b.name)).map((c) => `<option value="${c.id}" ${c.id === id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</optgroup>`).join('')}</select></div>
      <dl class="kv" style="margin:14px 0"><dt>Estadio</dt><dd>${esc(G.stadiumName(id))} (≈${club.capacity.toLocaleString('es-AR')})</dd><dt>Posición</dt><dd>${G.leagueRoundsPlayed(div) ? G.position(id) + 'º' : '–'}</dd>
      <dt>Formación</dt><dd>${esc(club.formation)}</dd><dt>Valor del plantel</dt><dd>${G.money(squad.reduce((a, p) => a + p.value, 0))}</dd><dt>Sponsor</dt><dd>${club.sponsor ? esc(club.sponsor.brand) : '—'}</dd><dt>Reputación</dt><dd class="stars">${stars(club.rep)}</dd></dl>
      <details style="margin-bottom:12px"><summary class="muted" style="cursor:pointer">Ver el estadio</summary><div style="max-width:520px">${stadiumSvg(id)}</div></details>
      ${playersTable(squad, { market: id !== s.myClub })}</div>`;
  }

  // ---------- Opciones ----------
  function viewOptions() {
    return `<div class="grid two"><div class="card"><h3>Partida</h3>
      <p>La partida se guarda sola en este navegador después de cada acción.</p>
      <p class="muted small">Para seguir en otro dispositivo, exportá la partida como archivo y después importala allá.</p>
      <div class="row"><button class="btn" data-action="export">Exportar partida (.json)</button><button class="btn" data-action="import">Importar partida</button></div>
      <hr style="border-color:var(--line);margin:18px 0"><button class="btn danger" data-action="new-game">Empezar una partida nueva</button></div>
      <div class="card"><h3>Acerca de</h3><p class="small">Planteles reales de la Liga Profesional y la Primera Nacional 2026 (fuente: Transfermarkt, diciembre 2026). Escudos de Transfermarkt. Las medias se calculan a partir del valor de mercado y la edad. Las marcas de sponsors son ficticias.</p>
      <p class="small muted">Para editar clubes, estadios o jugadores, modificá <code>data-clubs.js</code> y <code>data-players.js</code>.</p></div></div>`;
  }

  // ---------- Jugar semana ----------
  function playWeek() {
    const s = S();
    if (s.sponsorOffers.length && !s.clubs[s.myClub].sponsor) toast('Se firmó automáticamente la primera oferta de sponsor.');
    const res = G.playWeek(); if (!res) return;
    if (res.mine) liveMatch(res.mine, res.week); else { openModal(`<div class="row between"><h2>Semana ${res.week + 1}</h2><span class="muted">Esta semana no jugaste</span></div>${weekResultsHtml(res.week)}<div class="row" style="margin-top:14px;justify-content:flex-end"><button class="btn primary" data-action="close">Continuar</button></div>`, true); render(); }
  }
  function liveMatch(x, week) {
    const s = S(); const m = x.m;
    openModal(`<div class="row between"><h2>${esc(x.label)}</h2><span class="minute" id="lm-min">0'</span></div>
      <div class="match-head"><div class="team">${crest(m.h, 'lg')}${esc(G.clubName(m.h))}</div><div class="score" id="lm-score">0 - 0</div><div class="team">${crest(m.a, 'lg')}${esc(G.clubName(m.a))}</div></div>
      <p class="muted small" style="text-align:center">${m.neutral ? 'Estadio neutral' : esc(G.stadiumName(m.h))}</p>
      <div class="feed" id="lm-feed"></div>
      <div class="row" style="margin-top:14px;justify-content:flex-end"><button class="btn" id="lm-skip">Saltar ⏩</button></div>`, true);
    let min = 0, hg = 0, ag = 0; const feed = document.getElementById('lm-feed'); const evs = [...(m.events || [])];
    let timer = null;
    const finish = () => {
      clearInterval(timer);
      const w = G.winnerOf(m); const won = w === s.myClub; const draw = !w;
      openModal(`<div class="row between"><h2>Final · ${esc(x.label)}</h2><span class="minute" style="color:${won ? 'var(--accent)' : draw ? 'var(--muted)' : 'var(--bad)'}">${won ? (m.pens ? 'GANAMOS POR PENALES' : 'VICTORIA') : draw ? 'EMPATE' : (m.pens ? 'PERDIMOS POR PENALES' : 'DERROTA')}</span></div>
        ${matchReportHtml(m)}${weekResultsHtml(week)}
        <div class="row" style="margin-top:14px;justify-content:flex-end"><button class="btn primary" data-action="close">Continuar</button></div>`, true);
      render();
    };
    const tick = () => {
      min++;
      while (evs.length && evs[0].min <= min) {
        const e = evs.shift(); if (e.type === 'goal') { if (e.club === m.h) hg++; else ag++; }
        feed.insertAdjacentHTML('afterbegin', `<div class="ev ${e.club === m.h ? 'home' : 'away'}"><span class="minute">${e.min}'</span> ${eventText(e)}</div>`);
      }
      if (min === 45) feed.insertAdjacentHTML('afterbegin', `<div class="ev muted">Entretiempo: ${hg} - ${ag}</div>`);
      const elMin = document.getElementById('lm-min'); const elScore = document.getElementById('lm-score');
      if (!elMin) { clearInterval(timer); return; }
      elMin.textContent = min + "'"; elScore.textContent = `${hg} - ${ag}`;
      if (min >= 90) finish();
    };
    timer = setInterval(tick, 70);
    document.getElementById('lm-skip').addEventListener('click', finish);
  }

  // ---------- Fin de temporada ----------
  function seasonEnd() {
    const sum = G.seasonSummary(); const s = S(); const ok = sum.myPos <= sum.objective;
    const champ = (id, label) => `<div class="row" style="margin:8px 0">${crest(id, 'lg')}<div><div class="muted small">${label}</div><div style="font-size:18px;font-weight:800">${esc(G.clubName(id))}</div></div></div>`;
    const list = (ids) => ids.map((id) => `${crest(id, 'sm')} ${esc(G.clubName(id))}`).join(', ');
    const sc = (arr) => `<table><tbody>${arr.map((p) => `<tr><td>${crest(p.club, 'sm')} ${esc(p.name)}</td><td class="num"><b>${p.stats.goals}</b></td></tr>`).join('')}</tbody></table>`;
    openModal(`<h2>Fin de la temporada ${s.season}</h2>
      <div class="grid three">${champ(sum.champ1, 'Campeón Liga Profesional')}${champ(sum.champ2, 'Campeón Primera Nacional')}${sum.cupChamp ? champ(sum.cupChamp, 'Campeón Copa Argentina') : ''}</div>
      <p>Terminaste <b>${sum.myPos}º</b> en la ${G.divisionName(sum.myDiv)}. Objetivo: ${G.objectiveText(s.myClub)} ${ok ? '✅ ¡Cumplido!' : '❌ No cumplido'}</p>
      <p class="small">⬆️ Ascienden: ${list(sum.promoted)}<br>⬇️ Descienden: ${list(sum.relegated)}</p>
      <div class="grid two"><div><h3>Goleadores Liga Profesional</h3>${sc(sum.scorers1)}</div><div><h3>Goleadores Primera Nacional</h3>${sc(sum.scorers2)}</div></div>
      <p class="muted small">Al continuar: se cobran los premios, los jugadores cumplen un año, algunos se retiran, llega la nueva camada de inferiores y se arma el nuevo fixture.</p>
      <div class="row" style="justify-content:flex-end"><button class="btn primary" data-action="new-season">Empezar temporada ${s.season + 1}</button></div>`, true);
  }

  // ---------- Exportar / importar ----------
  function exportSave() {
    const blob = new Blob([G.exportSave()], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `manager-lpf-${S().season}-semana${S().week}.json`; a.click(); URL.revokeObjectURL(a.href);
  }
  function importSave() {
    const input = document.createElement('input'); input.type = 'file'; input.accept = '.json,application/json';
    input.onchange = async () => { try { G.importSave(await input.files[0].text()); ui.view = 'panel'; render(); toast('Partida importada.'); } catch (e) { toast('No se pudo importar: ' + e.message); } };
    input.click();
  }

  // ---------- Eventos ----------
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]'); if (!el) return;
    const a = el.dataset.action; const id = el.dataset.id; const s = S();
    if (el.tagName === 'A') e.preventDefault();
    const res = (r) => { toast(r.msg); render(); return r; };
    switch (a) {
      case 'pick-club': G.newGame(id); ui.view = 'panel'; render(); break;
      case 'continue': G.load(); render(); break;
      case 'import-start': importSave(); break;
      case 'nav': ui.view = el.dataset.view; ui.tacticSel = null; render(); window.scrollTo(0, 0); break;
      case 'go-club': ui.view = 'club'; ui.clubTab = el.dataset.tab; render(); break;
      case 'play': playWeek(); break;
      case 'season-end': seasonEnd(); break;
      case 'new-season': G.startNewSeason(); closeModal(); ui.view = 'panel'; render(); break;
      case 'close': closeModal(); break;
      case 'sort': ui.squadSort = el.dataset.key; render(); break;
      case 'player': playerModal(id); break;
      case 'toggle-sale': { const on = G.toggleForSale(id); closeModal(); toast(on ? 'Jugador en la lista de venta.' : 'Jugador fuera de la lista de venta.'); render(); break; }
      case 'release': { const p = G.player(id); if (!confirmInline(el, `¿Rescindir a ${p.name}?`)) break; const r = G.releasePlayer(id); toast(r.msg); if (r.ok) { closeModal(); render(); } break; }
      case 'sign-free': { const r = G.signFree(id); toast(r.msg); if (r.ok) { closeModal(); render(); } break; }
      case 'make-offer': {
        const fee = Math.round(+document.getElementById('offer-fee').value);
        if (!(fee > 0)) { toast('Ingresá un monto válido.'); break; }
        const r = G.makeOffer(id, fee); toast(r.msg); if (r.ok) { closeModal(); render(); } break;
      }
      case 'offer-accept': res(G.answerOffer(id, true)); break;
      case 'offer-reject': res(G.answerOffer(id, false)); break;
      case 'auto-xi': G.autoLineup(s.myClub); G.save(); ui.tacticSel = null; render(); break;
      case 'slot': { const i = +el.dataset.i; ui.tacticSel = ui.tacticSel === i ? null : i; render(); break; }
      case 'pick-for-slot': pickForSlot(id); break;
      case 'week-results': weekModal(+el.dataset.w); break;
      case 'match-report': matchReportModal(+el.dataset.w, el.dataset.h); break;
      case 'table-tab': ui.tableTab = el.dataset.tab; render(); break;
      case 'stats-div': ui.statsDiv = +el.dataset.tab; render(); break;
      case 'club-tab': ui.clubTab = el.dataset.tab; render(); break;
      case 'view-club': ui.viewClub = id; ui.view = 'clubes'; render(); window.scrollTo(0, 0); break;
      case 'market-tab': ui.marketTab = el.dataset.tab; render(); break;
      case 'market-filter': readMarketFilter(); render(); break;
      case 'market-clear': ui.marketFilter = { q: '', pos: '', max: '', minOvr: '', club: '', div: '' }; render(); break;
      case 'set-ticket': { const v = Math.round(+document.getElementById('ticket').value); if (v >= 1 && v <= 60) { s.clubs[s.myClub].ticketPrice = v; G.save(); toast('Precio actualizado.'); render(); } else toast('Elegí un precio entre 1 y 60.'); break; }
      case 'choose-sponsor': G.chooseSponsor(+el.dataset.i); toast('¡Sponsor firmado!'); render(); break;
      case 'stadium-sponsor': if (confirmInline(el, '¿Seguro? Dura 3 temporadas')) { G.acceptStadiumSponsor(); render(); } break;
      case 'project': res(G.startProject(id)); break;
      case 'staff': res(G.setStaffLevel(el.dataset.role, +el.dataset.lvl)); break;
      case 'academy-up': res(G.upgradeAcademy()); break;
      case 'youth-promote': res(G.promoteYouth(id)); break;
      case 'youth-release': G.releaseYouth(id); render(); break;
      case 'export': exportSave(); break;
      case 'import': importSave(); break;
      case 'new-game': if (confirmInline(el, '¿Seguro? Se borra la partida actual')) { G.deleteSave(); render(); } break;
    }
  });
  document.addEventListener('change', (e) => { if (e.target.id === 'club-select') { ui.viewClub = e.target.value; render(); } });
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id && e.target.id.startsWith('f-')) { readMarketFilter(); render(); } });
  function readMarketFilter() {
    const v = (id) => document.getElementById(id).value;
    ui.marketFilter = { q: v('f-q').trim(), pos: v('f-pos'), club: v('f-club'), div: v('f-div'), max: v('f-max'), minOvr: v('f-ovr') };
  }
  function confirmInline(el, text) {
    if (el.dataset.armed === '1') return true;
    el.dataset.armed = '1'; const old = el.textContent; el.textContent = text + ' (tocá de nuevo)';
    setTimeout(() => { if (el.isConnected) { el.dataset.armed = ''; el.textContent = old; } }, 4000);
    return false;
  }

  if (G.load()) render(); else renderStart();
})();
