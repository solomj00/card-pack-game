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
  const TABLE_SLOTS = 6;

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
    const cards = G.cards; if (!cards.length) return null;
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
  const sellChance = (item) => { const c = G.byId(item.id); if (!c) return 0; const ratio = item.price / (item.shiny ? shinyValue(c) : valueOf(c)); return Math.max(.01, Math.min(.5, .5 - (ratio - .5) * .6)); };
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
  function sellFromTable(item, quietly) {
    const sh = SH(), c = G.byId(item.id); sh.table = sh.table.filter((x) => x !== item);
    G.earn(item.price);
    sh.log.unshift({ t: Date.now(), id: item.id, price: item.price, shiny: !!item.shiny, who: SHOPPERS[Math.floor(Math.random() * SHOPPERS.length)] }); sh.log.length = Math.min(sh.log.length, 12);
    G.emit("sell", { n: 1, coins: item.price });
    G.store();
    if (!quietly && c) { G.toast(`${sh.log[0].who} bought your ${item.shiny ? "shiny " : ""}${esc(c.name)} for ${fmt(item.price)} coins!`); G.sfx.flip(); }
  }
  // While you're at the show, shoppers wander past your table
  let liveTimer = null;
  function liveShoppers() {
    clearInterval(liveTimer);
    liveTimer = setInterval(() => {
      if ($("showView").hidden) { clearInterval(liveTimer); return; }
      const sh = SH(); if (!sh.table.length) return;
      const item = sh.table[Math.floor(Math.random() * sh.table.length)];
      const el = $("showBody").querySelector(".walker");
      if (el && open === "table") { el.textContent = SHOPPERS[Math.floor(Math.random() * SHOPPERS.length)]; el.classList.remove("walk"); void el.offsetWidth; el.classList.add("walk"); }
      if (Math.random() < sellChance(item) * .5) { sellFromTable(item, false); paint(); }
    }, 7000);
  }

  // ---------- Painting ----------
  const clock = () => { const ms = showEnds() - Date.now(), h = Math.floor(ms / 3600e3), m = Math.floor((ms % 3600e3) / 60e3); return `${h}h ${m}m`; };
  const thumb = (c, extra = "") => `<div class="mini${G.rarityOf(c).shine || extra.includes("shiny") ? " shine" : ""}">${G.cardHTML(c)}</div>`;
  function paint() {
    if ($("showView").hidden) return;
    const st = stock();
    $("showTop").innerHTML = `<div><h2>Card Show 🎪</h2><p>Walk the booths, buy and sell, and enter the showcase contest. A new show with new stock opens every ${SHOW_HOURS} hours.</p></div>
      <div class="adv-stats"><span>This show ends in <b>${clock()}</b></span><span>Coins <b>${fmt(S().coins || 0)}</b></span></div>`;
    if (!st) { $("showBody").innerHTML = `<p class="muted">The show needs cards! <a href="#make">Make some cards</a> first.</p>`; return; }
    $("showHall").innerHTML = BOOTHS.map((b) => `<button type="button" class="booth${open === b.id ? " here" : ""}" data-booth="${b.id}" style="--bc:${b.color}">
        <span class="booth-banner">${esc(b.name)}</span><span class="booth-face" aria-hidden="true">${b.face}</span>
        <span class="booth-table"></span><small>${esc(b.tag)}</small>${b.id === "table" && SH().table.length ? `<em class="booth-count">${SH().table.length} for sale</em>` : ""}</button>`).join("");
    if (!open) { $("showBody").innerHTML = `<p class="show-hint">👆 Tap a booth to walk over to it.</p>`; return; }
    const b = BOOTHS.find((x) => x.id === open), sh = SH();
    const head = `<div class="bt-head" style="--bc:${b.color}"><span class="booth-face">${b.face}</span><div><h3>${esc(b.name)}</h3><p class="muted">${esc(b.who)}: “${esc(greeting(b.id))}”</p></div></div>`;
    let body = "";
    const shelf = (items, render) => `<div class="show-shelf">${items.map(render).join("")}</div>`;
    if (open === "rare") body = shelf(st.rare, (x, i) => { const c = G.byId(x.id), k = "rare" + i, done = sh.bought[k];
      return `<div class="show-item">${thumb(c)}${x.deal ? '<span class="deal-tag">DEAL</span>' : ""}<b>${esc(c.name)}</b><small>Shop price ${fmt(valueOf(c))}</small>
        <button type="button" class="btn small" data-buy="${k}" ${done ? "disabled" : ""}>${done ? "Sold out" : "Buy · " + G.coinTag(x.price)}</button></div>`; });
    else if (open === "shiny") body = shelf(st.shiny, (x, i) => { const c = G.byId(x.id), k = "shiny" + i, done = sh.bought[k];
      return `<div class="show-item">${thumb({ ...c, shiny: true }, "shiny")}<b>✦ ${esc(c.name)}</b><small>${esc(G.rarityOf(c).label)} · shiny</small>
        <button type="button" class="btn small shiny-btn" data-buy="${k}" ${done ? "disabled" : ""}>${done ? "Sold out" : "Buy · " + G.coinTag(x.price)}</button></div>`; });
    else if (open === "slabs") body = shelf(st.slabs, (x, i) => { const c = G.byId(x.id), k = "slab" + i, done = sh.bought[k];
      return `<div class="show-item slab">${thumb(c)}<span class="slab-grade${x.grade === 10 ? " ten" : ""}">Grade ${x.grade}</span><b>${esc(c.name)}</b><small>${esc(G.rarityOf(c).label)}</small>
        <button type="button" class="btn small" data-buy="${k}" ${done ? "disabled" : ""}>${done ? "Sold out" : "Buy · " + G.coinTag(x.price)}</button></div>`; });
    else if (open === "buy") body = `<p class="muted">Bea pays extra for these. She'll buy one of each per show, and only your spare copies (you keep at least one).</p>` + shelf(st.wants, (x, i) => {
      const c = G.byId(x.id), k = "want" + i, done = sh.sold[k], spare = G.spareNormal(c.id);
      return `<div class="show-item">${thumb(c)}<b>${esc(c.name)}</b><small>You have ${S().owned[c.id] || 0} · normal price ${fmt(G.sellValue(c))}</small>
        <button type="button" class="btn small" data-sellwant="${k}" ${done || !spare ? "disabled" : ""}>${done ? "Bought ✓" : spare ? "Sell · " + G.coinTag(x.pay) : "No spare copy"}</button></div>`; });
    else if (open === "repack") body = `<div class="repack"><div class="bag" aria-hidden="true">🛍️<b>?</b></div><div><p>Each bag has <b>${REPACK.cards} cards</b>, with at least one rare or better, and a <b>${Math.round(REPACK.shinyChance * 100)}% chance</b> of a shiny!</p>
        <button type="button" class="btn" id="repackBuy">Buy a bag · ${G.coinTag(REPACK.price)}</button></div></div><div id="repackOut"></div>`;
    else if (open === "contest") body = contestHTML();
    else if (open === "table") body = tableHTML();
    $("showBody").innerHTML = head + body;
    wire();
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
    const pickable = G.cards.filter((c) => G.spareNormal(c.id) - slots.filter((x) => x.id === c.id && !x.shiny).length > 0 || G.shinyOf(c.id) - slots.filter((x) => x.id === c.id && x.shiny).length > 0);
    return `<div class="my-table">
        <div class="walker-lane" aria-hidden="true"><span class="walker">🧒</span></div>
        <p class="muted">Cards on your table are set aside until they sell or you take them back. Cheaper prices sell faster. Shoppers keep buying while you're away (up to ${SHOW_HOURS} hours).</p>
        <div class="show-shelf">${slots.map((x, i) => { const c = G.byId(x.id); if (!c) return ""; const v = x.shiny ? shinyValue(c) : valueOf(c), ch = sellChance(x);
          return `<div class="show-item on-table">${thumb({ ...c, shiny: !!x.shiny }, x.shiny ? "shiny" : "")}<b>${x.shiny ? "✦ " : ""}${esc(c.name)}</b>
            <label class="price-in">Price <input type="number" min="5" step="5" value="${x.price}" data-price="${i}" aria-label="Price for ${esc(c.name)}"></label>
            <small class="speed ${ch > .35 ? "fast" : ch > .15 ? "mid" : "slow"}">${ch > .35 ? "Sells fast" : ch > .15 ? "Sells OK" : "Sells slowly"} · value ${fmt(v)}</small>
            <button type="button" class="btn small alt" data-takeback="${i}">Take back</button></div>`; }).join("")}
          ${Array.from({ length: TABLE_SLOTS - slots.length }, () => '<div class="show-item empty-slot">Empty spot</div>').join("")}</div>
        ${slots.length < TABLE_SLOTS ? `<h4>Put a card on your table</h4>
          ${pickable.length ? `<div class="gift-pick table-pick">${pickable.slice(0, 80).map((c) => {
            const r = G.rarityOf(c), canShiny = G.shinyOf(c.id) - slots.filter((x) => x.id === c.id && x.shiny).length > 0, canNormal = G.spareNormal(c.id) - slots.filter((x) => x.id === c.id && !x.shiny).length > 0;
            return `${canNormal ? `<button type="button" class="gift-card" data-put="${esc(c.id)}" title="${esc(c.name)}"><span class="ph-card" style="--glow:${esc(r.glow || "#8e9ab0")}">${c.image ? `<img src="${esc(c.image)}" alt="">` : `<b>${esc(c.name.slice(0, 2))}</b>`}<i>${esc(r.symbol)}</i></span><small>${esc(c.name)}</small></button>` : ""}
              ${canShiny ? `<button type="button" class="gift-card sh" data-put="${esc(c.id)}" data-sh="1" title="Shiny ${esc(c.name)}"><span class="ph-card is-sh" style="--glow:${esc(r.glow || "#8e9ab0")}">${c.image ? `<img src="${esc(c.image)}" alt="">` : `<b>${esc(c.name.slice(0, 2))}</b>`}<i>✦</i></span><small>✦ ${esc(c.name)}</small></button>` : ""}`;
          }).join("")}</div>` : `<p class="muted">You don't have any spare cards to sell. You always keep one of each, but shinies can go on the table.</p>`}` : ""}
        ${sh.log.length ? `<h4>Recent sales</h4><ul class="sale-log">${sh.log.slice(0, 6).map((l) => { const c = G.byId(l.id); return c ? `<li>${l.who} bought ${l.shiny ? "shiny " : ""}<b>${esc(c.name)}</b> for ${G.coinTag(l.price)}</li>` : ""; }).join("")}</ul>` : ""}
      </div>`;
  }
  function putOnTable(id, shiny) {
    const sh = SH(), c = G.byId(id); if (!c || sh.table.length >= TABLE_SLOTS) return;
    const s = S();
    if (shiny) { if (!G.shinyOf(id)) return; s.shiny[id]--; }
    else if (G.spareNormal(id) <= 0) return;
    s.owned[id]--; if (!s.owned[id]) delete s.owned[id];
    sh.table.push({ id: c.id, shiny: !!shiny, price: round5((shiny ? shinyValue(c) : valueOf(c)) * .8), t: Date.now() });
    if (sh.table.length === 1) sh.tick = Date.now();   // shoppers start coming now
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
    if (!G.spend(x.price)) { G.toast("Not enough coins."); return; }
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
    const cards = G.cards; if (!cards.length) return;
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

  function wire() {
    const body = $("showBody");
    body.querySelectorAll("[data-buy]").forEach((b) => (b.onclick = () => buy(b.dataset.buy)));
    body.querySelectorAll("[data-sellwant]").forEach((b) => (b.onclick = () => sellWant(b.dataset.sellwant)));
    if ($("repackBuy")) $("repackBuy").onclick = buyRepack;
    if ($("contestGo")) $("contestGo").onclick = enterContest;
    body.querySelectorAll("[data-put]").forEach((b) => (b.onclick = () => putOnTable(b.dataset.put, b.dataset.sh === "1")));
    body.querySelectorAll("[data-takeback]").forEach((b) => (b.onclick = () => takeBack(+b.dataset.takeback)));
    body.querySelectorAll("[data-price]").forEach((inp) => (inp.onchange = () => {
      const x = SH().table[+inp.dataset.price]; if (!x) return;
      x.price = Math.max(5, Math.round(+inp.value || 5)); G.store(); paint();
    }));
  }
  $("showHall").addEventListener("click", (e) => {
    const b = e.target.closest("[data-booth]"); if (!b) return;
    open = b.dataset.booth; G.tone(520, 0, .06, "sine", .05);
    paint(); if (open === "table") liveShoppers();
    setTimeout(() => $("showBody").scrollIntoView({ behavior: "smooth", block: "nearest" }), 50);
  });

  new MutationObserver(() => { if (!$("showView").hidden) { simulate(false); paint(); liveShoppers(); } }).observe($("showView"), { attributes: true, attributeFilter: ["hidden"] });
  G.on("pictures", paint);
  setTimeout(() => simulate(false), 2500);
  setInterval(() => { if (!$("showView").hidden) paint(); else simulate(false); }, 60e3);

  window.CardShow = { paint, simulate, stock };
}
