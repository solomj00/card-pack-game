// =====================================================================
//  show.js — The Card Show.
//  A convention hall full of booths. A new show (with new stock) opens
//  every few hours. Booths:
//    · Rare Finds      buy cards, sometimes at a deal
//    · Shiny Corner    buy shiny cards
//    · Graded Slabs    buy graded cards
//    · We Buy Cards    sell cards on the buyer's wanted list for extra
//    · Mystery Repacks blind bags of 3 cards
//    · Showcase Contest  judges score your showcase for prizes
//    · Your Table      sell your own cards at your own prices; shoppers
//                      come by and buy them, even while you're away
// =====================================================================
{
  const G = window.CardGame;
  const $ = (id) => document.getElementById(id);
  const esc = G.esc, fmt = G.fmt;
  const S = () => G.save;

  const SHOW_HOURS = 6;                         // a new show every 6 hours
  const REPACK = { price: 300, cards: 3, shinyChance: .1 };
  const CONTEST_PRIZES = [3000, 1500, 750];
  const TABLE_SLOTS = 10;

  // ---------- Show clock + seeded stock ----------
  const showId = () => Math.floor(Date.now() / (SHOW_HOURS * 3600e3));
  const showEnds = () => (showId() + 1) * SHOW_HOURS * 3600e3;
  const SH = () => {
    const s = S(); s.show = s.show || {};
    if (s.show.id !== showId()) { s.show.id = showId(); s.show.bought = {}; s.show.sold = {}; s.show.contest = null; s.show.haggled = {}; }
    s.show.table = s.show.table || []; s.show.log = s.show.log || [];
    return s.show;
  };
  const rngFor = (salt) => G.seeded(showId() * 977 + salt);
  const pickN = (r, list, n) => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); };
  const round5 = (n) => Math.max(5, Math.round(n / 5) * 5);
  const valueOf = (c) => Math.max(10, G.buyPrice(c));               // a card's normal shop price
  const shinyValue = (c) => valueOf(c) * 5;
  const GRADE_MULT = { 10: 6, 9: 3, 8: 2, 7: 1.5 };

  function stock() {
    const cards = G.packCards; if (!cards.length) return null;
    const r1 = rngFor(1), r2 = rngFor(2), r3 = rngFor(3), r4 = rngFor(4);
    const rare = pickN(r1, cards, Math.min(6, cards.length)).map((c) => { const m = .75 + r1() * .55; return { id: c.id, price: round5(valueOf(c) * m), deal: m < .9 }; });
    const shinyPool = cards.filter((c) => G.rank(c.rarity) >= 1).length >= 3 ? cards.filter((c) => G.rank(c.rarity) >= 1) : cards;
    const shiny = pickN(r2, shinyPool, Math.min(3, shinyPool.length)).map((c) => ({ id: c.id, price: round5(shinyValue(c) * (.85 + r2() * .4)) }));
    const slabs = pickN(r3, cards, Math.min(3, cards.length)).map((c) => { const g = [10, 9, 9, 8, 8, 8, 7][Math.floor(r3() * 7)]; return { id: c.id, grade: g, price: round5(valueOf(c) * GRADE_MULT[g] * (.9 + r3() * .3)) }; });
    const wants = pickN(r4, cards, Math.min(5, cards.length)).map((c) => ({ id: c.id, pay: round5(Math.max(G.sellValue(c), 5) * (2 + r4() * 1.5)) }));
    return { rare, shiny, slabs, wants };
  }

  const BOOTHS = [
    { id: "rare", name: "Rare Finds", who: "Vera", face: "🧕", color: "#ff8a3d", tag: "Cards for sale. Look for deals!" },
    { id: "shiny", name: "Shiny Corner", who: "Sparkle Sam", face: "🧑‍🎤", color: "#7af6ff", tag: "Shiny cards, 5× the sparkle" },
    { id: "slabs", name: "Graded Slabs", who: "Gus", face: "🧔", color: "#c9d3e6", tag: "Graded cards in hard cases" },
    { id: "buy", name: "We Buy Cards", who: "Bea", face: "👩‍💼", color: "#5fe0a5", tag: "Pays 2–3× for her wanted list" },
    { id: "repack", name: "Mystery Repacks", who: "Rico", face: "🕵️", color: "#b56cff", tag: "3 cards, 1 rare or better" },
    { id: "contest", name: "Showcase Contest", who: "The judges", face: "🏆", color: "#ffcf33", tag: "Show off your best 5 cards" },
    { id: "table", name: "Your Table", who: "You", face: "🙋", color: "#ff2e7e", tag: "Sell your own cards" },
  ];
  let open = null;   // which booth you're at

  // ---------- Your table: shoppers buy while you're away ----------
  // The chance a card sells each 10 minutes depends on how its price compares to its value.
  const sellChance = (item) => { const c = G.byId(item.id); if (!c) return 0; const ratio = item.price / (item.shiny ? shinyValue(c) : valueOf(c)); return Math.max(.06, Math.min(.9, .85 - (ratio - .5) * .7)); };
  const SHOPPERS = ["🧒", "👦", "👧", "🧑", "👩", "👨", "🧓", "👱", "🧑‍🦱", "👩‍🦰"];
  function simulate(quiet) {
    const sh = SH(), now = Date.now();
    sh.tick = sh.tick || now;
    let steps = Math.min(36, Math.floor((now - sh.tick) / 600e3));   // up to 6 hours while away
    if (steps < 1) return [];
    sh.tick += steps * 600e3;
    const sold = [];
    while (steps-- > 0) for (const item of sh.table.slice()) if (Math.random() < sellChance(item)) { sold.push(item); sellFromTable(item, true); }
    if (sold.length && !quiet) {
      const total = sold.reduce((t, x) => t + x.price, 0);
      G.toast(`While you were away, shoppers bought ${sold.length} card${sold.length === 1 ? "" : "s"} from your table for ${fmt(total)} coins! 🎉`, 6000);
    }
    return sold;
  }
  function sellFromTable(item, quietly, p) {
    const sh = SH(), c = G.byId(item.id); sh.table = sh.table.filter((x) => x !== item);
    G.earn(item.price);
    sh.log.unshift({ t: Date.now(), id: item.id, price: item.price, shiny: !!item.shiny, who: p ? `${p.face} ${p.name}` : SHOPPERS[Math.floor(Math.random() * SHOPPERS.length)] }); sh.log.length = Math.min(sh.log.length, 12);
    G.emit("sell", { n: 1, coins: item.price });
    G.store();
    if (!quietly && c) { G.toast(`${sh.log[0].who} bought your ${item.shiny ? "shiny " : ""}${esc(c.name)} for ${fmt(item.price)} coins!`); G.sfx.flip(); }
  }
  // ---------- Live at the show: shoppers, offers, trades, announcements ----------
  const NAMES = ["Kai", "Mia", "Leo", "Zoe", "Max", "Ava", "Sam", "Ivy", "Finn", "Ruby", "Theo", "Nora"];
  const who = () => ({ face: SHOPPERS[Math.floor(Math.random() * SHOPPERS.length)], name: NAMES[Math.floor(Math.random() * NAMES.length)] });
  const PA = ["📢 Welcome to the show! Grab a map at the front.", "📢 Showcase contest judges are walking the floor!", "📢 Lost and found: one shiny card sleeve.",
    "📢 Rico just restocked the mystery repacks!", "📢 Remember: always check the back of the card!", "📢 Snacks are at the back of the hall.",
    "📢 Bea at We Buy Cards is paying top coins today!", "📢 Gus says: grade 10s are going fast!", "📢 Please don't run in the aisles!"];
  let events = [], liveTimer = null, ticks = 0, paIdx = 0;
  function liveLoop() {
    clearInterval(liveTimer);
    liveTimer = setInterval(() => {
      if ($("showView").hidden) { clearInterval(liveTimer); return; }
      ticks++;
      if (ticks % 3 === 0) { paIdx = (paIdx + 1) % PA.length; const p = $("showPA"); if (p) { p.textContent = PA[paIdx]; p.classList.remove("slide"); void p.offsetWidth; p.classList.add("slide"); } }
      events = events.filter((e) => e.until > Date.now());
      const sh = SH();
      // a shopper stops at your table
      if (sh.table.length && Math.random() < .75) {
        const item = sh.table[Math.floor(Math.random() * sh.table.length)], ch = sellChance(item), p = who();
        if (Math.random() < ch * .7) { sellFromTable(item, false, p); paint(); }
        else if (Math.random() < .6 && !events.some((e) => e.item === item)) {
          const offer = round5(item.price * (.7 + Math.random() * .25));
          if (offer < item.price) events.push({ kind: "offer", item, offer, p, until: Date.now() + 30e3 });
        }
      }
      // a collector wants to trade
      if (ticks % 4 === 0 && Math.random() < .5 && events.filter((e) => e.kind === "trade").length < 1) { const t = makeTrade(); if (t) events.push(t); }
      paintEvents();
    }, 4000);
  }
  function makeTrade() {
    const mine = G.cards.filter((c) => G.spareNormal(c.id) > 0); if (!mine.length) return null;
    const give = mine[Math.floor(Math.random() * mine.length)], v = valueOf(give);
    let pool = G.packCards.filter((c) => c.id !== give.id && valueOf(c) >= v * .7 && valueOf(c) <= v * 1.6);
    if (!pool.length) pool = G.cards.filter((c) => c.id !== give.id); if (!pool.length) return null;
    const unowned = pool.filter((c) => !S().owned[c.id]);
    const get = (unowned.length && Math.random() < .7 ? unowned : pool)[Math.floor(Math.random() * (unowned.length && Math.random() < .7 ? unowned : pool).length)];
    return { kind: "trade", give: give.id, get: get.id, p: who(), until: Date.now() + 40e3 };
  }
  function paintEvents() {
    const box = $("showEvents"); if (!box) return;
    box.innerHTML = events.map((e, i) => {
      if (e.kind === "offer") { const c = G.byId(e.item.id); if (!c) return "";
        return `<div class="ev-card"><span class="ev-face">${e.p.face}</span><div><b>${esc(e.p.name)}</b> wants your ${e.item.shiny ? "shiny " : ""}<b>${esc(c.name)}</b>.
          <small>“Would you take ${fmt(e.offer)}?” (you asked ${fmt(e.item.price)})</small>
          <div class="ev-acts"><button type="button" class="btn small" data-ev="${i}" data-yes>Sell for ${G.coinTag(e.offer)}</button><button type="button" class="btn small alt" data-ev="${i}">No thanks</button></div></div></div>`; }
      const g = G.byId(e.give), t = G.byId(e.get); if (!g || !t) return "";
      return `<div class="ev-card trade"><span class="ev-face">${e.p.face}</span><div><b>${esc(e.p.name)}</b> wants to trade!
        <div class="ev-swap"><span>${mini(g)}<small>Your ${esc(g.name)}</small></span><b>⇄</b><span>${mini(t)}<small>${esc(t.name)}${S().owned[t.id] ? "" : " · new!"}</small></span></div>
        <div class="ev-acts"><button type="button" class="btn small" data-ev="${i}" data-yes>Trade</button><button type="button" class="btn small alt" data-ev="${i}">No thanks</button></div></div></div>`;
    }).join("");
  }
  const mini = (c) => { const r = G.rarityOf(c); return `<span class="ph-card" style="--glow:${esc(r.glow || "#8e9ab0")}">${c.image ? `<img src="${esc(c.image)}" alt="">` : `<b>${esc(c.name.slice(0, 2))}</b>`}<i>${esc(r.symbol)}</i></span>`; };
  document.addEventListener("click", (e) => {
    const b = e.target.closest("#showEvents [data-ev]"); if (!b) return;
    const ev = events[+b.dataset.ev]; if (!ev) return;
    events = events.filter((x) => x !== ev);
    if (b.hasAttribute("data-yes")) {
      if (ev.kind === "offer" && SH().table.includes(ev.item)) { ev.item.price = ev.offer; sellFromTable(ev.item, false, ev.p); }
      if (ev.kind === "trade") {
        const s = S(), g = G.byId(ev.give), t = G.byId(ev.get);
        if (g && t && G.spareNormal(g.id) > 0) {
          s.owned[g.id]--; s.owned[t.id] = (s.owned[t.id] || 0) + 1; s.best = Math.max(s.best, G.rank(t.rarity));
          G.store(); G.renderBinder(); G.emit("trade", {});
          G.toast(`You traded your ${esc(g.name)} for ${esc(ev.p.name)}'s ${esc(t.name)}! 🤝`); G.sfx.flip();
        } else G.toast("You don't have a spare copy of that card any more.");
      }
    }
    paintEvents(); paint();
  });

  // ---------- Painting ----------
  const clock = () => { const ms = showEnds() - Date.now(), h = Math.floor(ms / 3600e3), m = Math.floor((ms % 3600e3) / 60e3); return `${h}h ${m}m`; };
  const thumb = (c, extra = "") => `<div class="mini${G.rarityOf(c).shine || extra.includes("shiny") ? " shine" : ""}">${G.cardHTML(c)}</div>`;
  function paint() {
    if ($("showView").hidden) return;
    const st = stock();
    $("showTop").innerHTML = `<div><h2>Card Show 🎪</h2><p>Walk the booths, buy and sell, and enter the showcase contest. A new show with new stock opens every ${SHOW_HOURS} hours.</p></div>
      <div class="adv-stats"><span>This show ends in <b>${clock()}</b></span><span>Coins <b>${fmt(S().coins || 0)}</b></span></div>`;
    if (!st) { $("showBody").innerHTML = `<p class="muted">The show needs cards! <a href="#make">Make some cards</a> first.</p>`; return; }
    const onTable = { rare: st.rare.map((x) => x.id), shiny: st.shiny.map((x) => x.id), slabs: st.slabs.map((x) => x.id), buy: st.wants.map((x) => x.id), table: SH().table.map((x) => x.id) };
    $("showHall").innerHTML = `<div class="hall-sign" aria-hidden="true"><span>★ ${esc(SET.name.toUpperCase())} CARD SHOW ★</span></div>
      <div class="hall-flags" aria-hidden="true">${Array.from({ length: 22 }, (_, i) => `<i style="--fc:${["#ff2e7e", "#ffcf33", "#3a7bff", "#5fe0a5", "#b56cff"][i % 5]}"></i>`).join("")}</div>
      <p class="hall-pa" id="showPA">${PA[paIdx]}</p>
      <div class="crowd" aria-hidden="true">${Array.from({ length: 9 }, (_, i) => `<span style="--y:${8 + (i % 3) * 33}%;--t:${14 + (i * 7) % 13}s;--dl:${-i * 2.3}s;--dir:${i % 2 ? -1 : 1}">${SHOPPERS[i % SHOPPERS.length]}</span>`).join("")}</div>
      <div class="booths">` + BOOTHS.map((b) => `<button type="button" class="booth${open === b.id ? " here" : ""}" data-booth="${b.id}" style="--bc:${b.color}">
        <span class="booth-banner">${esc(b.name)}</span><span class="booth-face" aria-hidden="true">${b.face}</span>
        <span class="booth-cards" aria-hidden="true">${(onTable[b.id] || []).slice(0, 4).map((id) => { const c = G.byId(id); return c ? mini(c) : ""; }).join("") || (b.id === "repack" ? "<span class=bags>🛍️🛍️🛍️</span>" : b.id === "contest" ? "<span class=bags>🥇🥈🥉</span>" : "")}</span>
        <span class="booth-table"></span><small>${esc(b.tag)}</small>${b.id === "table" && SH().table.length ? `<em class="booth-count">${SH().table.length} for sale</em>` : ""}</button>`).join("") + `</div>`;
    if (!open) { $("showBody").innerHTML = `<p class="show-hint">👆 Tap a booth to walk over to it.</p>`; return; }
    const b = BOOTHS.find((x) => x.id === open), sh = SH();
    const head = `<div class="bt-head" style="--bc:${b.color}"><span class="booth-face">${b.face}</span><div><h3>${esc(b.name)}</h3><p class="muted">${esc(b.who)}: “${esc(greeting(b.id))}”</p></div></div>`;
    let body = "";
    const shelf = (items, render) => `<div class="show-shelf">${items.map(render).join("")}</div>`;
    if (open === "rare") body = shelf(st.rare, (x, i) => { const c = G.byId(x.id), k = "rare" + i, done = sh.bought[k];
      return `<div class="show-item">${thumb(c)}${x.deal ? '<span class="deal-tag">DEAL</span>' : ""}<b>${esc(c.name)}</b><small>Shop price ${fmt(valueOf(c))}</small>
        <button type="button" class="btn small" data-buy="${k}" ${done ? "disabled" : ""}>${done ? "Sold out" : "Buy · " + G.coinTag(price(k, x))}</button>${haggleBtn(k, done)}</div>`; });
    else if (open === "shiny") body = shelf(st.shiny, (x, i) => { const c = G.byId(x.id), k = "shiny" + i, done = sh.bought[k];
      return `<div class="show-item">${thumb({ ...c, shiny: true }, "shiny")}<b>✦ ${esc(c.name)}</b><small>${esc(G.rarityOf(c).label)} · shiny</small>
        <button type="button" class="btn small shiny-btn" data-buy="${k}" ${done ? "disabled" : ""}>${done ? "Sold out" : "Buy · " + G.coinTag(price(k, x))}</button>${haggleBtn(k, done)}</div>`; });
    else if (open === "slabs") body = shelf(st.slabs, (x, i) => { const c = G.byId(x.id), k = "slab" + i, done = sh.bought[k];
      return `<div class="show-item slab">${thumb(c)}<span class="slab-grade${x.grade === 10 ? " ten" : ""}">Grade ${x.grade}</span><b>${esc(c.name)}</b><small>${esc(G.rarityOf(c).label)}</small>
        <button type="button" class="btn small" data-buy="${k}" ${done ? "disabled" : ""}>${done ? "Sold out" : "Buy · " + G.coinTag(price(k, x))}</button>${haggleBtn(k, done)}</div>`; });
    else if (open === "buy") body = `<p class="muted">Bea pays extra for these. She'll buy one of each per show, and only your spare copies (you keep at least one).</p>` + shelf(st.wants, (x, i) => {
      const c = G.byId(x.id), k = "want" + i, done = sh.sold[k], spare = G.spareNormal(c.id);
      return `<div class="show-item">${thumb(c)}<b>${esc(c.name)}</b><small>You have ${S().owned[c.id] || 0} · normal price ${fmt(G.sellValue(c))}</small>
        <button type="button" class="btn small" data-sellwant="${k}" ${done || !spare ? "disabled" : ""}>${done ? "Bought ✓" : spare ? "Sell · " + G.coinTag(x.pay) : "No spare copy"}</button></div>`; });
    else if (open === "repack") body = `<div class="repack"><div class="bag" aria-hidden="true">🛍️<b>?</b></div><div><p>Each bag has <b>${REPACK.cards} cards</b>, with at least one rare or better, and a <b>${Math.round(REPACK.shinyChance * 100)}% chance</b> of a shiny!</p>
        <button type="button" class="btn" id="repackBuy">Buy a bag · ${G.coinTag(REPACK.price)}</button></div></div><div id="repackOut"></div>`;
    else if (open === "contest") body = contestHTML();
    else if (open === "table") body = tableHTML();
    const typing = document.activeElement && document.activeElement.id === "tableSearch";
    $("showBody").innerHTML = head + body;
    wire(typing);
  }
  // Haggling: one try per card per show
  const price = (k, x) => { const h = SH().haggled[k]; return typeof h === "number" ? h : x.price; };
  const haggleBtn = (k, done) => { const h = SH().haggled[k]; return done ? "" : h === undefined ? `<button type="button" class="btn small alt haggle" data-haggle="${k}">💬 Haggle</button>`
    : `<small class="haggled">${h === "no" ? "“Price is firm, sorry.”" : "“Okay, deal!” 🤝"}</small>`; };
  function haggle(k) {
    const st = stock(), sh = SH(); if (sh.haggled[k] !== undefined) return;
    const [list, i] = k.startsWith("rare") ? [st.rare, +k.slice(4)] : k.startsWith("shiny") ? [st.shiny, +k.slice(5)] : [st.slabs, +k.slice(4)];
    const x = list[i]; if (!x) return;
    const roll = Math.random();
    sh.haggled[k] = roll < .45 ? round5(x.price * (.8 + Math.random() * .08)) : roll < .8 ? round5(x.price * .92) : "no";
    if (typeof sh.haggled[k] === "number" && sh.haggled[k] >= x.price) sh.haggled[k] = Math.max(5, x.price - 5);
    G.store();
    G.toast(sh.haggled[k] === "no" ? "The vendor shakes their head. Price is firm!" : `The vendor knocks it down to ${fmt(sh.haggled[k])} coins! 🤝`);
    G.tone(sh.haggled[k] === "no" ? 300 : 700, 0, .1, "triangle", .05);
    paint();
  }
  const greeting = (id) => ({ rare: "Got some good ones today. Prices are fair, I promise!", shiny: "Ooh, look how they sparkle!", slabs: "Every one of these is graded and sealed.",
    buy: "I'm hunting for these cards. I'll pay well!", repack: "What's inside? Nobody knows… not even me.", contest: "Show us your 5 best cards and we'll score them!",
    table: "Put cards out, set your prices, and shoppers will come by." })[id];

  // ---------- Showcase contest ----------
  const scoreCard = (id) => { const c = G.byId(id); if (!c) return 0; const sh = G.shinyOf(id) > 0, g = (S().grades || {})[id] || 0, sg = ((S().shinyGrades || {})[id]) || 0;
    return 20 + G.rank(c.rarity) * 22 + (sh ? 40 : 0) + Math.max(g, sg) * 4; };
  function contestHTML() {
    const sh = SH(), fav = (S().fav || []).filter((id) => G.byId(id));
    if (sh.contest) {
      const r = sh.contest;
      return `<div class="contest"><p class="mg-msg">${r.place <= 3 ? ["🥇", "🥈", "🥉"][r.place - 1] : "🎗️"} You came <b>${["1st", "2nd", "3rd", "4th"][r.place - 1]}</b> with <b>${r.score}</b> points${r.prize ? ` and won <b>${fmt(r.prize)}</b> coins` : ""}!</p>
        <ol class="podium">${r.board.map((x) => `<li class="${x.me ? "me" : ""}"><b>${esc(x.name)}</b><span>${x.score} pts</span></li>`).join("")}</ol>
        <p class="muted">Come back to the next show to enter again.</p></div>`;
    }
    return `<div class="contest"><p>Your showcase (from <b>Rewards</b>): ${fav.length}/5 cards. Rarer cards, shinies and high grades score more.</p>
      ${fav.length ? `<div class="show-shelf">${fav.map((id) => { const c = G.byId(id); return `<div class="show-item">${thumb({ ...c, shiny: G.shinyOf(id) > 0 }, G.shinyOf(id) ? "shiny" : "")}<b>${esc(c.name)}</b><small>${scoreCard(id)} pts</small></div>`; }).join("")}</div>`
        : `<p class="muted">Your showcase is empty. Open a card you own and tap <b>☆ Add to showcase</b>, then come back.</p>`}
      <div class="actions"><button type="button" class="btn" id="contestGo" ${fav.length ? "" : "disabled"}>Enter the contest (free)</button></div></div>`;
  }
  function enterContest() {
    const sh = SH(), fav = (S().fav || []).filter((id) => G.byId(id));
    const judges = fav.reduce((t, id) => t + scoreCard(id), 0) + Math.floor(Math.random() * 40);
    const r = rngFor(9), avg = G.cards.reduce((t, c) => t + G.rank(c.rarity), 0) / Math.max(1, G.cards.length);
    const rivals = ["Collector Kai", "Holo Hana", "Big Ben"].map((name, i) => ({ name, score: Math.round((5 - i * .6) * (20 + avg * 22 + 20) * (.75 + r() * .5)) }));
    const board = rivals.concat([{ name: "You", score: judges, me: true }]).sort((a, b) => b.score - a.score);
    const place = board.findIndex((x) => x.me) + 1, prize = CONTEST_PRIZES[place - 1] || 0;
    sh.contest = { score: judges, place, prize, board };
    if (prize) G.earn(prize);
    S().trophies = (S().trophies || 0) + (place === 1 ? 1 : 0);
    G.store(); G.emit("game", { coins: prize });
    if (place === 1) G.celebrate({ hype: 3, glow: "#ffcf33" }); else G.sfx.flip();
    paint();
  }

  // ---------- Your table ----------
  function tableHTML() {
    const sh = SH(), slots = sh.table;
    // Only duplicates: you always keep at least one of each card (cards on the table are already set aside)
    const canN = (c) => G.spareNormal(c.id) > 0, canS = (c) => G.shinyOf(c.id) > 0 && (S().owned[c.id] || 0) > 1;
    const pickable = G.cards.filter((c) => canN(c) || canS(c));
    return `<div class="my-table">
        <div class="walker-lane" aria-hidden="true"><span class="walker loop">🧒</span><span class="walker loop two">👩</span></div>
        <p class="muted">Cards on your table are set aside until they sell or you take them back. Cheaper prices sell faster. Shoppers keep buying while you're away (up to ${SHOW_HOURS} hours).</p>
        <div class="show-shelf">${slots.map((x, i) => { const c = G.byId(x.id); if (!c) return ""; const v = x.shiny ? shinyValue(c) : valueOf(c), ch = sellChance(x);
          return `<div class="show-item on-table">${thumb({ ...c, shiny: !!x.shiny }, x.shiny ? "shiny" : "")}<b>${x.shiny ? "✦ " : ""}${esc(c.name)}</b>
            <label class="price-in">Price <input type="number" min="5" step="5" value="${x.price}" data-price="${i}" aria-label="Price for ${esc(c.name)}"></label>
            <small class="speed ${ch > .35 ? "fast" : ch > .15 ? "mid" : "slow"}">${ch > .35 ? "Sells fast" : ch > .15 ? "Sells OK" : "Sells slowly"} · value ${fmt(v)}</small>
            <button type="button" class="btn small alt" data-takeback="${i}">Take back</button></div>`; }).join("")}
          ${Array.from({ length: TABLE_SLOTS - slots.length }, () => '<div class="show-item empty-slot">Empty spot</div>').join("")}</div>
        ${slots.length < TABLE_SLOTS ? `<h4>Put a duplicate on your table</h4>
          ${pickable.length ? `<label class="sell-search table-search"><span aria-hidden="true">🔍</span><input type="search" id="tableSearch" placeholder="Search your duplicates" aria-label="Search your duplicates" autocomplete="off" value="${esc(tableQ)}"></label>
            <p class="muted small" id="tableNone" hidden>No duplicates match your search.</p>
            <div class="gift-pick table-pick">${pickable.map((c) => {
            const r = G.rarityOf(c), canShiny = canS(c), canNormal = canN(c);
            return `${canNormal ? `<button type="button" class="gift-card" data-put="${esc(c.id)}" data-name="${esc(c.name.toLowerCase())}" title="${esc(c.name)} · you have ${S().owned[c.id] || 0}"><span class="ph-card" style="--glow:${esc(r.glow || "#8e9ab0")}">${c.image ? `<img src="${esc(c.image)}" alt="">` : `<b>${esc(c.name.slice(0, 2))}</b>`}<i>${esc(r.symbol)}</i></span><small>${esc(c.name)}</small></button>` : ""}
              ${canShiny ? `<button type="button" class="gift-card sh" data-put="${esc(c.id)}" data-sh="1" data-name="${esc(c.name.toLowerCase())}" title="Shiny ${esc(c.name)}"><span class="ph-card is-sh" style="--glow:${esc(r.glow || "#8e9ab0")}">${c.image ? `<img src="${esc(c.image)}" alt="">` : `<b>${esc(c.name.slice(0, 2))}</b>`}<i>✦</i></span><small>✦ ${esc(c.name)}</small></button>` : ""}`;
          }).join("")}</div>` : `<p class="muted">You don't have any spare cards to sell. You always keep one of each card.</p>`}` : ""}
        ${sh.log.length ? `<h4>Recent sales</h4><ul class="sale-log">${sh.log.slice(0, 6).map((l) => { const c = G.byId(l.id); return c ? `<li>${l.who} bought ${l.shiny ? "shiny " : ""}<b>${esc(c.name)}</b> for ${G.coinTag(l.price)}</li>` : ""; }).join("")}</ul>` : ""}
      </div>`;
  }
  let tableQ = "";
  function filterTable(keepFocus) {
    const box = $("showBody"), q = tableQ.trim().toLowerCase(); let shown = 0;
    box.querySelectorAll(".table-pick [data-name]").forEach((b) => { const ok = !q || b.dataset.name.includes(q); b.hidden = !ok; if (ok) shown++; });
    const none = $("tableNone"); if (none) none.hidden = !!shown;
    const inp = $("tableSearch");
    if (inp && keepFocus) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
  }
  // ---------- Pricing step: set a price before the card goes out ----------
  const speedOf = (ch) => (ch > .6 ? ["fast", "Sells really fast"] : ch > .35 ? ["fast", "Sells fast"] : ch > .15 ? ["mid", "Sells OK"] : ["slow", "Sells slowly"]);
  function priceStep(id, shiny) {
    const c = G.byId(id); if (!c) return;
    const free = TABLE_SLOTS - SH().table.length;
    const have = shiny ? Math.min(G.shinyOf(id), (S().owned[id] || 0) - 1) : G.spareNormal(id);
    const max = Math.max(1, Math.min(free, have));
    let qty = 1;
    const value = shiny ? shinyValue(c) : valueOf(c), rp = (n) => Math.max(1, value < 60 ? Math.round(n) : round5(n)), start = rp(value * .8);
    const box = document.createElement("div");
    box.className = "adv-prize price-step"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Price your card");
    box.innerHTML = `<div class="adv-pop price-pop"><small>Price your card</small>
      <div class="price-card mini${shiny || G.rarityOf(c).shine ? " shine" : ""}">${G.cardHTML({ ...c, shiny })}</div>
      <b>${shiny ? "✦ " : ""}${esc(c.name)}</b>
      <span>${esc(G.rarityOf(c).label)}${shiny ? " · shiny" : ""} · worth about <b class="worth">${fmt(value)}</b> coins</span>
      <div class="price-chips">${[[.5, "Bargain"], [.8, "Fair"], [1, "Full price"], [1.3, "High"], [1.6, "Very high"]].map(([m, l]) =>
        `<button type="button" class="chip" data-m="${m}"><span>${l}</span><small>${fmt(rp(value * m))}</small></button>`).join("")}</div>
      <div class="qty-row"><span>How many?</span>
        <button type="button" class="qty-btn" id="qtyMinus" aria-label="One fewer">−</button>
        <b id="qtyN" aria-live="polite">1</b>
        <button type="button" class="qty-btn" id="qtyPlus" aria-label="One more">+</button>
        <button type="button" class="chip" id="qtyAll">All (${max})</button>
        <small>${have > free ? `${fmt(have)} spare · ${free} spot${free === 1 ? "" : "s"} left` : `${fmt(have)} spare`}</small></div>
      <label class="price-big">Price each <input type="number" id="stepPrice" min="1" step="1" value="${start}" inputmode="numeric"></label>
      <p class="step-speed" id="stepSpeed"></p>
      <div class="actions"><button type="button" class="btn" id="stepGo">Put it on my table</button><button type="button" class="btn alt" id="stepCancel">Cancel</button></div></div>`;
    document.body.appendChild(box);
    const inp = box.querySelector("#stepPrice");
    const update = () => {
      const p = Math.max(1, Math.round(+inp.value || 0)), [cls, txt] = speedOf(sellChance({ id: c.id, shiny, price: p }));
      const sp = box.querySelector("#stepSpeed"); sp.className = "step-speed " + cls;
      sp.textContent = `${txt} · you'd get ${fmt(p * qty)} coins${qty > 1 ? ` for all ${qty}` : ""}` + (p > value ? ` (${fmt(p - value)} more than it's worth each!)` : "");
      box.querySelector("#qtyN").textContent = qty;
      box.querySelector("#qtyMinus").disabled = qty <= 1; box.querySelector("#qtyPlus").disabled = qty >= max;
      box.querySelector("#stepGo").textContent = qty > 1 ? `Put ${qty} on my table` : "Put it on my table";
      box.querySelectorAll("[data-m]").forEach((b) => b.setAttribute("aria-pressed", rp(value * +b.dataset.m) === p));
    };
    inp.oninput = update;
    box.querySelector("#qtyMinus").onclick = () => { qty = Math.max(1, qty - 1); update(); };
    box.querySelector("#qtyPlus").onclick = () => { qty = Math.min(max, qty + 1); update(); };
    box.querySelector("#qtyAll").onclick = () => { qty = max; update(); };
    update();
    box.querySelectorAll("[data-m]").forEach((b) => (b.onclick = () => { inp.value = rp(value * +b.dataset.m); update(); }));
    const close = () => { box.classList.add("bye"); setTimeout(() => box.remove(), 200); };
    box.querySelector("#stepCancel").onclick = close;
    box.onclick = (e) => { if (e.target === box) close(); };
    box.querySelector("#stepGo").onclick = () => {
      close(); const p = Math.max(1, Math.round(+inp.value || 1));
      for (let k = 0; k < qty; k++) putOnTable(id, shiny, p, k < qty - 1);
      if (qty > 1) G.toast(`Put ${qty} ${shiny ? "shiny " : ""}${esc(c.name)} on your table at ${fmt(p)} coins each.`);
    };
    inp.onkeydown = (e) => { if (e.key === "Enter") box.querySelector("#stepGo").click(); if (e.key === "Escape") close(); };
    setTimeout(() => { inp.focus(); inp.select(); }, 50);
  }
  function putOnTable(id, shiny, price, more) {
    const sh = SH(), c = G.byId(id); if (!c || sh.table.length >= TABLE_SLOTS) return;
    const s = S();
    if (shiny) { if (!G.shinyOf(id) || (s.owned[id] || 0) < 2) return; s.shiny[id]--; }
    else if (G.spareNormal(id) <= 0) return;
    s.owned[id]--; if (!s.owned[id]) delete s.owned[id];
    sh.table.push({ id: c.id, shiny: !!shiny, price: price || round5((shiny ? shinyValue(c) : valueOf(c)) * .8), t: Date.now() });
    if (sh.table.length === 1) sh.tick = Date.now();   // shoppers start coming now
    if (more) return;   // putting out several: save and repaint once at the end
    G.store(); G.renderBinder(); paint();
  }
  function takeBack(i) {
    const sh = SH(), x = sh.table[i]; if (!x) return;
    const s = S(); s.owned[x.id] = (s.owned[x.id] || 0) + 1; if (x.shiny) { s.shiny = s.shiny || {}; s.shiny[x.id] = (s.shiny[x.id] || 0) + 1; }
    sh.table.splice(i, 1); G.store(); G.renderBinder(); paint();
  }

  // ---------- Buying, selling, repacks ----------
  function give(c, shiny, grade) {
    const s = S(); s.owned[c.id] = (s.owned[c.id] || 0) + 1; s.best = Math.max(s.best, G.rank(c.rarity));
    if (shiny) { s.shiny = s.shiny || {}; s.shiny[c.id] = (s.shiny[c.id] || 0) + 1; }
    if (grade) { s.grades = s.grades || {}; s.grades[c.id] = Math.max(s.grades[c.id] || 0, grade); }
  }
  function buy(k) {
    const st = stock(), sh = SH(); if (sh.bought[k]) return;
    const [list, i] = k.startsWith("rare") ? [st.rare, +k.slice(4)] : k.startsWith("shiny") ? [st.shiny, +k.slice(5)] : [st.slabs, +k.slice(4)];
    const x = list[i], c = x && G.byId(x.id); if (!c) return;
    if (!G.spend(price(k, x))) { G.toast("Not enough coins."); return; }
    const shiny = k.startsWith("shiny");
    give(c, shiny, x.grade); sh.bought[k] = Date.now();
    G.store(); G.renderBinder(); G.emit("buy", { id: c.id });
    if (shiny) G.shinyFx({ ...c, shiny: true }); else G.toast(`You bought ${esc(c.name)}${x.grade ? ` (Grade ${x.grade})` : ""}!`);
    paint();
  }
  function sellWant(k) {
    const st = stock(), sh = SH(), x = st.wants[+k.slice(4)], c = x && G.byId(x.id);
    if (!c || sh.sold[k] || G.spareNormal(c.id) <= 0) return;
    S().owned[c.id]--; G.earn(x.pay); sh.sold[k] = Date.now();
    G.store(); G.renderBinder(); G.emit("sell", { n: 1, coins: x.pay });
    G.toast(`Bea bought your ${esc(c.name)} for ${fmt(x.pay)} coins!`); G.sfx.flip(); paint();
  }
  function buyRepack() {
    const cards = G.packCards; if (!cards.length) return;
    if (!G.spend(REPACK.price)) { G.toast("Not enough coins for a repack."); return; }
    const has = new Set(cards.map((c) => G.rank(c.rarity)));
    const KEYS = Object.keys(G.RARITIES), W = [60, 28, 9, 3];   // common, rare, epic, legendary
    const pick = (minRank) => {
      let roll = Math.random() * W.reduce((t, w) => t + w, 0), want = 0;
      for (let i = 0; i < W.length; i++) { roll -= W[i]; if (roll <= 0) { want = i; break; } }
      const rr = G.resolveRank(Math.max(minRank, want), KEYS[minRank], has);
      const pool = cards.filter((c) => G.rank(c.rarity) === rr); return pool[Math.floor(Math.random() * pool.length)];
    };
    const got = [pick(1)]; while (got.length < REPACK.cards) got.push(pick(0));
    const shinyIdx = Math.random() < REPACK.shinyChance ? Math.floor(Math.random() * got.length) : -1;
    const out = got.filter(Boolean).map((c, i) => ({ ...c, shiny: i === shinyIdx }));
    out.forEach((c) => give(c, c.shiny));
    G.store(); G.renderBinder(); G.emit("buy", {});
    $("repackOut").innerHTML = `<div class="show-shelf reveal">${out.map((c, i) => `<div class="show-item pop" style="--i:${i}">${thumb(c, c.shiny ? "shiny" : "")}<b>${c.shiny ? "✦ " : ""}${esc(c.name)}</b><small>${esc(G.rarityOf(c).label)}</small></div>`).join("")}</div>`;
    const best = out.slice().sort((a, b) => G.rank(b.rarity) - G.rank(a.rarity))[0];
    if (out.some((c) => c.shiny)) setTimeout(() => G.shinyFx(out.filter((c) => c.shiny)), 600);
    else if (G.rank(best.rarity) >= 2) G.celebrate(G.rarityOf(best)); else G.sfx.flip();
  }

  function wire(wasTyping) {
    const body = $("showBody");
    body.querySelectorAll("[data-buy]").forEach((b) => (b.onclick = () => buy(b.dataset.buy)));
    body.querySelectorAll("[data-haggle]").forEach((b) => (b.onclick = () => haggle(b.dataset.haggle)));
    body.querySelectorAll("[data-sellwant]").forEach((b) => (b.onclick = () => sellWant(b.dataset.sellwant)));
    if ($("repackBuy")) $("repackBuy").onclick = buyRepack;
    if ($("contestGo")) $("contestGo").onclick = enterContest;
    body.querySelectorAll("[data-put]").forEach((b) => (b.onclick = () => priceStep(b.dataset.put, b.dataset.sh === "1")));
    if ($("tableSearch")) { $("tableSearch").oninput = (e) => { tableQ = e.target.value; filterTable(false); }; filterTable(wasTyping); }
    body.querySelectorAll("[data-takeback]").forEach((b) => (b.onclick = () => takeBack(+b.dataset.takeback)));
    body.querySelectorAll("[data-price]").forEach((inp) => (inp.onchange = () => {
      const x = SH().table[+inp.dataset.price]; if (!x) return;
      x.price = Math.max(5, Math.round(+inp.value || 5)); G.store(); paint();
    }));
  }
  $("showHall").addEventListener("click", (e) => {
    const b = e.target.closest("[data-booth]"); if (!b) return;
    open = b.dataset.booth; G.tone(520, 0, .06, "sine", .05);
    paint();
    setTimeout(() => $("showBody").scrollIntoView({ behavior: "smooth", block: "nearest" }), 50);
  });

  new MutationObserver(() => { if (!$("showView").hidden) { simulate(false); paint(); paintEvents(); liveLoop(); } }).observe($("showView"), { attributes: true, attributeFilter: ["hidden"] });
  G.on("pictures", paint);
  setTimeout(() => simulate(false), 2500);
  setInterval(() => { if (!$("showView").hidden) paint(); else simulate(false); }, 60e3);

  window.CardShow = { paint, simulate, stock };
}
