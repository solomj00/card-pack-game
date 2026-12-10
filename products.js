// =====================================================================
//  products.js — Products in the Card shop.
//  Sealed products (bundles, tins, boxes), charms that boost your next
//  packs, and collector gear (sleeves, playmats, binders) that changes how
//  the game looks. Edit the lists below to change prices or add products.
// =====================================================================
{
  const G = window.CardGame;
  const $ = (id) => document.getElementById(id);
  const esc = G.esc, fmt = G.fmt;
  const S = () => G.save;

  // ---------- Sealed products ----------
  // packs / boxes / god = free tokens (used on the Open packs page); card = a guaranteed card of that rarity or better
  const SEALED = [
    { id: "bundle", name: "Booster Bundle", icon: "🎁", price: 220, color: "#3a7bff", gives: { packs: 6 }, text: "6 packs to open" },
    { id: "tin", name: "Collector Tin", icon: "🥫", price: 400, color: "#c9a227", gives: { packs: 4, card: "epic" }, text: "4 packs + a guaranteed Epic or better card" },
    { id: "elite", name: "Elite Box", icon: "🎒", price: 900, color: "#8b5cf6", gives: { packs: 9, card: "legendary", sleeve: "elite" }, text: "9 packs + a guaranteed Legendary card + Elite sleeves" },
    { id: "mega", name: "Mega Mystery Box", icon: "📦", price: 1600, color: "#ff2e7e", gives: { boxes: 2, godChance: .15 }, text: "2 boxes of 10 packs + a 15% chance at a God Pack" },
    { id: "premium", name: "Premium Collection", icon: "💎", price: 3500, color: "#1ec8ff", gives: { packs: 12, card: "exotic", shiny: true }, text: "12 packs + a guaranteed shiny Exotic or better card" },
  ];
  // ---------- Charms (each works on your next few packs) ----------
  const CHARMS = [
    { id: "luck", name: "Lucky Coin", icon: "🪙", price: 300, n: 5, text: "Doubles your luck for your next 5 packs (rarer cards more often)" },
    { id: "shiny", name: "Shiny Charm", icon: "✨", price: 500, n: 10, text: "Doubles your shiny chance for your next 10 packs" },
  ];
  // ---------- Collector gear (cosmetics) ----------
  const SLEEVES = [
    { id: "classic", name: "Classic", price: 0, a: "#1b1214", b: "#ffc929" },
    { id: "ocean", name: "Ocean", price: 150, a: "#0b3c6e", b: "#7af6ff" },
    { id: "ember", name: "Ember", price: 150, a: "#5c1408", b: "#ff8a3d" },
    { id: "forest", name: "Forest", price: 150, a: "#0e3b22", b: "#8dff9a" },
    { id: "galaxy", name: "Galaxy", price: 400, a: "#1d0f3a", b: "#ff9bf0" },
    { id: "gold", name: "Gold", price: 800, a: "#5a3d00", b: "#ffe38a" },
    { id: "elite", name: "Elite", price: null, a: "#2a0f4a", b: "#b38cff", note: "Comes in the Elite Box" },
  ];
  const MATS = [
    { id: "none", name: "Plain", price: 0, bg: "" },
    { id: "felt", name: "Green felt", price: 200, bg: "radial-gradient(ellipse at 50% 40%, #1f6b3f, #0c2a19 75%)" },
    { id: "night", name: "Night sky", price: 300, bg: "radial-gradient(circle at 20% 30%, #fff 0 1px, transparent 2px) 0 0/60px 60px, radial-gradient(circle at 70% 70%, #fff 0 1px, transparent 2px) 0 0/90px 90px, linear-gradient(180deg, #0b1030, #1d0f3a)" },
    { id: "lava", name: "Lava", price: 300, bg: "radial-gradient(ellipse at 50% 120%, #ff8a3d, #8a1d0a 45%, #2a0a06 80%)" },
    { id: "arena", name: "Arena", price: 500, bg: "repeating-conic-gradient(from 0deg at 50% 50%, rgba(255,255,255,.05) 0 10deg, transparent 10deg 20deg), radial-gradient(circle, #3a1a6b, #120a24 70%)" },
  ];
  const BINDERS = [
    { id: "leather", name: "Leather", price: 0, bg: "linear-gradient(90deg, #2a1f14, #3b2c1c 50%, #2a1f14)" },
    { id: "red", name: "Red", price: 150, bg: "linear-gradient(90deg, #5a0f1c, #8a1d2e 50%, #5a0f1c)" },
    { id: "blue", name: "Blue", price: 150, bg: "linear-gradient(90deg, #0f2a5a, #1d4a8a 50%, #0f2a5a)" },
    { id: "holo", name: "Holo", price: 600, bg: "linear-gradient(110deg, #7af6ff, #b38cff 25%, #ff9bf0 50%, #fff6c9 75%, #8dffd9)" },
  ];

  const P = () => { const s = S(); s.gear = s.gear || { owned: { sleeve: ["classic"], mat: ["none"], binder: ["leather"] }, on: { sleeve: "classic", mat: "none", binder: "leather" } }; return s.gear; };
  const LISTS = { sleeve: SLEEVES, mat: MATS, binder: BINDERS };

  // ---------- Wear your gear ----------
  function applyGear() {
    const g = P(), root = document.documentElement;
    const sl = SLEEVES.find((x) => x.id === g.on.sleeve) || SLEEVES[0];
    root.style.setProperty("--card-back", sl.a); root.style.setProperty("--sleeve-hi", sl.b);
    const mat = MATS.find((x) => x.id === g.on.mat) || MATS[0];
    if (mat.bg) root.style.setProperty("--playmat", mat.bg); else root.style.removeProperty("--playmat");
    root.classList.toggle("has-mat", !!mat.bg);
    const bd = BINDERS.find((x) => x.id === g.on.binder) || BINDERS[0];
    root.style.setProperty("--binder-cover", bd.bg);
  }

  // ---------- Buying ----------
  function pickCard(rarity) {
    const cards = G.cards; if (!cards.length) return null;
    const has = new Set(cards.map((c) => G.rank(c.rarity)));
    const r = G.resolveRank(G.rank(rarity), rarity, has);
    const pool = cards.filter((c) => G.rank(c.rarity) === r);
    return pool[Math.floor(Math.random() * pool.length)] || null;
  }
  function buySealed(p) {
    if (!G.spend(p.price)) { G.toast("Not enough coins."); return; }
    const s = S(), gv = p.gives; s.advent = s.advent || {};
    const got = [];
    if (gv.packs) { s.advent.packs = (s.advent.packs || 0) + gv.packs; got.push(`${gv.packs} free packs`); }
    if (gv.boxes) { s.advent.boxes = (s.advent.boxes || 0) + gv.boxes; got.push(`${gv.boxes} free boxes of 10`); }
    if (gv.godChance && Math.random() < gv.godChance) { s.advent.god = (s.advent.god || 0) + 1; got.push("🌟 a GOD PACK!"); }
    if (gv.sleeve && !P().owned.sleeve.includes(gv.sleeve)) { P().owned.sleeve.push(gv.sleeve); got.push("Elite sleeves"); }
    let card = null;
    if (gv.card) {
      card = pickCard(gv.card);
      if (card) {
        s.owned[card.id] = (s.owned[card.id] || 0) + 1; s.best = Math.max(s.best, G.rank(card.rarity));
        if (gv.shiny) { s.shiny = s.shiny || {}; s.shiny[card.id] = (s.shiny[card.id] || 0) + 1; card = { ...card, shiny: true }; }
        got.push(`${card.shiny ? "✦ shiny " : ""}${card.name}`);
      }
    }
    s.products = s.products || {}; s.products[p.id] = (s.products[p.id] || 0) + 1;
    G.store(); G.renderBinder(); G.emit("buy", { product: p.id });
    unbox(p, got, card);
    paint();
  }
  function unbox(p, got, card) {
    const box = document.createElement("div");
    box.className = "adv-prize unbox"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "You opened " + p.name);
    box.innerHTML = `<div class="adv-pop unbox-pop" style="--pc:${p.color}"><small>You opened</small><div class="unbox-ic">${p.icon}</div><b>${esc(p.name)}</b>
      ${card ? `<div class="price-card mini${card.shiny || G.rarityOf(card).shine ? " shine" : ""}">${G.cardHTML(card)}</div>` : ""}
      <ul class="unbox-list">${got.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
      <div class="actions">${got.some((x) => /pack|box|GOD/.test(x)) ? '<a class="btn" href="#play" data-x>Open my packs</a>' : ""}<button type="button" class="btn alt" data-x>Nice!</button></div></div>`;
    document.body.appendChild(box);
    const close = () => { box.classList.add("bye"); setTimeout(() => box.remove(), 200); };
    box.onclick = (e) => { if (e.target === box || e.target.closest("[data-x]")) close(); };
    if (card && card.shiny) setTimeout(() => G.shinyFx(card), 500); else G.celebrate(card ? G.rarityOf(card) : { hype: 2, glow: p.color });
  }
  function buyCharm(c) {
    if (!G.spend(c.price)) { G.toast("Not enough coins."); return; }
    const s = S(); s.charms = s.charms || {}; s.charms[c.id] = (s.charms[c.id] || 0) + c.n;
    G.store(); G.toast(`${c.icon} ${esc(c.name)} is working! It boosts your next ${c.n} packs.`); G.sfx.flip(); paint();
  }
  function gear(kind, id) {
    const item = LISTS[kind].find((x) => x.id === id), g = P(); if (!item) return;
    if (!g.owned[kind].includes(id)) {
      if (item.price == null) { G.toast(item.note || "You can't buy this one."); return; }
      if (!G.spend(item.price)) { G.toast("Not enough coins."); return; }
      g.owned[kind].push(id); G.toast(`You bought ${esc(item.name)}! It's on now.`); G.sfx.flip();
    }
    g.on[kind] = id; G.store(); applyGear(); paint();
  }

  // ---------- The products section ----------
  const swatch = (kind, x) => kind === "sleeve" ? `<span class="sw-back" style="--a:${x.a};--b:${x.b}"></span>`
    : kind === "mat" ? `<span class="sw-mat" style="background:${x.bg || "var(--panel)"}"></span>` : `<span class="sw-binder" style="background:${x.bg}"></span>`;
  function paint() {
    const el = $("productsPanel"); if (!el) return;
    const s = S(), ch = s.charms || {}, g = P(), coins = s.coins || 0;
    const gearRow = (kind, title) => `<h3>${title}</h3><div class="gear-row">${LISTS[kind].map((x) => {
      const own = g.owned[kind].includes(x.id), on = g.on[kind] === x.id;
      return `<button type="button" class="gear${on ? " on" : ""}${own ? " own" : ""}" data-gear="${kind}" data-id="${x.id}" ${!own && x.price == null ? "disabled" : ""}>
        ${swatch(kind, x)}<b>${esc(x.name)}</b><small>${on ? "✓ Using" : own ? "Use" : x.price == null ? esc(x.note) : x.price ? G.coinTag(x.price) : "Free"}</small></button>`;
    }).join("")}</div>`;
    el.innerHTML = `<div class="panel-head"><div><h2>Products 🛍️</h2><p>Sealed products, charms and collector gear. Free packs and boxes go to the top of the <b>Open packs</b> page.</p></div></div>
      <h3>Sealed products</h3>
      <div class="prod-row">${SEALED.map((p) => `<div class="prod" style="--pc:${p.color}">
        <div class="prod-box"><span>${p.icon}</span><b>${esc(p.name)}</b></div>
        <p>${esc(p.text)}</p>${s.products && s.products[p.id] ? `<small class="muted">Bought ${s.products[p.id]}×</small>` : ""}
        <button type="button" class="btn small" data-sealed="${p.id}" ${coins < p.price ? "disabled" : ""}>Buy · ${G.coinTag(p.price)}</button></div>`).join("")}</div>
      <h3>Charms</h3>
      <div class="prod-row charms">${CHARMS.map((c) => `<div class="prod charm">
        <div class="charm-ic">${c.icon}</div><b>${esc(c.name)}</b><p>${esc(c.text)}</p>
        ${ch[c.id] ? `<small class="charm-on">Active · ${ch[c.id]} pack${ch[c.id] === 1 ? "" : "s"} left</small>` : ""}
        <button type="button" class="btn small" data-charm="${c.id}" ${coins < c.price ? "disabled" : ""}>Buy · ${G.coinTag(c.price)}</button></div>`).join("")}</div>
      ${gearRow("sleeve", "Card sleeves <span class='muted'>(the back of your cards when you open packs)</span>")}
      ${gearRow("mat", "Playmats <span class='muted'>(behind your packs when you open them)</span>")}
      ${gearRow("binder", "Binders <span class='muted'>(Collection → Binder view)</span>")}`;
    el.querySelectorAll("[data-sealed]").forEach((b) => (b.onclick = () => buySealed(SEALED.find((p) => p.id === b.dataset.sealed))));
    el.querySelectorAll("[data-charm]").forEach((b) => (b.onclick = () => buyCharm(CHARMS.find((c) => c.id === b.dataset.charm))));
    el.querySelectorAll("[data-gear]").forEach((b) => (b.onclick = () => gear(b.dataset.gear, b.dataset.id)));
  }
  new MutationObserver(() => { if (!$("shopView").hidden) paint(); }).observe($("shopView"), { attributes: true, attributeFilter: ["hidden"] });
  ["pack", "box", "sell", "spin", "game", "buy"].forEach((ev) => G.on(ev, () => { if (!$("shopView").hidden) paint(); }));
  applyGear(); paint();

  window.CardProducts = { paint, applyGear };
}
