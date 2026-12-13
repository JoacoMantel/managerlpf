// Interfaz: vistas, navegación y eventos.
(function () {
  'use strict';
  const G = window.Game;
  const $app = document.getElementById('app');
  const $modal = document.getElementById('modal');
  const $modalBox = document.getElementById('modal-box');
  const $toast = document.getElementById('toast');

  const ui = { view: 'panel', squadSort: 'pos', marketFilter: { q: '', pos: '', max: '', minOvr: '', club: '' }, marketTab: 'buscar', tacticSel: null, viewClub: null, tableTab: 'tabla' };

  // ---------- Helpers ----------
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const S = () => G.state();
  function crest(clubId, size = '') {
    const c = G.clubData(clubId); if (!c) return '';
    return `<span class="crest ${size}" style="background:linear-gradient(135deg, ${c.colors[0]} 50%, ${c.colors[1]} 50%);color:${textOn(c.colors[0])}" title="${esc(c.name)}">${esc(c.short)}</span>`;
  }
  function textOn(hex) { const n = parseInt(hex.slice(1), 16); const l = ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000; return l > 150 ? '#111' : '#fff'; }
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
  function toast(msg) { $toast.textContent = msg; $toast.classList.remove('hidden'); clearTimeout(toast.t); toast.t = setTimeout(() => $toast.classList.add('hidden'), 3200); }
  function openModal(html, wide) { $modalBox.innerHTML = html; $modalBox.classList.toggle('wide', !!wide); $modal.classList.remove('hidden'); }
  function closeModal() { $modal.classList.add('hidden'); $modalBox.innerHTML = ''; }
  $modal.addEventListener('click', (e) => { if (e.target === $modal) closeModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });
  const avgRating = (p) => (p.stats.apps ? (p.stats.ratingSum / p.stats.apps).toFixed(2) : '-');

  // ---------- Pantalla inicial ----------
  function renderStart() {
    const clubs = [...window.CLUBS_DATA].sort((a, b) => b.rep - a.rep);
    $app.innerHTML = `
      <div class="hero">
        <h1>⚽ Manager LPF</h1>
        <p class="muted">Dirigí a un club de la Liga Profesional Argentina con sus planteles reales.</p>
        ${G.hasSave() ? '<p><button class="btn primary" data-action="continue">Continuar partida guardada</button></p>' : ''}
        <p class="row" style="justify-content:center"><button class="btn sm" data-action="import-start">Importar partida (.json)</button></p>
        <h3 style="margin-top:24px">Elegí tu club</h3>
      </div>
      <div class="club-pick">
        ${clubs.map((c) => {
          const squad = window.PLAYERS_RAW.split('#' + c.id + '\n')[1]?.split('#')[0].trim().split('\n') || [];
          const val = squad.reduce((s, l) => s + (+l.split(';')[4] || 0), 0);
          return `<button class="club-card" data-action="pick-club" data-id="${c.id}">
            ${crest(c.id, 'lg')}
            <div><div><b>${esc(c.name)}</b></div><div class="stars">${stars(c.rep)}</div>
            <div class="muted small">Plantel: ${G.money(val)}</div></div></button>`;
        }).join('')}
      </div>`;
  }

  // ---------- Estructura principal ----------
  const VIEWS = [
    ['panel', 'Panel'], ['plantel', 'Plantel'], ['tactica', 'Táctica'], ['calendario', 'Calendario'], ['tabla', 'Tabla'],
    ['mercado', 'Mercado'], ['finanzas', 'Finanzas'], ['clubes', 'Clubes'], ['opciones', 'Opciones'],
  ];
  function render() {
    if (!S()) return renderStart();
    const s = S(); const me = s.clubs[s.myClub]; const cd = G.clubData(s.myClub);
    const total = G.totalRounds();
    const offersN = s.offers.length;
    $app.innerHTML = `
      <header class="topbar">
        <div class="brand">${crest(s.myClub)} <span>${esc(cd.name)}</span></div>
        <div class="topinfo">
          <span>Temporada <b>${s.season}</b></span>
          <span>Fecha <b>${Math.min(s.round + 1, total)}/${total}</b></span>
          <span>Posición <b>${s.round === 0 ? '–' : G.position(s.myClub) + 'º'}</b></span>
          <span>Presupuesto <b style="color:${me.budget < 0 ? 'var(--bad)' : 'inherit'}">${G.money(me.budget)}</b></span>
        </div>
        <div class="spacer"></div>
        ${s.seasonOver ? '<button class="btn primary" data-action="season-end">Cerrar temporada ▶</button>' : '<button class="btn primary" data-action="play">Jugar fecha ▶</button>'}
      </header>
      <nav class="nav">${VIEWS.map(([k, l]) => `<button data-action="nav" data-view="${k}" class="${ui.view === k ? 'active' : ''}">${l}${k === 'mercado' && offersN ? `<span class="badge">${offersN}</span>` : ''}</button>`).join('')}</nav>
      <main id="view"></main>`;
    const v = document.getElementById('view');
    const fn = { panel: viewPanel, plantel: viewSquad, tactica: viewTactics, calendario: viewCalendar, tabla: viewTable, mercado: viewMarket, finanzas: viewFinance, clubes: viewClubs, opciones: viewOptions }[ui.view];
    v.innerHTML = fn();
    if (ui.view === 'tactica') bindTactics();
  }

  // ---------- Panel ----------
  function viewPanel() {
    const s = S(); const next = G.nextMatch(s.myClub);
    const table = G.table(); const myRow = table.find((r) => r.id === s.myClub); const pos = G.position(s.myClub);
    let nextHtml = '<p class="muted">La temporada terminó. Cerrala para ver el resumen y arrancar la siguiente.</p>';
    if (next) {
      const home = next.h === s.myClub; const rival = home ? next.a : next.h;
      const rs = G.teamStrength(rival), ms = G.teamStrength(s.myClub);
      const venue = G.clubData(next.h);
      nextHtml = `<div class="match-head">
          <div class="team">${crest(next.h, 'lg')}${esc(G.clubData(next.h).name)}</div>
          <div class="muted">vs</div>
          <div class="team">${crest(next.a, 'lg')}${esc(G.clubData(next.a).name)}</div></div>
        <p class="muted small" style="text-align:center">${esc(venue.stadium)} · ${esc(venue.city)} · ${home ? 'Local' : 'Visitante'}</p>
        <div class="statline"><b>${ms.att.toFixed(0)}</b><span class="muted small" style="text-align:center">Ataque (vos / rival)</span><b>${rs.att.toFixed(0)}</b></div>
        <div class="statline"><b>${ms.mid.toFixed(0)}</b><span class="muted small" style="text-align:center">Mediocampo</span><b>${rs.mid.toFixed(0)}</b></div>
        <div class="statline"><b>${ms.def.toFixed(0)}</b><span class="muted small" style="text-align:center">Defensa</span><b>${rs.def.toFixed(0)}</b></div>
        <p class="small muted">${s.round ? `Rival en la tabla: ${G.position(rival)}º · ` : ''} Formación ${esc(s.clubs[rival].formation)}</p>`;
    }
    const offers = s.offers.map((o) => offerRow(o)).join('');
    const myPlayers = G.squad(s.myClub);
    const topScorer = [...myPlayers].sort((a, b) => b.stats.goals - a.stats.goals)[0];
    const unavailable = myPlayers.filter((p) => !G.available(p));
    return `<div class="grid two">
      <div class="card"><h3>Próximo partido</h3>${nextHtml}</div>
      <div class="card"><h3>Temporada</h3>
        <div class="grid three" style="gap:10px">
          <div><div class="muted small">Posición</div><div class="stat">${s.round === 0 ? '–' : pos + 'º'}</div></div>
          <div><div class="muted small">Puntos</div><div class="stat">${myRow.pts}</div></div>
          <div><div class="muted small">G-E-P</div><div class="stat" style="font-size:22px">${myRow.g}-${myRow.e}-${myRow.p}</div></div>
        </div>
        <p class="small">Objetivo de la directiva: <b>${G.objectiveText(s.myClub)}</b> ${s.round === 0 ? '' : pos <= G.objectivePos(s.myClub) ? '✅' : '⚠️'}</p>
        <p class="small">Racha: <span class="form">${myRow.form.slice(-5).map((f) => `<span class="${f}">${f}</span>`).join('')}</span></p>
        ${topScorer && topScorer.stats.goals ? `<p class="small">Goleador: <b>${esc(topScorer.name)}</b> (${topScorer.stats.goals})</p>` : ''}
        ${unavailable.length ? `<p class="small">Bajas: ${unavailable.map((p) => esc(p.name) + statusTags(p)).join(', ')}</p>` : ''}
      </div>
      ${offers ? `<div class="card"><h3>Ofertas recibidas</h3>${offers}</div>` : ''}
      <div class="card"><h3>Noticias</h3><ul class="news">${s.news.slice(0, 40).map((n) => `<li class="${n.important ? 'imp' : ''}"><span class="when">T${n.season} F${n.round}</span>${esc(n.text)}</li>`).join('')}</ul></div>
    </div>`;
  }
  function offerRow(o) {
    const p = G.player(o.pid);
    return `<div class="row between" style="padding:8px 0;border-bottom:1px solid var(--line)">
      <div>${crest(o.club, 'sm')} <b>${esc(G.clubData(o.club).name)}</b> ofrece <b>${G.money(o.fee)}</b> por ${esc(p.name)} <span class="muted small">(valor ${G.money(p.value)})</span></div>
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
  function playersTable(list, opts = {}) {
    const sortable = (k, label, cls = '') => `<th class="sortable ${cls}" data-action="sort" data-key="${k}">${label}${ui.squadSort === k ? ' ▾' : ''}</th>`;
    return `<div class="table-wrap"><table><thead><tr>
      ${sortable('pos', 'Pos')}${sortable('name', 'Jugador')}${opts.club ? '<th>Club</th>' : ''}${sortable('age', 'Edad', 'num')}<th class="hide-sm">Nac.</th>
      ${sortable('ovr', 'Media', 'num')}${sortable('pot', 'Pot.', 'num')}${opts.market ? '' : sortable('fit', 'Físico')}${opts.market ? '' : '<th class="hide-sm">Moral</th>'}
      ${sortable('value', 'Valor', 'num')}${sortable('wage', 'Sueldo/f', 'num hide-sm')}
      ${opts.market ? '<th class="num">Piden</th>' : `${sortable('apps', 'PJ', 'num')}${sortable('goals', 'G', 'num')}<th class="num">A</th><th class="num">Prom</th>`}
    </tr></thead><tbody>
    ${list.map((p) => `<tr class="clickable" data-action="${opts.market ? 'market-player' : 'player'}" data-id="${p.id}">
      <td>${posTag(p.pos)}</td><td><b>${esc(p.name)}</b>${statusTags(p)}</td>${opts.club ? `<td>${crest(p.club, 'sm')} <span class="small">${esc(G.clubData(p.club).short)}</span></td>` : ''}
      <td class="num">${p.age}</td><td class="hide-sm muted">${esc(p.nat)}</td><td class="num">${ovrTag(p.ovr)}</td><td class="num muted">${p.pot}</td>
      ${opts.market ? '' : `<td>${bar(p.fitness, p.fitness < 70 ? 'var(--warn)' : '')}</td><td class="hide-sm">${bar(p.morale, 'var(--blue)')}</td>`}
      <td class="num">${G.money(p.value)}</td><td class="num hide-sm">${G.money(p.wage)}</td>
      ${opts.market ? `<td class="num">${G.money(G.askingPrice(p))}</td>` : `<td class="num">${p.stats.apps}</td><td class="num">${p.stats.goals}</td><td class="num">${p.stats.assists}</td><td class="num">${avgRating(p)}</td>`}
    </tr>`).join('')}</tbody></table></div>`;
  }
  function viewSquad() {
    const s = S(); const list = sortPlayers(G.squad(s.myClub), ui.squadSort);
    const wages = list.reduce((a, p) => a + p.wage, 0); const value = list.reduce((a, p) => a + p.value, 0);
    return `<div class="card"><div class="row between"><h2>Plantel (${list.length})</h2>
      <span class="muted small">Valor total ${G.money(value)} · Sueldos por fecha ${G.money(wages)}</span></div>
      <p class="muted small">Tocá un jugador para ver su ficha, ponerlo en venta o rescindirle el contrato.</p>
      ${playersTable(list)}</div>`;
  }
  function playerModal(pid, market) {
    const s = S(); const p = G.player(pid); const mine = p.club === s.myClub;
    const fits = Object.keys(G.POS_NAMES).filter((k) => G.fitFactor(p.pos, k) >= 0.93 && k !== p.pos).map((k) => G.POS_NAMES[k]);
    const clubName = p.club === 'libre' ? 'Libre' : G.clubData(p.club).name;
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
    openModal(`<div class="row between"><h2>${esc(p.name)}</h2><button class="btn sm" data-action="close">✕</button></div>
      <div class="row" style="margin-bottom:12px">${p.club !== 'libre' ? crest(p.club) : ''} <span>${esc(clubName)}</span> ${posTag(p.pos)} ${ovrTag(p.ovr)} ${statusTags(p)}</div>
      <dl class="kv">
        <dt>Posición</dt><dd>${G.POS_NAMES[p.pos]}${fits.length ? ` <span class="muted small">(también: ${fits.join(', ')})</span>` : ''}</dd>
        <dt>Edad</dt><dd>${p.age} años</dd><dt>Nacionalidad</dt><dd>${esc(p.nat)}</dd>
        <dt>Media / Potencial</dt><dd>${p.ovr} / ${p.pot}</dd>
        <dt>Valor de mercado</dt><dd>${G.money(p.value)}</dd><dt>Sueldo por fecha</dt><dd>${G.money(p.wage)}</dd>
        <dt>Físico</dt><dd>${bar(p.fitness)} ${p.fitness}%</dd><dt>Moral</dt><dd>${bar(p.morale, 'var(--blue)')} ${p.morale}</dd>
        <dt>Temporada</dt><dd>${p.stats.apps} PJ · ${p.stats.goals} goles · ${p.stats.assists} asistencias · prom. ${avgRating(p)} · ${p.stats.yellows} 🟨 ${p.stats.reds} 🟥</dd>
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
    const str = G.teamStrength(s.myClub);
    const selSlot = ui.tacticSel;
    return `<div class="grid two">
      <div class="card">
        <div class="row between"><h2>Alineación</h2><button class="btn sm" data-action="auto-xi">Alineación automática</button></div>
        <div class="row" style="margin-bottom:12px">
          <label>Formación <select id="formation">${Object.keys(G.FORMATIONS).map((f) => `<option ${f === club.formation ? 'selected' : ''}>${f}</option>`).join('')}</select></label>
          <label>Mentalidad <select id="mentality">${Object.keys(G.MENTALITY).map((m) => `<option value="${m}" ${m === club.mentality ? 'selected' : ''}>${m[0].toUpperCase() + m.slice(1)}</option>`).join('')}</select></label>
        </div>
        <div class="pitch"><div class="box top"></div><div class="box bottom"></div>
          ${slots.map((slot, i) => {
            const p = G.player(club.lineup[i]);
            const bad = p && G.fitFactor(p.pos, slot) < 0.9;
            return `<button class="slot ${selSlot === i ? 'sel' : ''} ${bad ? 'bad' : ''}" style="left:${xy[i][0]}%;top:${xy[i][1]}%" data-action="slot" data-i="${i}" title="${G.POS_NAMES[slot]}">
              <span class="dot" style="background:${cd.colors[0]};color:${textOn(cd.colors[0])};border-color:${cd.colors[1]}">${p ? p.ovr : '?'}</span>
              <span class="nm">${G.POS_SHORT[slot]} · ${p ? esc(p.name.split(' ').slice(-1)[0]) : '—'}</span></button>`;
          }).join('')}
        </div>
        <p class="muted small">Tocá un puesto en la cancha y después un jugador de la lista para ponerlo ahí. El borde rojo indica un jugador fuera de su posición.</p>
        <div class="statline"><span class="muted small">Ataque</span>${bar(str.att, '')}<b>${str.att.toFixed(1)}</b></div>
        <div class="statline"><span class="muted small">Medio</span>${bar(str.mid, '')}<b>${str.mid.toFixed(1)}</b></div>
        <div class="statline"><span class="muted small">Defensa</span>${bar(str.def, '')}<b>${str.def.toFixed(1)}</b></div>
      </div>
      <div class="card">
        <h3>${selSlot !== null && selSlot !== undefined ? `Elegí para ${G.POS_NAMES[slots[selSlot]]}` : 'Suplentes y reservas'}</h3>
        <div class="table-wrap"><table><thead><tr><th>Pos</th><th>Jugador</th><th class="num">Media</th>${selSlot != null ? '<th class="num">En el puesto</th>' : ''}<th>Físico</th></tr></thead><tbody>
        ${(selSlot != null ? sortPlayers(G.squad(s.myClub), 'pos').sort((a, b) => G.effRating(b, slots[selSlot]) - G.effRating(a, slots[selSlot])) : bench).map((p) => `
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
    if (cur >= 0) club.lineup[cur] = club.lineup[i]; // intercambio de puestos
    club.lineup[i] = pid; ui.tacticSel = null; G.save(); render();
  }

  // ---------- Calendario ----------
  function viewCalendar() {
    const s = S();
    return `<div class="card"><h2>Calendario ${s.season}</h2><div class="table-wrap"><table><thead><tr><th>Fecha</th><th>Local</th><th class="num">Resultado</th><th>Visitante</th><th class="hide-sm">Estadio</th></tr></thead><tbody>
      ${s.fixtures.map((round, r) => {
        const m = round.find((x) => x.h === s.myClub || x.a === s.myClub);
        if (!m) return '';
        const win = m.played && ((m.h === s.myClub && m.hg > m.ag) || (m.a === s.myClub && m.ag > m.hg));
        const draw = m.played && m.hg === m.ag;
        return `<tr class="${m.played ? 'clickable' : ''} ${r === s.round ? 'me' : ''}" ${m.played ? `data-action="round-results" data-r="${r}"` : ''}>
          <td>${r + 1}</td><td>${crest(m.h, 'sm')} ${esc(G.clubData(m.h).name)}</td>
          <td class="num"><b style="color:${m.played ? (win ? 'var(--accent)' : draw ? 'var(--muted)' : 'var(--bad)') : 'inherit'}">${m.played ? `${m.hg} - ${m.ag}` : '-'}</b></td>
          <td>${crest(m.a, 'sm')} ${esc(G.clubData(m.a).name)}</td><td class="hide-sm muted small">${esc(G.clubData(m.h).stadium)}</td></tr>`;
      }).join('')}</tbody></table></div><p class="muted small">Tocá una fecha jugada para ver todos los resultados.</p></div>`;
  }
  function roundModal(r) {
    const s = S(); const round = s.fixtures[r];
    openModal(`<div class="row between"><h2>Fecha ${r + 1}</h2><button class="btn sm" data-action="close">✕</button></div>
      <table><tbody>${round.map((m) => `<tr class="clickable ${m.h === s.myClub || m.a === s.myClub ? 'me' : ''}" data-action="match-report" data-r="${r}" data-h="${m.h}">
        <td>${crest(m.h, 'sm')} ${esc(G.clubData(m.h).name)}</td><td class="num"><b>${m.played ? `${m.hg} - ${m.ag}` : '-'}</b></td><td>${crest(m.a, 'sm')} ${esc(G.clubData(m.a).name)}</td></tr>`).join('')}</tbody></table>`);
  }
  function eventText(e) {
    const p = G.player(e.player); const n = p ? esc(p.name) : 'Jugador';
    if (e.type === 'goal') { const a = e.assist && G.player(e.assist); return `⚽ <b>${n}</b>${e.pen ? ' (penal)' : ''}${a ? ` <span class="muted small">asist. ${esc(a.name)}</span>` : ''}`; }
    if (e.type === 'yellow') return `🟨 ${n}`;
    if (e.type === 'red') return `🟥 ${n} es expulsado`;
    if (e.type === 'injury') return `🩹 ${n} se lesiona (${e.weeks} f.)`;
    return '';
  }
  function matchReportHtml(m) {
    const s = S(); const ratings = m.ratings || {};
    // titulares de ese partido (jugadores retirados después ya no existen)
    const lineupList = (clubId) => ((m.xi && m.xi[clubId]) || []).filter((id) => G.player(id) && ratings[id] != null);
    const possA = 100 - m.possH;
    return `<div class="match-head"><div class="team">${crest(m.h, 'lg')}${esc(G.clubData(m.h).name)}</div>
        <div class="score">${m.hg} - ${m.ag}</div><div class="team">${crest(m.a, 'lg')}${esc(G.clubData(m.a).name)}</div></div>
      <p class="muted small" style="text-align:center">${esc(G.clubData(m.h).stadium)}${m.attendance ? ` · ${m.attendance.toLocaleString('es-AR')} espectadores` : ''}</p>
      <div class="statline"><b>${m.possH}%</b><span class="split"><i style="width:${m.possH}%"></i><i style="width:${possA}%"></i></span><b style="text-align:right">${possA}%</b></div>
      <div class="statline"><b>${m.shotsH}</b><span class="muted small" style="text-align:center">Remates</span><b style="text-align:right">${m.shotsA}</b></div>
      <div class="feed">${(m.events || []).map((e) => `<div class="ev ${e.club === m.h ? 'home' : 'away'}"><span class="minute">${e.min}'</span> ${eventText(e)}</div>`).join('') || '<div class="muted">Sin incidencias destacadas.</div>'}</div>
      <div class="grid two" style="margin-top:12px">${[m.h, m.a].map((c) => `<div><h3>${esc(G.clubData(c).short)} · puntajes</h3><table><tbody>${lineupList(c).sort((a, b) => ratings[b] - ratings[a]).map((id) => `<tr><td>${posTag(G.player(id).pos)} ${esc(G.player(id).name)}</td><td class="num"><b>${ratings[id].toFixed(1)}</b></td></tr>`).join('')}</tbody></table></div>`).join('')}</div>`;
  }
  function matchReportModal(r, h) {
    const m = S().fixtures[r].find((x) => x.h === h);
    openModal(`<div class="row between"><h2>Fecha ${r + 1}</h2><button class="btn sm" data-action="close">✕</button></div>${matchReportHtml(m)}`, true);
  }

  // ---------- Tabla y estadísticas ----------
  function viewTable() {
    const s = S(); const t = G.table();
    const players = Object.values(s.players).filter((p) => p.club !== 'libre');
    const scorers = [...players].sort((a, b) => b.stats.goals - a.stats.goals || a.stats.apps - b.stats.apps).slice(0, 15);
    const assists = [...players].sort((a, b) => b.stats.assists - a.stats.assists).slice(0, 10);
    const best = players.filter((p) => p.stats.apps >= Math.max(3, Math.floor(s.round / 3))).sort((a, b) => b.stats.ratingSum / b.stats.apps - a.stats.ratingSum / a.stats.apps).slice(0, 10);
    const tabs = `<div class="row" style="margin-bottom:12px">${[['tabla', 'Posiciones'], ['stats', 'Estadísticas']].map(([k, l]) => `<button class="btn sm ${ui.tableTab === k ? 'primary' : ''}" data-action="table-tab" data-tab="${k}">${l}</button>`).join('')}</div>`;
    if (ui.tableTab === 'stats') {
      const list = (arr, fn) => `<table><tbody>${arr.map((p, i) => `<tr><td>${i + 1}</td><td>${crest(p.club, 'sm')} ${esc(p.name)}</td><td class="num"><b>${fn(p)}</b></td></tr>`).join('')}</tbody></table>`;
      return `${tabs}<div class="grid three"><div class="card"><h3>Goleadores</h3>${list(scorers, (p) => p.stats.goals)}</div>
        <div class="card"><h3>Asistencias</h3>${list(assists, (p) => p.stats.assists)}</div>
        <div class="card"><h3>Mejor promedio</h3>${best.length ? list(best, (p) => (p.stats.ratingSum / p.stats.apps).toFixed(2)) : '<p class="muted">Faltan partidos.</p>'}</div></div>`;
    }
    return `${tabs}<div class="card"><h2>Liga Profesional ${s.season}</h2><div class="table-wrap"><table><thead><tr><th>#</th><th>Club</th><th class="num">PJ</th><th class="num">G</th><th class="num">E</th><th class="num">P</th><th class="num hide-sm">GF</th><th class="num hide-sm">GC</th><th class="num">DG</th><th class="num">Pts</th><th class="hide-sm">Racha</th></tr></thead><tbody>
      ${t.map((r, i) => `<tr class="clickable ${r.id === s.myClub ? 'me' : ''} ${i < 4 ? 'zone-top' : ''} ${i >= t.length - 2 ? 'zone-bottom' : ''}" data-action="view-club" data-id="${r.id}">
        <td>${i + 1}</td><td>${crest(r.id, 'sm')} ${esc(G.clubData(r.id).name)}</td><td class="num">${r.pj}</td><td class="num">${r.g}</td><td class="num">${r.e}</td><td class="num">${r.p}</td>
        <td class="num hide-sm">${r.gf}</td><td class="num hide-sm">${r.gc}</td><td class="num">${r.gf - r.gc}</td><td class="num"><b>${r.pts}</b></td>
        <td class="hide-sm form">${r.form.slice(-5).map((f) => `<span class="${f}">${f}</span>`).join('')}</td></tr>`).join('')}
      </tbody></table></div><p class="muted small">Verde: puestos de Copa Libertadores. Rojo: zona baja.</p></div>`;
  }

  // ---------- Mercado ----------
  function viewMarket() {
    const s = S(); const f = ui.marketFilter;
    const tabs = [['buscar', 'Buscar jugadores'], ['libres', 'Libres'], ['ofertas', `Ofertas recibidas (${s.offers.length})`], ['historial', 'Movimientos']];
    let body = '';
    if (ui.marketTab === 'buscar') {
      let list = Object.values(s.players).filter((p) => p.club !== s.myClub && p.club !== 'libre');
      if (f.q) list = list.filter((p) => p.name.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').includes(f.q.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')));
      if (f.pos) list = list.filter((p) => p.pos === f.pos || G.POS_GROUP[p.pos] === f.pos);
      if (f.club) list = list.filter((p) => p.club === f.club);
      if (f.max) list = list.filter((p) => G.askingPrice(p) <= +f.max * 1000);
      if (f.minOvr) list = list.filter((p) => p.ovr >= +f.minOvr);
      if (f.sale) list = list.filter((p) => p.forSale);
      list = sortPlayers(list, ui.squadSort === 'pos' ? 'ovr' : ui.squadSort).slice(0, 150);
      body = `<div class="row" style="margin-bottom:12px">
        <input id="f-q" placeholder="Buscar por nombre" value="${esc(f.q)}" style="width:180px">
        <select id="f-pos"><option value="">Todas las posiciones</option>${['ARQ', 'DEF', 'MED', 'DEL'].map((g) => `<option value="${g}" ${f.pos === g ? 'selected' : ''}>${g}</option>`).join('')}${G.POS_ORDER.map((k) => `<option value="${k}" ${f.pos === k ? 'selected' : ''}>${G.POS_NAMES[k]}</option>`).join('')}</select>
        <select id="f-club"><option value="">Todos los clubes</option>${window.CLUBS_DATA.filter((c) => c.id !== s.myClub).map((c) => `<option value="${c.id}" ${f.club === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
        <input id="f-max" type="number" placeholder="Precio máx. (M€)" value="${esc(f.max)}" style="width:150px">
        <input id="f-ovr" type="number" placeholder="Media mín." value="${esc(f.minOvr)}" style="width:110px">
        <button class="btn" data-action="market-filter">Filtrar</button><button class="btn sm" data-action="market-clear">Limpiar</button></div>
        <p class="muted small">Presupuesto disponible: <b>${G.money(s.clubs[s.myClub].budget)}</b>. Se muestran hasta 150 resultados.</p>
        ${playersTable(list, { market: true, club: true })}`;
    } else if (ui.marketTab === 'libres') {
      const list = sortPlayers(G.freeAgents(), 'ovr');
      body = list.length ? playersTable(list, { market: true }) : '<p class="muted">No hay jugadores libres por ahora. Aparecen cuando un club rescinde un contrato.</p>';
    } else if (ui.marketTab === 'ofertas') {
      body = s.offers.length ? s.offers.map(offerRow).join('') : '<p class="muted">No tenés ofertas. Poné jugadores en venta desde su ficha para recibir más.</p>';
    } else {
      const h = [...s.history].reverse().slice(0, 80);
      body = h.length ? `<table><thead><tr><th>Temp.</th><th>Jugador</th><th>De</th><th>A</th><th class="num">Monto</th></tr></thead><tbody>${h.map((x) => `<tr class="${x.from === s.myClub || x.to === s.myClub ? 'me' : ''}"><td>${x.season} F${x.round}</td><td>${esc(x.name)}</td><td>${crest(x.from, 'sm')}</td><td>${crest(x.to, 'sm')}</td><td class="num">${G.money(x.fee)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Todavía no hubo transferencias.</p>';
    }
    return `<div class="card"><div class="row" style="margin-bottom:12px">${tabs.map(([k, l]) => `<button class="btn sm ${ui.marketTab === k ? 'primary' : ''}" data-action="market-tab" data-tab="${k}">${l}</button>`).join('')}</div>${body}</div>`;
  }

  // ---------- Finanzas ----------
  function viewFinance() {
    const s = S(); const club = s.clubs[s.myClub]; const cd = G.clubData(s.myClub);
    const squad = G.squad(s.myClub); const wages = squad.reduce((a, p) => a + p.wage, 0);
    const hist = s.finance.filter((f) => f.season === s.season);
    const maxAbs = Math.max(1, ...hist.map((f) => Math.abs(f.tv + f.gate - f.wages)));
    const lastGate = [...hist].reverse().find((f) => f.gate > 0);
    return `<div class="grid two">
      <div class="card"><h3>Resumen</h3>
        <div class="stat" style="color:${club.budget < 0 ? 'var(--bad)' : 'var(--accent)'}">${G.money(club.budget)}</div><p class="muted small">Presupuesto disponible</p>
        <dl class="kv"><dt>Ingresos de la temporada</dt><dd>${G.money(club.season.income)}</dd><dt>Gastos de la temporada</dt><dd>${G.money(club.season.expense)}</dd>
        <dt>Masa salarial por fecha</dt><dd>${G.money(wages)}</dd><dt>TV y sponsors por fecha</dt><dd>${G.money(G.tvIncome(s.myClub))}</dd>
        ${lastGate ? `<dt>Última recaudación</dt><dd>${G.money(lastGate.gate)}</dd>` : ''}</dl>
        <p class="muted small">Al final de la temporada se cobran premios según la posición final.</p></div>
      <div class="card"><h3>Estadio</h3><p><b>${esc(cd.stadium)}</b><br><span class="muted">${esc(cd.city)} · capacidad aprox. ${cd.capacity.toLocaleString('es-AR')}</span></p>
        <label>Precio promedio de la entrada (€): <input id="ticket" type="number" min="1" max="60" value="${club.ticketPrice}" style="width:90px"></label>
        <button class="btn sm" data-action="set-ticket">Guardar</button>
        <p class="muted small">Entradas más caras recaudan más por persona, pero va menos gente.</p></div>
      <div class="card" style="grid-column:1/-1"><h3>Resultado por fecha (${s.season})</h3>
        ${hist.length ? `<div class="bars">${hist.map((f) => { const net = f.tv + f.gate - f.wages; return `<div class="${net < 0 ? 'neg' : ''}" style="height:${Math.abs(net) / maxAbs * 100}%" title="Fecha ${f.round}: ${G.money(net)}"></div>`; }).join('')}</div>` : '<p class="muted">Todavía no se jugaron fechas.</p>'}</div>
    </div>`;
  }

  // ---------- Clubes ----------
  function viewClubs() {
    const s = S(); const id = ui.viewClub || s.myClub; const cd = G.clubData(id); const club = s.clubs[id];
    const squad = sortPlayers(G.squad(id), 'pos');
    return `<div class="card"><div class="row between"><div class="row">${crest(id, 'lg')}<div><h2 style="margin:0">${esc(cd.name)}</h2><span class="muted">${esc(cd.city)}</span></div></div>
      <select id="club-select">${window.CLUBS_DATA.map((c) => `<option value="${c.id}" ${c.id === id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
      <dl class="kv" style="margin:14px 0"><dt>Estadio</dt><dd>${esc(cd.stadium)} (≈${cd.capacity.toLocaleString('es-AR')})</dd><dt>Posición</dt><dd>${G.position(id)}º</dd>
      <dt>Formación</dt><dd>${esc(club.formation)}</dd><dt>Valor del plantel</dt><dd>${G.money(squad.reduce((a, p) => a + p.value, 0))}</dd><dt>Reputación</dt><dd class="stars">${stars(cd.rep)}</dd></dl>
      ${playersTable(squad, { market: id !== s.myClub })}</div>`;
  }

  // ---------- Opciones ----------
  function viewOptions() {
    return `<div class="grid two"><div class="card"><h3>Partida</h3>
      <p>La partida se guarda sola en este navegador después de cada acción.</p>
      <p class="muted small">Para seguir en otro dispositivo, exportá la partida como archivo y después importala allá.</p>
      <div class="row"><button class="btn" data-action="export">Exportar partida (.json)</button><button class="btn" data-action="import">Importar partida</button></div>
      <hr style="border-color:var(--line);margin:18px 0">
      <button class="btn danger" data-action="new-game">Empezar una partida nueva</button></div>
      <div class="card"><h3>Acerca de</h3><p class="small">Planteles reales de la Liga Profesional Argentina 2026 (fuente: Transfermarkt, diciembre 2026). Las medias se calculan a partir del valor de mercado y la edad.</p>
      <p class="small muted">Para editar clubes, estadios o jugadores, modificá <code>js/data-clubs.js</code> y <code>js/data-players.js</code>.</p></div></div>`;
  }

  // ---------- Jugar fecha (partido en vivo) ----------
  function playRound() {
    const s = S();
    const injuredStarters = s.clubs[s.myClub].lineup.filter((id) => id && !G.available(G.player(id)));
    if (injuredStarters.length) toast('Algunos titulares no están disponibles: se reemplazan automáticamente.');
    const roundIdx = s.round;
    const res = G.playRound(); if (!res) return;
    liveMatch(res.my, roundIdx, res.round);
  }
  function liveMatch(m, roundIdx, round) {
    const s = S();
    openModal(`<div class="row between"><h2>Fecha ${roundIdx + 1}</h2><span class="minute" id="lm-min">0'</span></div>
      <div class="match-head"><div class="team">${crest(m.h, 'lg')}${esc(G.clubData(m.h).name)}</div>
      <div class="score" id="lm-score">0 - 0</div><div class="team">${crest(m.a, 'lg')}${esc(G.clubData(m.a).name)}</div></div>
      <p class="muted small" style="text-align:center">${esc(G.clubData(m.h).stadium)}</p>
      <div class="feed" id="lm-feed"></div>
      <div class="row" style="margin-top:14px;justify-content:flex-end"><button class="btn" id="lm-skip">Saltar ⏩</button></div>`, true);
    let min = 0, hg = 0, ag = 0; const feed = document.getElementById('lm-feed');
    const evs = [...(m.events || [])];
    const tick = () => {
      min++;
      while (evs.length && evs[0].min <= min) {
        const e = evs.shift();
        if (e.type === 'goal') { if (e.club === m.h) hg++; else ag++; }
        feed.insertAdjacentHTML('afterbegin', `<div class="ev ${e.club === m.h ? 'home' : 'away'}"><span class="minute">${e.min}'</span> ${eventText(e)}</div>`);
      }
      if (min === 45) feed.insertAdjacentHTML('afterbegin', `<div class="ev muted">Entretiempo: ${hg} - ${ag}</div>`);
      const elMin = document.getElementById('lm-min'); const elScore = document.getElementById('lm-score');
      if (!elMin) { clearInterval(timer); return; }
      elMin.textContent = min + "'"; elScore.textContent = `${hg} - ${ag}`;
      if (min >= 90) { clearInterval(timer); finish(); }
    };
    const timer = setInterval(tick, 70);
    const finish = () => {
      clearInterval(timer);
      const won = (m.h === s.myClub && m.hg > m.ag) || (m.a === s.myClub && m.ag > m.hg);
      const draw = m.hg === m.ag;
      openModal(`<div class="row between"><h2>Final · Fecha ${roundIdx + 1}</h2><span class="minute" style="color:${won ? 'var(--accent)' : draw ? 'var(--muted)' : 'var(--bad)'}">${won ? 'VICTORIA' : draw ? 'EMPATE' : 'DERROTA'}</span></div>
        ${matchReportHtml(m)}
        <h3 style="margin-top:18px">Resto de la fecha</h3>
        <table><tbody>${round.filter((x) => x !== m).map((x) => `<tr><td>${crest(x.h, 'sm')} ${esc(G.clubData(x.h).name)}</td><td class="num"><b>${x.hg} - ${x.ag}</b></td><td>${crest(x.a, 'sm')} ${esc(G.clubData(x.a).name)}</td></tr>`).join('')}</tbody></table>
        <div class="row" style="margin-top:14px;justify-content:flex-end"><button class="btn primary" data-action="close">Continuar</button></div>`, true);
      render();
    };
    document.getElementById('lm-skip').addEventListener('click', finish);
  }

  // ---------- Fin de temporada ----------
  function seasonEnd() {
    const sum = G.seasonSummary(); const s = S();
    const ok = sum.myPos <= sum.objective;
    openModal(`<h2>Fin de la temporada ${s.season}</h2>
      <div class="row" style="margin:12px 0">${crest(sum.champ, 'lg')}<div><div class="muted small">Campeón</div><div class="stat" style="font-size:22px">${esc(G.clubData(sum.champ).name)}</div></div></div>
      <p>Terminaste <b>${sum.myPos}º</b>. Objetivo: ${G.objectiveText(s.myClub)} ${ok ? '✅ ¡Cumplido!' : '❌ No cumplido'}</p>
      <h3>Goleadores</h3><table><tbody>${sum.scorers.map((p) => `<tr><td>${crest(p.club, 'sm')} ${esc(p.name)}</td><td class="num"><b>${p.stats.goals}</b></td></tr>`).join('')}</tbody></table>
      <p class="muted small">Al continuar: se cobran los premios, los jugadores cumplen un año (los jóvenes mejoran y los veteranos declinan), algunos se retiran y suben juveniles.</p>
      <div class="row" style="justify-content:flex-end"><button class="btn primary" data-action="new-season">Empezar temporada ${s.season + 1}</button></div>`);
  }

  // ---------- Exportar / importar ----------
  function exportSave() {
    const blob = new Blob([G.exportSave()], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `manager-lpf-${S().season}-fecha${S().round}.json`; a.click(); URL.revokeObjectURL(a.href);
  }
  function importSave() {
    const input = document.createElement('input'); input.type = 'file'; input.accept = '.json,application/json';
    input.onchange = async () => {
      try { G.importSave(await input.files[0].text()); ui.view = 'panel'; render(); toast('Partida importada.'); } catch (e) { toast('No se pudo importar: ' + e.message); }
    };
    input.click();
  }

  // ---------- Eventos ----------
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]'); if (!el) return;
    const a = el.dataset.action; const id = el.dataset.id; const s = S();
    switch (a) {
      case 'pick-club': G.newGame(id); ui.view = 'panel'; render(); break;
      case 'continue': G.load(); render(); break;
      case 'import-start': importSave(); break;
      case 'nav': ui.view = el.dataset.view; ui.tacticSel = null; render(); window.scrollTo(0, 0); break;
      case 'play': playRound(); break;
      case 'season-end': seasonEnd(); break;
      case 'new-season': G.startNewSeason(); closeModal(); ui.view = 'panel'; render(); break;
      case 'close': closeModal(); break;
      case 'sort': ui.squadSort = el.dataset.key; render(); break;
      case 'player': playerModal(id); break;
      case 'market-player': playerModal(id, true); break;
      case 'toggle-sale': { const on = G.toggleForSale(id); closeModal(); toast(on ? 'Jugador en la lista de venta.' : 'Jugador fuera de la lista de venta.'); render(); break; }
      case 'release': {
        const p = G.player(id);
        if (!confirmInline(el, `¿Rescindir a ${p.name}?`)) break;
        const r = G.releasePlayer(id); toast(r.msg); if (r.ok) { closeModal(); render(); } break;
      }
      case 'sign-free': { const r = G.signFree(id); toast(r.msg); if (r.ok) { closeModal(); render(); } break; }
      case 'make-offer': {
        const fee = Math.round(+document.getElementById('offer-fee').value);
        if (!(fee > 0)) { toast('Ingresá un monto válido.'); break; }
        const r = G.makeOffer(id, fee); toast(r.msg); if (r.ok) { closeModal(); render(); } break;
      }
      case 'offer-accept': { const r = G.answerOffer(id, true); toast(r.msg); render(); break; }
      case 'offer-reject': { const r = G.answerOffer(id, false); toast(r.msg); render(); break; }
      case 'auto-xi': G.autoLineup(s.myClub); G.save(); ui.tacticSel = null; render(); break;
      case 'slot': { const i = +el.dataset.i; ui.tacticSel = ui.tacticSel === i ? null : i; render(); break; }
      case 'pick-for-slot': pickForSlot(id); break;
      case 'round-results': roundModal(+el.dataset.r); break;
      case 'match-report': matchReportModal(+el.dataset.r, el.dataset.h); break;
      case 'table-tab': ui.tableTab = el.dataset.tab; render(); break;
      case 'view-club': ui.viewClub = id; ui.view = 'clubes'; render(); window.scrollTo(0, 0); break;
      case 'market-tab': ui.marketTab = el.dataset.tab; render(); break;
      case 'market-filter': readMarketFilter(); render(); break;
      case 'market-clear': ui.marketFilter = { q: '', pos: '', max: '', minOvr: '', club: '' }; render(); break;
      case 'set-ticket': { const v = Math.round(+document.getElementById('ticket').value); if (v >= 1 && v <= 60) { s.clubs[s.myClub].ticketPrice = v; G.save(); toast('Precio actualizado.'); } else toast('Elegí un precio entre 1 y 60.'); break; }
      case 'export': exportSave(); break;
      case 'import': importSave(); break;
      case 'new-game': if (confirmInline(el, '¿Seguro? Se borra la partida actual')) { G.deleteSave(); render(); } break;
    }
  });
  document.addEventListener('change', (e) => { if (e.target.id === 'club-select') { ui.viewClub = e.target.value; render(); } });
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.closest && e.target.id && e.target.id.startsWith('f-')) { readMarketFilter(); render(); } });
  function readMarketFilter() {
    ui.marketFilter = { q: document.getElementById('f-q').value.trim(), pos: document.getElementById('f-pos').value, club: document.getElementById('f-club').value, max: document.getElementById('f-max').value, minOvr: document.getElementById('f-ovr').value };
  }
  // Confirmación en dos toques (evita los diálogos nativos del navegador).
  function confirmInline(el, text) {
    if (el.dataset.armed === '1') return true;
    el.dataset.armed = '1'; const old = el.textContent; el.textContent = text + ' (tocá de nuevo)';
    setTimeout(() => { if (el.isConnected) { el.dataset.armed = ''; el.textContent = old; } }, 4000);
    return false;
  }

  // ---------- Inicio ----------
  if (G.load()) render(); else renderStart();
})();
