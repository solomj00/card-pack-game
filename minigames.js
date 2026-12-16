// =====================================================================
//  minigames.js — More mini games, played with your own cards:
//   · Higher or Lower  · Memory Match  · Card Battle  · Scratch Cards
//  Prizes and prices are near the top of each game.
// =====================================================================
{
  const G = window.CardGame;
  const $ = (id) => document.getElementById(id);
  const esc = G.esc, fmt = G.fmt;
  const S = () => G.save;
  const MG = () => { const s = S(); s.mg = s.mg || {}; if (s.mg.day !== G.dayKey()) { s.mg.day = G.dayKey(); s.mg.memWins = 0; s.mg.battleWins = 0; } return s.mg; };
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pickRandom = (a) => a[Math.floor(Math.random() * a.length)];
  const num = (v, d = 0) => (isFinite(+v) ? +v : d);
  const need = (n, pane) => {
    if (G.cards.length >= n) return false;
    $(pane).innerHTML = `<p class="muted">You need at least ${n} cards to play this. <a href="#make">Make some cards</a> first.</p>`;
    return true;
  };
  const win = (coins, msg) => { if (coins) G.earn(coins); G.store(); G.emit("game", { coins }); G.toast(msg, 4000); };

  // ---------- Game tabs ----------
  let current = "wall";
  function show(game) {
    current = game;
    document.querySelectorAll("#gameTabs .gtab").forEach((b) => b.setAttribute("aria-pressed", b.dataset.game === game));
    document.querySelectorAll("#gamesView .game-pane").forEach((p) => { p.hidden = p.dataset.pane !== game; });
    ({ wall: () => window.CardGames && window.CardGames.paint(), hilo: hiloStart, memory: memStart, battle: battleStart, scratch: scratchStart, run: () => window.CardRunner && window.CardRunner.start() })[game]();
  }
  $("gameTabs").onclick = (e) => { const b = e.target.closest("[data-game]"); if (b) show(b.dataset.game); };

  // =================== Higher or Lower ===================
  const HILO = { entry: 50, edge: 0.95, maxMult: 20 };   // a guess pays more the less likely it is
  let hl = null;
  function hiloStart() {
    if (need(3, "hiloPane")) return;
    if (hl && hl.live) { hiloPaint(); return; }
    hl = { live: false, cur: null, pot: 0, streak: 0, msg: "" };
    hiloPaint();
  }
  // Every card gets its own Power from 1 to 100. Rarer cards are always in a higher band,
  // and the exact number inside the band comes from the card itself, so it never changes.
  const BANDS = [[1, 30], [25, 50], [45, 70], [65, 85], [80, 95], [96, 100]];
  const hash = (s) => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const power = (c) => { const [lo, hi] = BANDS[Math.min(BANDS.length - 1, Math.max(0, G.rank(c.rarity)))]; return lo + (hash(c.id + "|" + c.name) % (hi - lo + 1)); };
  function hiloPaint(reveal) {
    const mg = MG(), c = hl.cur;
    $("hiloPane").innerHTML = `<div class="panel-head"><div><h2>Higher or Lower</h2><p>Every card has a <b>Power</b> from 1 to 100, and rarer cards have more. Will the next card's Power be <b>higher or lower</b>? Safe guesses grow your pot a little and risky guesses grow it a lot. Cash out any time, but a wrong guess loses the pot.</p></div>
        <div class="ww-stats"><span>Best streak <b>${mg.hiloBest || 0}</b></span><span>Biggest cash-out <b>${fmt(mg.hiloTop || 0)}</b></span></div></div>
      ${!hl.live ? `<div class="mg-center">${hl.msg ? `<p class="mg-msg">${hl.msg}</p>` : ""}
          <button type="button" class="btn" id="hlGo">Play · ${G.coinTag(HILO.entry)}</button></div>`
      : `<div class="hl-table">
          <div class="hl-card"><small>This card</small><div class="mini${G.rarityOf(c).shine ? " shine" : ""}">${G.cardHTML(c)}</div><b class="hl-hp">⚡ ${power(c)} Power</b></div>
          <div class="hl-mid"><p class="hl-pot">Pot <b>${G.coinTag(Math.floor(hl.pot))}</b></p><p class="muted">Streak: ${hl.streak}</p>
            <button type="button" class="btn hl-pick" id="hlHi" ${hiloOdds(c, 1) ? "" : "disabled"}><span>▲ Higher</span><small>${hiloOdds(c, 1)}% chance · pays ×${hiloMult(c, 1).toFixed(2)}</small></button>
            <button type="button" class="btn hl-pick" id="hlLo" ${hiloOdds(c, -1) ? "" : "disabled"}><span>▼ Lower</span><small>${hiloOdds(c, -1)}% chance · pays ×${hiloMult(c, -1).toFixed(2)}</small></button>
            <button type="button" class="btn alt" id="hlCash" ${hl.streak ? "" : "disabled"}>Cash out ${G.coinTag(Math.floor(hl.pot))}</button>
            ${hl.msg ? `<p class="mg-msg">${hl.msg}</p>` : ""}</div>
          <div class="hl-card"><small>Next card</small><div class="mini hl-back${reveal ? " flip-in" : ""}">${reveal ? G.cardHTML(reveal) : '<div class="card-back-face">?</div>'}</div><b class="hl-hp">${reveal ? "⚡ " + power(reveal) + " Power" : "⚡ ? Power"}</b></div>
        </div>`}`;
    if ($("hlGo")) $("hlGo").onclick = () => {
      if (!G.spend(HILO.entry)) { G.toast("Not enough coins to play."); return; }
      hl = { live: true, cur: pickRandom(G.cards), pot: HILO.entry, streak: 0, msg: "" };
      hiloPaint();
    };
    if ($("hlHi")) { $("hlHi").onclick = () => hiloGuess(1); $("hlLo").onclick = () => hiloGuess(-1); }
    if ($("hlCash")) $("hlCash").onclick = () => {
      const v = Math.floor(hl.pot), mg2 = MG();
      mg2.hiloTop = Math.max(mg2.hiloTop || 0, v); hl.live = false;
      hl.msg = `You cashed out <b>${fmt(v)}</b> coins after ${hl.streak} right guess${hl.streak === 1 ? "" : "es"}!`;
      win(v, `Cashed out ${fmt(v)} coins!`); if (hl.streak >= 4) G.celebrate({ hype: 2, glow: "#ffcf33" });
      hiloPaint();
    };
  }
  // Chance the next card is higher / lower (so you can play smart)
  function hiloOdds(c, dir) {
    const others = G.cards.filter((x) => x.id !== c.id), diff = others.filter((x) => power(x) !== power(c)), pool = diff.length ? diff : others;
    if (!pool.length) return 0;
    return Math.round(pool.filter((x) => Math.sign(power(x) - power(c)) === dir).length / pool.length * 100);
  }
  const hiloMult = (c, dir) => { const p = hiloOdds(c, dir) / 100; return p ? Math.min(HILO.maxMult, Math.max(1.05, HILO.edge / p)) : 0; };
  function hiloGuess(dir) {
    const mult = hiloMult(hl.cur, dir);
    // Never draw a card with the same Power if there's any other choice
    const others = G.cards.filter((c) => c.id !== hl.cur.id), diff = others.filter((c) => power(c) !== power(hl.cur));
    const next = pickRandom(diff.length ? diff : others.length ? others : G.cards);
    const d = Math.sign(power(next) - power(hl.cur));
    document.querySelectorAll("#hlHi, #hlLo, #hlCash").forEach((b) => (b.disabled = true));
    hiloPaint(next);
    setTimeout(() => {
      const mg = MG();
      if (d === 0) { hl.msg = "A tie! You're safe."; }
      else if (d === dir) { hl.streak++; hl.pot *= mult; hl.msg = mult >= 3 ? `Risky guess paid off! ×${mult.toFixed(2)} 🎉` : "Right! 🎉"; mg.hiloBest = Math.max(mg.hiloBest || 0, hl.streak); G.sfx.flip(); }
      else { hl.live = false; hl.msg = `Wrong. ${esc(next.name)} has ${power(next)} Power. You lost the pot of ${fmt(Math.floor(hl.pot))}.`; G.store(); hiloPaint(); return; }
      hl.cur = next; G.store(); hiloPaint();
    }, G.calm ? 200 : 900);
  }

  // =================== Memory Match ===================
  const MEM = { easy: { pairs: 6, cols: 4, coins: [30, 60, 100] }, hard: { pairs: 10, cols: 5, coins: [60, 120, 220] }, daily: 10 };
  const SYMBOLS = ["★", "◆", "●", "▲", "♥", "✦", "☾", "⚡", "✿", "♣"];
  let mem = null, memTimer = null;
  function memStart(level) {
    clearInterval(memTimer);
    if (!level && mem && !mem.done) { memPaint(); return; }
    const lv = MEM[level || (mem && mem.level) || "easy"], key = level || (mem && mem.level) || "easy";
    const own = shuffle(G.cards.filter((c) => S().owned[c.id])), rest = shuffle(G.cards.filter((c) => !S().owned[c.id]));
    const faces = own.concat(rest).slice(0, lv.pairs).map((c) => ({ c }));
    for (let i = 0; faces.length < lv.pairs; i++) faces.push({ sym: SYMBOLS[i % SYMBOLS.length], color: ["#ff2e7e", "#3a7bff", "#22b07d", "#ff8a3d", "#8b5cf6"][i % 5] });
    mem = { level: key, tiles: shuffle(faces.concat(faces).map((f, i) => ({ ...f, k: faces.indexOf(f), i, open: false, got: false }))), first: null, lock: false, moves: 0, found: 0, t0: 0, done: false };
    memPaint();
  }
  function memPaint() {
    const lv = MEM[mem.level], mg = MG(), left = Math.max(0, MEM.daily - (mg.memWins || 0));
    const secs = mem.t0 ? Math.floor(((mem.tEnd || Date.now()) - mem.t0) / 1000) : 0;
    $("memPane").innerHTML = `<div class="panel-head"><div><h2>Memory Match</h2><p>Flip two cards at a time and find all the pairs. Fewer moves means more stars and more coins. Coin prizes for ${MEM.daily} games a day (${left} left today).</p></div>
        <div class="filters"><button type="button" class="chip" data-lv="easy" aria-pressed="${mem.level === "easy"}">Easy · ${MEM.easy.pairs} pairs</button><button type="button" class="chip" data-lv="hard" aria-pressed="${mem.level === "hard"}">Hard · ${MEM.hard.pairs} pairs</button></div></div>
      <div class="mem-bar"><span>Moves <b>${mem.moves}</b></span><span>Pairs <b>${mem.found}/${lv.pairs}</b></span><span>Time <b id="memTime">${secs}s</b></span>
        <span>Best ${mg["mem_" + mem.level] ? `<b>${mg["mem_" + mem.level]} moves</b>` : "—"}</span><button type="button" class="btn small alt" id="memNew">New game</button></div>
      <div class="mem-grid" style="--cols:${lv.cols}">${mem.tiles.map((t, i) => `<button type="button" class="mem-tile${t.open || t.got ? " open" : ""}${t.got ? " got" : ""}" data-t="${i}" aria-label="${t.open || t.got ? (t.c ? esc(t.c.name) : t.sym) : "Hidden card"}">
        <span class="mem-in"><span class="mem-back"></span><span class="mem-face">${t.c ? (t.c.image ? `<img src="${esc(t.c.image)}" alt="">` : `<b>${esc(t.c.name)}</b>`) : `<b class="sym" style="color:${t.color}">${t.sym}</b>`}</span></span></button>`).join("")}</div>
      ${mem.done ? `<div class="mg-center"><p class="mg-msg">${mem.result}</p></div>` : ""}`;
    $("memPane").querySelectorAll("[data-lv]").forEach((b) => (b.onclick = () => memStart(b.dataset.lv)));
    $("memNew").onclick = () => memStart(mem.level);
    $("memPane").querySelector(".mem-grid").onclick = (e) => { const b = e.target.closest("[data-t]"); if (b) memFlip(+b.dataset.t); };
  }
  function memFlip(i) {
    const t = mem.tiles[i];
    if (mem.lock || mem.done || t.open || t.got) return;
    if (!mem.t0) { mem.t0 = Date.now(); memTimer = setInterval(() => { const el = $("memTime"); if (el && !mem.done) el.textContent = Math.floor((Date.now() - mem.t0) / 1000) + "s"; }, 1000); }
    t.open = true; G.tone(700, 0, .05, "sine", .05);
    if (mem.first === null) { mem.first = i; memPaint(); return; }
    const a = mem.tiles[mem.first]; mem.moves++;
    if (a.k === t.k) {
      a.got = t.got = true; a.open = t.open = false; mem.first = null; mem.found++; G.tone(990, 0, .12, "triangle", .07);
      if (mem.found === MEM[mem.level].pairs) memWin();
      memPaint(); return;
    }
    mem.lock = true; memPaint();
    setTimeout(() => { a.open = t.open = false; mem.first = null; mem.lock = false; memPaint(); }, 800);
  }
  function memWin() {
    clearInterval(memTimer); mem.done = true; mem.tEnd = Date.now();
    const lv = MEM[mem.level], p = lv.pairs, stars = mem.moves <= p * 1.5 ? 3 : mem.moves <= p * 2.2 ? 2 : 1;
    const mg = MG(), k = "mem_" + mem.level, paid = (mg.memWins || 0) < MEM.daily, coins = paid ? lv.coins[stars - 1] : 0;
    mg[k] = Math.min(mg[k] || 999, mem.moves); if (paid) mg.memWins = (mg.memWins || 0) + 1;
    mem.result = `${"★".repeat(stars)}${"☆".repeat(3 - stars)} You found every pair in ${mem.moves} moves! ${coins ? `+${fmt(coins)} coins` : "No coin prize left today, but nice memory!"}`;
    win(coins, `Memory Match cleared! ${coins ? "+" + fmt(coins) + " coins" : ""}`);
    if (stars === 3) G.celebrate({ hype: 2, glow: "#5fe0a5" });
  }

  // =================== Card Battle ===================
  const BATTLE = { team: 3, prize: [120, 200, 320, 500, 800, 1500], daily: 10 };
  let bt = null;
  const statsOf = (c) => {
    const r = G.rank(c.rarity), hp = Math.max(30, num(c.hp, 60)), dmg = Math.max(10, num(c.damage, 20));
    return { c, max: Math.round(hp * (1 + .2 * r)), hp: Math.round(hp * (1 + .2 * r)), atk: Math.round(dmg * (1 + .25 * r)), guard: false };
  };
  function battleStart() {
    if (need(3, "battlePane")) return;
    if (bt && bt.phase === "fight") { battlePaint(); return; }
    bt = { phase: "pick", pick: [] };
    battlePaint();
  }
  function battlePaint() {
    const mg = MG(), left = Math.max(0, BATTLE.daily - (mg.battleWins || 0));
    const head = `<div class="panel-head"><div><h2>Card Battle</h2><p>Pick ${BATTLE.team} of your cards and battle a rival team. Rarer cards are tougher and hit harder. Win coins for ${BATTLE.daily} wins a day (${left} left today).</p></div>
      <div class="ww-stats"><span>Wins <b>${mg.bWins || 0}</b></span><span>Losses <b>${mg.bLoss || 0}</b></span></div></div>`;
    if (bt.phase === "pick") {
      const mine = G.cards.filter((c) => S().owned[c.id]).sort((a, b) => G.rank(b.rarity) - G.rank(a.rarity));
      $("battlePane").innerHTML = head + (mine.length < BATTLE.team ? `<p class="muted">You need at least ${BATTLE.team} different cards. Open some packs first!</p>`
        : `<p class="mg-msg">Choose your team: <b>${bt.pick.length}/${BATTLE.team}</b></p>
        <div class="bt-pick">${mine.map((c) => { const s = statsOf(c), on = bt.pick.includes(c.id);
          return `<button type="button" class="bt-opt${on ? " on" : ""}" data-pick="${esc(c.id)}"><div class="mini">${G.cardHTML(c)}</div><small>❤ ${s.max} · ⚔ ${s.atk}</small></button>`; }).join("")}</div>
        <div class="actions"><button type="button" class="btn" id="btGo" ${bt.pick.length === BATTLE.team ? "" : "disabled"}>Battle!</button></div>`);
      $("battlePane").querySelectorAll("[data-pick]").forEach((b) => (b.onclick = () => {
        const real = G.byId(b.dataset.pick).id;
        bt.pick = bt.pick.includes(real) ? bt.pick.filter((x) => x !== real) : bt.pick.length < BATTLE.team ? bt.pick.concat(real) : bt.pick;
        battlePaint();
      }));
      if ($("btGo")) $("btGo").onclick = () => {
        const me = bt.pick.map((id) => statsOf(G.byId(id)));
        const avg = Math.round(me.reduce((t, s) => t + G.rank(s.c.rarity), 0) / me.length);
        const pool = G.cards.filter((c) => Math.abs(G.rank(c.rarity) - avg) <= 1);
        const foe = shuffle((pool.length >= 3 ? pool : G.cards).slice()).slice(0, BATTLE.team).map(statsOf);
        while (foe.length < BATTLE.team) foe.push(statsOf(pickRandom(G.cards)));
        bt = { phase: "fight", me, foe, mi: 0, fi: 0, log: ["The battle begins!"], tier: avg, busy: false };
        battlePaint();
      };
      return;
    }
    const side = (list, idx, who) => `<div class="bt-side ${who}">
        <div class="bt-bench">${list.map((s, i) => `<span class="bt-dot${s.hp <= 0 ? " ko" : i === idx ? " on" : ""}" title="${esc(s.c.name)}"></span>`).join("")}</div>
        ${list[idx] ? `<div class="mini bt-active" id="bt-${who}">${G.cardHTML(list[idx].c)}</div>
        <div class="bt-hp"><i style="width:${Math.max(0, list[idx].hp / list[idx].max) * 100}%"></i></div>
        <small>❤ ${Math.max(0, list[idx].hp)} / ${list[idx].max} · ⚔ ${list[idx].atk}${list[idx].guard ? " · 🛡" : ""}</small>` : ""}</div>`;
    $("battlePane").innerHTML = head + `<div class="bt-arena">${side(bt.me, bt.mi, "me")}<div class="bt-vs">VS</div>${side(bt.foe, bt.fi, "foe")}</div>
      ${bt.phase === "fight" ? `<div class="actions bt-moves"><button type="button" class="btn" data-mv="atk">⚔ Attack</button><button type="button" class="btn" data-mv="pow">💥 Power hit <small>(2×, may miss)</small></button><button type="button" class="btn alt" data-mv="grd">🛡 Guard <small>(+heal)</small></button></div>`
        : `<div class="mg-center"><p class="mg-msg">${bt.result}</p><button type="button" class="btn" id="btAgain">New battle</button></div>`}
      <ol class="bt-log">${bt.log.slice(-6).reverse().map((l) => `<li>${l}</li>`).join("")}</ol>`;
    $("battlePane").querySelectorAll("[data-mv]").forEach((b) => (b.onclick = () => battleTurn(b.dataset.mv)));
    if ($("btAgain")) $("btAgain").onclick = () => { bt = { phase: "pick", pick: bt.keep || [] }; battlePaint(); };
  }
  function hit(att, def, mv) {
    if (mv === "grd") { att.guard = true; const heal = Math.round(att.max * .12); att.hp = Math.min(att.max, att.hp + heal); return { text: `${esc(att.c.name)} guards and heals ${heal}.` }; }
    if (mv === "pow" && Math.random() < .4) return { text: `${esc(att.c.name)}'s power hit missed!` };
    let d = Math.round(att.atk * (mv === "pow" ? 2 : 1) * (.85 + Math.random() * .3));
    const crit = Math.random() < .1; if (crit) d = Math.round(d * 1.5);
    if (def.guard) { d = Math.round(d / 2); def.guard = false; }
    def.hp -= d;
    return { text: `${esc(att.c.name)} ${mv === "pow" ? "power-hits" : "hits"} for <b>${d}</b>${crit ? " (critical!)" : ""}.`, d };
  }
  async function battleTurn(mv) {
    if (bt.busy || bt.phase !== "fight") return;
    bt.busy = true;
    const wait = (ms) => new Promise((r) => setTimeout(r, G.calm ? 0 : ms));
    const shake = (who) => { const el = $("bt-" + who); if (el) { el.classList.remove("hurt"); void el.offsetWidth; el.classList.add("hurt"); } };
    let a = bt.me[bt.mi], f = bt.foe[bt.fi];
    let r = hit(a, f, mv); bt.log.push(r.text); battlePaint(); if (r.d) { shake("foe"); G.tone(220, 0, .1, "square", .05); }
    await wait(500);
    if (f.hp <= 0) {
      bt.log.push(`${esc(f.c.name)} is knocked out!`); bt.fi++;
      if (bt.fi >= bt.foe.length) return battleEnd(true);
      battlePaint(); await wait(400); f = bt.foe[bt.fi];
    }
    const foeMv = f.hp < f.max * .3 && Math.random() < .35 ? "grd" : Math.random() < .3 ? "pow" : "atk";
    r = hit(f, a, foeMv); bt.log.push("Rival: " + r.text); battlePaint(); if (r.d) { shake("me"); G.tone(160, 0, .12, "square", .05); }
    await wait(400);
    if (a.hp <= 0) {
      bt.log.push(`Your ${esc(a.c.name)} is knocked out!`); bt.mi++;
      if (bt.mi >= bt.me.length) return battleEnd(false);
    }
    bt.busy = false; battlePaint();
  }
  function battleEnd(won) {
    const mg = MG(), keep = bt.me.map((s) => s.c.id);
    bt.phase = "over"; bt.busy = false; bt.keep = keep;
    if (won) {
      mg.bWins = (mg.bWins || 0) + 1;
      const paid = (mg.battleWins || 0) < BATTLE.daily, coins = paid ? BATTLE.prize[Math.min(BATTLE.prize.length - 1, bt.tier)] : 0;
      if (paid) mg.battleWins = (mg.battleWins || 0) + 1;
      bt.result = `🏆 You won! ${coins ? `+${fmt(coins)} coins` : "No coin prize left today, but a great win!"}`;
      win(coins, `You won the battle! ${coins ? "+" + fmt(coins) + " coins" : ""}`); G.celebrate({ hype: 2, glow: "#ffcf33" });
    } else {
      mg.bLoss = (mg.bLoss || 0) + 1; bt.result = "Your team was knocked out. Try a different team!"; G.store();
    }
    battlePaint();
  }

  // =================== Scratch Cards ===================
  const SCRATCH = { price: 200, prizes: [[0, 55], [100, 20], [200, 15], [500, 7], [2000, 2.5], [10000, .5]] };
  const SC_ICONS = { 100: "🪙", 200: "💰", 500: "💎", 2000: "👑", 10000: "🌟", 25: "🍀", 50: "🔔" };
  let sc = null;
  function scratchStart() {
    if (sc && !sc.done) { scratchPaint(); return; }
    sc = sc || { done: true, msg: "" };
    scratchPaint();
  }
  function newTicket() {
    if (!G.spend(SCRATCH.price)) { G.toast("Not enough coins for a scratch card."); return; }
    const total = SCRATCH.prizes.reduce((t, p) => t + p[1], 0); let r = Math.random() * total, prize = 0;
    for (const [v, w] of SCRATCH.prizes) { r -= w; if (r <= 0) { prize = v; break; } }
    const kinds = [100, 200, 500, 2000, 10000, 25, 50];
    let spots;
    do {
      spots = prize ? [prize, prize, prize] : [];
      while (spots.length < 6) spots.push(pickRandom(kinds));
      shuffle(spots);
      const counts = {}; spots.forEach((v) => (counts[v] = (counts[v] || 0) + 1));
      const triples = Object.entries(counts).filter(([, n]) => n >= 3).map(([v]) => +v);
      if (prize ? triples.length === 1 && triples[0] === prize : !triples.length) break;
    } while (true);
    sc = { spots, prize, open: spots.map(() => false), done: false, msg: "" };
    scratchPaint();
  }
  function scratchPaint() {
    const s = MG();
    $("scratchPane").innerHTML = `<div class="panel-head"><div><h2>Scratch Cards</h2><p>Scratch all 6 spots with your finger or mouse. <b>Match 3 of the same prize</b> to win it! Top prize ${fmt(10000)} coins.</p></div>
        <div class="ww-stats"><span>Tickets <b>${s.scN || 0}</b></span><span>Won <b>${fmt(s.scWon || 0)}</b></span></div></div>
      ${sc && sc.spots ? `<div class="ticket${sc.done ? " done" : ""}">
          <div class="ticket-top"><b>LUCKY SCRATCH</b><span>Match 3 to win</span></div>
          <div class="spots">${sc.spots.map((v, i) => `<div class="spot${sc.open[i] ? " open" : ""}${sc.done && sc.prize && v === sc.prize ? " win" : ""}" data-s="${i}">
            <div class="spot-prize"><span>${SC_ICONS[v] || "🪙"}</span><b>${fmt(v)}</b></div>${sc.open[i] ? "" : `<canvas width="140" height="110" data-c="${i}" aria-label="Scratch spot ${i + 1}"></canvas>`}</div>`).join("")}</div>
        </div>` : ""}
      <div class="mg-center">${sc && sc.msg ? `<p class="mg-msg">${sc.msg}</p>` : ""}
        <div class="actions">${sc && sc.spots && !sc.done ? '<button type="button" class="btn alt" id="scAll">Reveal all</button>' : `<button type="button" class="btn" id="scBuy">Buy a ticket · ${G.coinTag(SCRATCH.price)}</button>`}</div></div>`;
    if ($("scBuy")) $("scBuy").onclick = newTicket;
    if ($("scAll")) $("scAll").onclick = () => { sc.open = sc.open.map(() => true); scratchCheck(); };
    $("scratchPane").querySelectorAll("canvas[data-c]").forEach(setupScratch);
  }
  function setupScratch(cv) {
    const i = +cv.dataset.c, cx = cv.getContext("2d");
    const g = cx.createLinearGradient(0, 0, cv.width, cv.height); g.addColorStop(0, "#b9c2d3"); g.addColorStop(.5, "#e6ebf3"); g.addColorStop(1, "#9aa5b9");
    cx.fillStyle = g; cx.fillRect(0, 0, cv.width, cv.height);
    cx.fillStyle = "rgba(60,70,90,.5)"; cx.font = "800 14px system-ui"; cx.textAlign = "center"; cx.fillText("SCRATCH", cv.width / 2, cv.height / 2 + 5);
    cx.globalCompositeOperation = "destination-out";
    let down = false, n = 0, last = null;
    const at = (e) => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) * cv.width / b.width, (e.clientY - b.top) * cv.height / b.height]; };
    const scratch = (e) => {
      const [x, y] = at(e); cx.lineWidth = 26; cx.lineCap = "round";
      cx.beginPath(); if (last) cx.moveTo(last[0], last[1]); else cx.moveTo(x, y); cx.lineTo(x + .1, y + .1); cx.stroke(); last = [x, y];
      if (++n % 6 === 0) {
        const d = cx.getImageData(0, 0, cv.width, cv.height).data; let clear = 0;
        for (let k = 3; k < d.length; k += 64) if (d[k] === 0) clear++;
        if (clear / (d.length / 64) > .5) { sc.open[i] = true; cv.remove(); scratchCheck(); }
      }
      if (n % 3 === 0) G.tone(2400 + Math.random() * 800, 0, .015, "square", .008);
    };
    cv.addEventListener("pointerdown", (e) => { down = true; last = null; cv.setPointerCapture(e.pointerId); scratch(e); });
    cv.addEventListener("pointermove", (e) => { if (down) scratch(e); });
    cv.addEventListener("pointerup", () => { down = false; last = null; });
    cv.addEventListener("pointercancel", () => { down = false; });
    cv.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { sc.open[i] = true; scratchCheck(); } });
    cv.tabIndex = 0;
  }
  function scratchCheck() {
    if (sc.done) return;
    if (sc.open.every(Boolean)) {
      sc.done = true; const mg = MG(); mg.scN = (mg.scN || 0) + 1;
      if (sc.prize) {
        mg.scWon = (mg.scWon || 0) + sc.prize;
        sc.msg = `🎉 Three ${SC_ICONS[sc.prize]} ${fmt(sc.prize)}! You win <b>${fmt(sc.prize)}</b> coins!`;
        win(sc.prize, `Scratch card win: +${fmt(sc.prize)} coins!`);
        G.celebrate({ hype: sc.prize >= 2000 ? 3 : 2, glow: "#ffcf33" });
      } else { sc.msg = "No match this time. Better luck next ticket!"; G.store(); }
    }
    scratchPaint();
  }

  window.CardMinigames = { show };
}
