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
    { id: "tin", name: "Collector Tin", icon: "🥫", price: 450, color: "#c9a227", gives: { packs: 4, card: "epic", promo: "any" }, text: "4 packs + a guaranteed Epic or better card + a promo card" },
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

  // ---------- Your own products (made in the product maker, shared by every player here) ----------
  const MY_KEY = SET.saveKey + "-products";
  let myProducts = [];
  try { const l = JSON.parse(localStorage.getItem(MY_KEY)); if (Array.isArray(l)) myProducts = l; } catch (e) {}
  const saveMine = () => { try { localStorage.setItem(MY_KEY, JSON.stringify(myProducts)); } catch (e) { G.toast("Couldn't save: storage is full."); } };
  const allSealed = () => SEALED.concat(myProducts);
  const textOf = (gv) => [gv.packOf && (gv.packs || gv.boxes) ? `${(gv.packs || 0) + (gv.boxes || 0) * 10} ${gv.packOf} packs (built in)` : "",
    !gv.packOf && gv.packs && `${gv.packs} pack${gv.packs > 1 ? "s" : ""}`, !gv.packOf && gv.boxes && `${gv.boxes} box${gv.boxes > 1 ? "es" : ""} of 10`,
    gv.card && `a guaranteed ${gv.shiny ? "shiny " : ""}${G.RARITIES[gv.card] ? G.RARITIES[gv.card].label : gv.card} or better card`,
    gv.promo && (gv.promo === "any" ? "a promo card" : `the promo ${(G.byId(gv.promo) || { name: "card" }).name}`), gv.coins && `${fmt(gv.coins)} coins`, gv.godChance >= 1 ? "a God Pack" : gv.godChance ? `a ${Math.round(gv.godChance * 100)}% chance at a God Pack` : "",
    gv.sgodChance >= 1 ? "a Shiny God Pack" : gv.sgodChance ? `a ${Math.round(gv.sgodChance * 100)}% chance at a Shiny God Pack` : ""]
    .filter(Boolean).join(" + ") || "A surprise!";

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
    const cards = G.packCards; if (!cards.length) return null;
    const has = new Set(cards.map((c) => G.rank(c.rarity)));
    const r = G.resolveRank(G.rank(rarity), rarity, has);
    const pool = cards.filter((c) => G.rank(c.rarity) === r);
    return pool[Math.floor(Math.random() * pool.length)] || null;
  }
  // Which pack is built into a product: set in the product maker, or picked in the shop. None = free packs you open later.
  const packIn = (p) => { const s = S(), name = p.mine ? p.gives.packOf : (s.productPack || {})[p.id]; return name ? G.allPacks.find((x) => x.name === name) || null : null; };
  function buySealed(p) {
    if (!G.spend(p.price)) { G.toast("Not enough coins."); return; }
    const s = S(), gv = p.gives; s.advent = s.advent || {};
    const got = [], inside = packIn(p), built = inside ? (gv.packs || 0) + (gv.boxes || 0) * 10 : 0;
    if (built) got.push(`${built} ${inside.name} pack${built > 1 ? "s" : ""}`);
    else {
      if (gv.packs) { s.advent.packs = (s.advent.packs || 0) + gv.packs; got.push(`${gv.packs} free pack${gv.packs > 1 ? "s" : ""}`); }
      if (gv.boxes) { s.advent.boxes = (s.advent.boxes || 0) + gv.boxes; got.push(`${gv.boxes} free box${gv.boxes > 1 ? "es" : ""} of 10`); }
    }
    if (gv.godChance && Math.random() < gv.godChance) { s.advent.god = (s.advent.god || 0) + 1; got.push("🌟 a GOD PACK!"); }
    if (gv.sgodChance && Math.random() < gv.sgodChance) { s.advent.sgod = (s.advent.sgod || 0) + 1; got.push("✦ a SHINY GOD PACK!"); }
    if (gv.coins) { G.earn(gv.coins); got.push(`${fmt(gv.coins)} coins`); }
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
    // Promo card: a chosen one, or a random promo
    let promo = null;
    if (gv.promo) {
      const all = G.promos, pick = gv.promo !== "any" ? all.find((c) => String(c.id) === String(gv.promo)) : null;
      promo = pick || all[Math.floor(Math.random() * all.length)] || null;
      if (promo) { s.owned[promo.id] = (s.owned[promo.id] || 0) + 1; s.best = Math.max(s.best, G.rank(promo.rarity)); got.push(`★ promo ${promo.name}`); }
    }
    if (!card && promo) card = promo;
    s.products = s.products || {}; s.products[p.id] = (s.products[p.id] || 0) + 1;
    G.store(); G.renderBinder(); G.emit("buy", { product: p.id });
    unbox(p, got, card, built ? { pack: inside, n: built } : null);
    paint();
  }
  // "Packs inside" picker on each product that has packs
  function packPick(p) {
    const gv = p.gives, n = (gv.packs || 0) + (gv.boxes || 0) * 10;
    if (!n) return "";
    if (p.mine) { const pk = packIn(p); return pk ? `<small class="pack-in">🎴 ${n} ${esc(pk.name)} packs built in</small>` : ""; }
    const cur = (S().productPack || {})[p.id] || "";
    return `<label class="pack-in">Packs inside <select data-ppack="${p.id}"><option value="">Free packs (open later)</option>${G.allPacks.map((x) => `<option value="${esc(x.name)}"${x.name === cur ? " selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>`;
  }
  // ---------- The unboxing show ----------
  const iconFor = (x) => /promo/.test(x) ? "🏅" : /SHINY GOD/.test(x) ? "✦" : /GOD/.test(x) ? "🌟" : /box/.test(x) ? "📦" : /pack/.test(x) ? "🎴" : /coin/.test(x) ? "🪙" : /sleeve/i.test(x) ? "🃏" : "⭐";
  function unbox(p, got, card, rip) {
    const calm = G.calm, wait = (ms) => new Promise((r) => setTimeout(r, calm ? 0 : ms));
    const el = document.createElement("div");
    el.className = "ubx"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Opening " + p.name);
    el.style.setProperty("--pc", p.color || "#ff2e7e");
    el.innerHTML = `<div class="ubx-rays" aria-hidden="true"></div>
      <div class="ubx-box" aria-hidden="true"><div class="ubx-lid"><i></i></div><div class="ubx-body"><span>${p.icon}</span><b>${esc(p.name)}</b></div><div class="ubx-glow"></div></div>
      <div class="ubx-items">${got.map((x, i) => `<div class="ubx-item" style="--i:${i};--x:${(i - (got.length - 1) / 2) * 110}px"><span>${iconFor(x)}</span><small>${esc(x)}</small></div>`).join("")}</div>
      ${card ? `<div class="ubx-card"><div class="mini${card.shiny || G.rarityOf(card).shine ? " shine" : ""}">${G.cardHTML(card)}</div></div>` : ""}
      <div class="ubx-foot"><b>${esc(p.name)}</b>
        <div class="actions">${rip ? `<button type="button" class="btn" data-x data-rip>🎴 Rip open all ${rip.n} packs!</button>`
          : got.some((x) => /pack|box|GOD/.test(x)) ? '<a class="btn" href="#play" data-x>Open my packs</a>' : `<button type="button" class="btn alt" data-x>Nice!</button>`}</div>
        <p class="bx-skip">Tap to skip</p></div>`;
    document.body.appendChild(el); document.body.classList.add("bx-lock");
    let skip = false;
    const close = () => { el.classList.add("bye"); document.body.classList.remove("bx-lock"); setTimeout(() => el.remove(), 250); };
    el.onclick = (e) => {
      if (e.target.closest("[data-rip]")) { close(); setTimeout(() => G.openBox(rip.pack, rip.n, { free: true, label: p.name }), 260); return; }
      if (e.target.closest("[data-x]")) { close(); return; } if (!el.classList.contains("done")) { skip = true; finish(); } };
    const finish = () => { el.classList.add("in", "shake3", "burst", "out", "done"); el.querySelector(".bx-skip").textContent = ""; };
    (async () => {
      requestAnimationFrame(() => el.classList.add("in"));
      G.tone(110, 0, .25, "sine", .18);
      await wait(650); if (skip) return;
      for (let k = 1; k <= 3 && !skip; k++) { el.classList.remove("shake1", "shake2", "shake3"); void el.offsetWidth; el.classList.add("shake" + k); G.sfx.shake(); await wait(380); }
      if (skip) return;
      el.classList.add("burst"); G.sfx.tear(); G.flash();
      await wait(450); if (skip) return;
      el.classList.add("out");
      got.forEach((x, i) => setTimeout(() => { if (!skip) G.tone(700 + i * 120, 0, .12, "triangle", .06); }, calm ? 0 : i * 160));
      await wait(got.length * 160 + 400); if (skip) return;
      finish();
      if (card && card.shiny) G.shinyFx(card); else G.celebrate(card ? G.rarityOf(card) : { hype: got.some((x) => /GOD/.test(x)) ? 3 : 2, glow: p.color });
    })();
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
      ${makerHTML()}
      <h3>Sealed products</h3>
      <div class="prod-row">${allSealed().map((p) => `<div class="prod${p.mine ? " mine" : ""}" style="--pc:${p.color}">${p.mine ? '<span class="yours">Yours</span>' : ""}
        <div class="prod-box"><span>${p.icon}</span><b>${esc(p.name)}</b></div>
        <p>${esc(p.text)}</p>${packPick(p)}${s.products && s.products[p.id] ? `<small class="muted">Bought ${s.products[p.id]}×</small>` : ""}
        <button type="button" class="btn small" data-sealed="${p.id}" ${coins < p.price ? "disabled" : ""}>${p.price ? "Buy · " + G.coinTag(p.price) : "Open · Free"}</button>
        ${p.mine && !G.playerMode ? `<div class="prod-own"><button type="button" class="linkish" data-editp="${p.id}">Edit</button><button type="button" class="linkish" data-delp="${p.id}">Delete</button></div>` : ""}</div>`).join("")}</div>
      <h3>Charms</h3>
      <div class="prod-row charms">${CHARMS.map((c) => `<div class="prod charm">
        <div class="charm-ic">${c.icon}</div><b>${esc(c.name)}</b><p>${esc(c.text)}</p>
        ${ch[c.id] ? `<small class="charm-on">Active · ${ch[c.id]} pack${ch[c.id] === 1 ? "" : "s"} left</small>` : ""}
        <button type="button" class="btn small" data-charm="${c.id}" ${coins < c.price ? "disabled" : ""}>Buy · ${G.coinTag(c.price)}</button></div>`).join("")}</div>
      ${gearRow("sleeve", "Card sleeves <span class='muted'>(the back of your cards when you open packs)</span>")}
      ${gearRow("mat", "Playmats <span class='muted'>(behind your packs when you open them)</span>")}
      ${gearRow("binder", "Binders <span class='muted'>(Collection → Binder view)</span>")}`;
    el.querySelectorAll("[data-ppack]").forEach((sel) => (sel.onchange = () => {
      const s = S(); s.productPack = s.productPack || {};
      if (sel.value) s.productPack[sel.dataset.ppack] = sel.value; else delete s.productPack[sel.dataset.ppack];
      G.store(); }));
    el.querySelectorAll("[data-sealed]").forEach((b) => (b.onclick = () => buySealed(allSealed().find((p) => p.id === b.dataset.sealed))));
    el.querySelectorAll("[data-editp]").forEach((b) => (b.onclick = () => { draft = { ...myProducts.find((p) => p.id === b.dataset.editp) }; draft.gives = { ...draft.gives }; paint(); $("pmName").focus(); }));
    el.querySelectorAll("[data-delp]").forEach((b) => (b.onclick = () => {
      if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "Tap again to delete"; return; }
      myProducts = myProducts.filter((p) => p.id !== b.dataset.delp); saveMine(); paint(); }));
    wireMaker();
    el.querySelectorAll("[data-charm]").forEach((b) => (b.onclick = () => buyCharm(CHARMS.find((c) => c.id === b.dataset.charm))));
    el.querySelectorAll("[data-gear]").forEach((b) => (b.onclick = () => gear(b.dataset.gear, b.dataset.id)));
  }
  // ---------- The product maker ----------
  const ICONS = ["🎁", "📦", "🥫", "🎒", "💎", "🧰", "🗃️", "👑", "🐉", "🔥", "❄️", "⚡", "🌈", "⭐", "🎄", "🍀", "🏆", "🪄"];
  const COLORS = ["#ff2e7e", "#3a7bff", "#22b07d", "#ff8a3d", "#8b5cf6", "#c9a227", "#1ec8ff", "#e0446a", "#2a2f45"];
  const blank = () => ({ id: "", name: "", icon: "🎁", color: "#ff2e7e", price: 500, gives: { packs: 5, boxes: 0, card: "", shiny: false, coins: 0, godChance: 0, sgodChance: 0 } });
  let draft = null, makerOpen = false;
  function makerHTML() {
    if (G.playerMode) return "";
    if (!makerOpen && !draft) return `<div class="pm-open"><button type="button" class="btn" id="pmStart">🛠️ Make your own product</button><span class="muted small">Design a box, tin or bundle and choose what's inside.</span></div>`;
    const d = draft || (draft = blank()), gv = d.gives, R = Object.keys(G.RARITIES);
    const pick = (key, list, cur, fmtL) => list.map((v) => `<button type="button" class="chip" data-pm="${key}" data-v="${esc(String(v))}" aria-pressed="${String(cur) === String(v)}">${fmtL(v)}</button>`).join("");
    return `<div class="pm">
      <div class="pm-preview"><div class="prod" style="--pc:${d.color}"><div class="prod-box"><span>${d.icon}</span><b>${esc(d.name || "Your product")}</b></div>
        <p>${esc(textOf(gv))}</p><span class="btn small" aria-hidden="true">${d.price ? "Buy · " + G.coinTag(d.price) : "Open · Free"}</span></div></div>
      <div class="pm-form">
        <h3>${d.id ? "Edit your product" : "Make your own product"}</h3>
        <label class="pm-field">Name <input id="pmName" maxlength="28" value="${esc(d.name)}" placeholder="Dragon Treasure Chest"></label>
        <div class="pm-field">Icon<div class="sw-row">${ICONS.map((i) => `<button type="button" class="ic" data-pm="icon" data-v="${i}" aria-pressed="${d.icon === i}">${i}</button>`).join("")}</div></div>
        <div class="pm-field">Color<div class="sw-row">${COLORS.map((c) => `<button type="button" class="sw" data-pm="color" data-v="${c}" style="--sw:${c}" aria-pressed="${d.color === c}" aria-label="Color ${c}"></button>`).join("")}</div></div>
        <label class="pm-field">Price <input type="number" id="pmPrice" min="0" step="10" value="${d.price}"></label>
        <h4>What's inside</h4>
        <div class="pm-field">Packs<div class="chips">${pick("packs", [0, 1, 3, 5, 8, 10, 15, 20], gv.packs || 0, (v) => v)}</div></div>
        <div class="pm-field">Boxes of 10<div class="chips">${pick("boxes", [0, 1, 2, 3, 5], gv.boxes || 0, (v) => v)}</div></div>
        ${gv.packs || gv.boxes ? `<div class="pm-field">Which pack is inside?<div class="chips">${pick("packOf", ["", ...G.allPacks.map((x) => x.name)], gv.packOf || "", (v) => (v ? "🎴 " + esc(v) : "Free packs (open later)"))}</div>
          <small class="hint">Pick a pack and they're built in: all ${(gv.packs || 0) + (gv.boxes || 0) * 10} rip open right after the box.</small></div>` : ""}
        <div class="pm-field">Guaranteed card<div class="chips">${pick("card", ["", ...R.slice(1)], gv.card || "", (v) => (v ? G.RARITIES[v].label + "+" : "None"))}</div></div>
        ${gv.card ? `<div class="pm-field">Make it shiny?<div class="chips">${pick("shiny", ["false", "true"], String(!!gv.shiny), (v) => (v === "true" ? "✦ Shiny" : "Normal"))}</div></div>` : ""}
        ${G.promos.length ? `<div class="pm-field">★ Promo card<div class="chips">${pick("promo", ["", "any", ...G.promos.map((c) => String(c.id))], gv.promo || "", (v) => (!v ? "None" : v === "any" ? "Random promo" : esc((G.byId(v) || {}).name || v)))}</div></div>`
          : `<p class="muted small">Tip: mark a card as a ★ Promo in Make cards to put promos in your products.</p>`}
        <div class="pm-field">Coins inside<div class="chips">${pick("coins", [0, 500, 1000, 5000, 10000, 50000], gv.coins || 0, (v) => (v ? fmt(v) : "None"))}</div></div>
        <div class="pm-field">🌟 God Pack chance<div class="chips">${pick("godChance", [0, .05, .15, .5, 1], gv.godChance || 0, (v) => (v >= 1 ? "Always" : v ? Math.round(v * 100) + "%" : "None"))}</div></div>
        <div class="pm-field">✦ Shiny God Pack chance<div class="chips">${pick("sgodChance", [0, .05, .15, .5, 1], gv.sgodChance || 0, (v) => (v >= 1 ? "Always" : v ? Math.round(v * 100) + "%" : "None"))}</div></div>
        <div class="actions"><button type="button" class="btn" id="pmSave">${d.id ? "Save changes" : "Add to the shop"}</button><button type="button" class="btn alt" id="pmCancel">Cancel</button></div>
      </div></div>`;
  }
  function wireMaker() {
    const el = $("productsPanel");
    if ($("pmStart")) $("pmStart").onclick = () => { makerOpen = true; draft = blank(); paint(); $("pmName").focus(); };
    if (!draft) return;
    const keep = () => { draft.name = $("pmName").value.trim(); draft.price = Math.max(0, Math.round(+$("pmPrice").value || 0)); };
    $("pmName").oninput = () => { keep(); el.querySelector(".pm-preview .prod-box b").textContent = draft.name || "Your product"; };
    $("pmPrice").oninput = () => { keep(); el.querySelector(".pm-preview .btn").innerHTML = draft.price ? "Buy · " + G.coinTag(draft.price) : "Open · Free"; };
    el.querySelectorAll("[data-pm]").forEach((b) => (b.onclick = () => {
      keep(); const k = b.dataset.pm, v = b.dataset.v;
      if (k === "icon" || k === "color") draft[k] = v;
      else if (k === "card") { draft.gives.card = v; if (!v) draft.gives.shiny = false; }
      else if (k === "shiny") draft.gives.shiny = v === "true";
      else if (k === "promo" || k === "packOf") draft.gives[k] = v;
      else draft.gives[k] = +v;
      paint();
    }));
    $("pmCancel").onclick = () => { draft = null; makerOpen = false; paint(); };
    $("pmSave").onclick = () => {
      keep();
      if (!draft.name) { G.toast("Give your product a name first."); $("pmName").focus(); return; }
      const gv = draft.gives;
      if (!gv.packs && !gv.boxes && !gv.card && !gv.promo && !gv.coins && !gv.godChance && !gv.sgodChance) { G.toast("Put something inside your product first!"); return; }
      const p = { ...draft, mine: true, text: textOf(gv) };
      if (draft.id) myProducts = myProducts.map((x) => (x.id === draft.id ? p : x));
      else { p.id = "my-" + Date.now().toString(36); myProducts.push(p); }
      saveMine(); G.toast(`${p.icon} ${esc(p.name)} is in the shop!`); G.sfx.flip();
      draft = null; makerOpen = false; paint();
    };
  }

  new MutationObserver(() => { if (!$("shopView").hidden) paint(); }).observe($("shopView"), { attributes: true, attributeFilter: ["hidden"] });
  ["pack", "box", "sell", "spin", "game", "buy"].forEach((ev) => G.on(ev, () => { if (!$("shopView").hidden) paint(); }));
  applyGear(); paint();

  window.CardProducts = { paint, applyGear };
}
