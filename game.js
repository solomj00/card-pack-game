// =====================================================================
//  game.js — the game engine. You don't need to edit this to add cards;
//  everything you'd normally change lives in cards.js.
// =====================================================================
{
  const $ = (id) => document.getElementById(id);
  const RARITY_KEYS = Object.keys(RARITIES);          // in order, lowest first
  // Turn an old or unknown rarity name into one from RARITIES (see RARITY_RENAMES in cards.js)
  const RENAMES = typeof RARITY_RENAMES !== "undefined" ? RARITY_RENAMES : {};
  const norm = (k) => (RARITIES[k] ? k : RARITIES[RENAMES[k]] ? RENAMES[k] : RARITY_KEYS[0]);
  const rank = (key) => RARITY_KEYS.indexOf(norm(key));
  // "Hits" are Epic and better (the third rarity onwards)
  const HIT_RANK = Math.min(2, RARITY_KEYS.length - 1);
  const rarityOf = (card) => RARITIES[norm(card.rarity)];
  // Animation speed: "normal", "fast" or "instant" (skips the reveal)
  let speed = "normal";
  try { speed = localStorage.getItem((typeof SET !== "undefined" ? SET.saveKey : "") + "-speed") || "normal"; } catch (e) {}
  document.documentElement.dataset.speed = speed;
  const wait = (ms) => new Promise((r) => setTimeout(r, speed === "fast" ? ms * 0.35 : ms));
  // A tiny event system so extras.js can react to what happens (quests, XP, achievements)
  const listeners = {};
  const on = (ev, fn) => (listeners[ev] = listeners[ev] || []).push(fn);
  const emit = (ev, data) => (listeners[ev] || []).forEach((fn) => { try { fn(data); } catch (e) { console.error(e); } });
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Ready-made packs from cards.js (can be an empty list). Very old cards.js files
  // had a single PACK instead: still support that.
  const PACK_LIST = (typeof PACKS !== "undefined") ? PACKS
    : (typeof PACK !== "undefined" && PACK.length) ? [{ name: (SET.packName || "BOOSTER"), color: (SET.packColor || "#ffc929"), slots: PACK }]
    : [];

  // Players (profiles) on this computer. Cards, packs and pictures are shared by everyone;
  // each player has their own save (coins, collection, rewards). The first player uses the
  // original save, so nobody loses progress.
  const PROFILES_KEY = SET.saveKey + "-profiles";
  let profiles = { list: [{ id: "p1" }], current: "p1" };
  try { const pr = JSON.parse(localStorage.getItem(PROFILES_KEY)); if (pr && Array.isArray(pr.list) && pr.list.length) profiles = pr; } catch (e) {}
  if (!profiles.list.some((p) => p.id === profiles.current)) profiles.current = profiles.list[0].id;
  const saveKeyFor = (id) => (id === "p1" ? SET.saveKey : SET.saveKey + "@" + id);
  const SAVE_KEY = saveKeyFor(profiles.current);

  // Maker mode: the person who makes the set. Everyone else plays with the published set.
  // Turn it on once with a link ending in ?maker (turn it off with ?player).
  (() => { try {
    const q = location.search;
    if (/[?&]maker\b/.test(q)) localStorage.setItem(SET.saveKey + "-maker", "on");
    if (/[?&]player\b/.test(q)) localStorage.removeItem(SET.saveKey + "-maker");
  } catch (e) {} })();
  const publishedCount = typeof PUBLISHED !== "undefined" ? PUBLISHED.cards.length : 0;
  const isMaker = (() => { try { return localStorage.getItem(SET.saveKey + "-maker") === "on"; } catch (e) { return false; } })();
  const playerMode = publishedCount > 0 && !isMaker;
  document.documentElement.classList.toggle("player-mode", playerMode);
  document.documentElement.classList.toggle("maker-mode", isMaker);

  // Packs made in the Build-a-pack workshop (saved in this browser)
  // =================== Picture storage ===================
  // Pictures are big, and the browser's normal storage only holds about 5 MB, so pictures
  // live in IndexedDB (usually hundreds of MB). The card lists keep a small "idb:..." note
  // in their place. While the page runs, each picture is a blob: address in memory.
  const IMG = { db: null, url: {}, key: {} };          // url[key] = blob address, key[address] = key
  const openDB = () => new Promise((ok, bad) => {
    if (IMG.db) return ok(IMG.db);
    if (!window.indexedDB) return bad(new Error("no IndexedDB"));
    const r = indexedDB.open(SET.saveKey + "-pictures", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("img");
    r.onsuccess = () => ok((IMG.db = r.result));
    r.onerror = () => bad(r.error);
  });
  const tx = (mode, fn) => openDB().then((db) => new Promise((ok, bad) => {
    const t = db.transaction("img", mode), out = fn(t.objectStore("img"));
    t.oncomplete = () => ok(out && out.result); t.onerror = () => bad(t.error); t.onabort = () => bad(t.error);
  }));
  const toBlob = (d) => { const [h, b64] = d.split(","), bin = atob(b64), a = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type: (h.match(/data:(.*?);/) || [])[1] || "image/jpeg" }); };
  const remember = (key, blob) => {
    if (IMG.url[key]) { delete IMG.key[IMG.url[key]]; URL.revokeObjectURL(IMG.url[key]); }
    const u = URL.createObjectURL(blob); IMG.url[key] = u; IMG.key[u] = key; return u;
  };
  // Put a picture away and get back the small note to save in its place
  async function stashPic(key, src) {
    if (!src) return "";
    if (src.startsWith("idb:")) return src;
    if (src.startsWith("blob:")) return IMG.key[src] ? "idb:" + IMG.key[src] : src;
    if (!src.startsWith("data:")) return src;                       // e.g. "images/x.png"
    const blob = toBlob(src);
    await tx("readwrite", (s) => s.put(blob, key));
    remember(key, blob);
    return "idb:" + key;
  }
  const liveSrc = (src) => (src && src.startsWith("idb:") ? IMG.url[src.slice(4)] || "" : src || "");
  // Save the card list: pictures to IndexedDB, everything else to normal storage
  async function persistCards() {
    const out = [];
    for (const c of myCards) {
      const ref = await stashPic("card:" + c.id, c.image || c._img);
      if (ref.startsWith("idb:") && liveSrc(ref)) { c.image = liveSrc(ref); delete c._img; }
      const { custom, _img, ...rest } = c; out.push({ ...rest, image: ref });
    }
    localStorage.setItem(SET.saveKey + "-cards", JSON.stringify(out));
    const keep = new Set(myCards.map((c) => "card:" + c.id));
    const gone = Object.keys(IMG.url).filter((k) => k.startsWith("card:") && !keep.has(k));
    if (gone.length) await tx("readwrite", (s) => gone.forEach((k) => s.delete(k)));
  }
  async function persistPacks() {
    const out = [];
    for (const p of myPacks) {
      const ref = await stashPic("pack:" + p.id, p.coverImg || p._img);
      if (ref.startsWith("idb:") && liveSrc(ref)) { p.coverImg = liveSrc(ref); delete p._img; }
      const { _img, ...rest } = p; out.push({ ...rest, coverImg: ref });
    }
    localStorage.setItem(SET.saveKey + "-packs", JSON.stringify(out));
  }
  const storageFail = (e) => { console.error(e); toast("Couldn't save the picture. Your browser may be in private mode or out of space."); };

  let myPacks = [];
  try { const p = JSON.parse(localStorage.getItem(SET.saveKey + "-packs")); if (Array.isArray(p) && !playerMode) myPacks = p; } catch (e) {}
  const fixSlots = (list) => list.forEach((p) => (p.slots || []).forEach((s) => { s.min = norm(s.min); }));
  fixSlots(PACK_LIST);
  if (myPacks.some((p) => (p.slots || []).some((s) => !RARITIES[s.min]))) {
    fixSlots(myPacks);
    try { localStorage.setItem(SET.saveKey + "-packs", JSON.stringify(myPacks)); } catch (e) {}
  }
  // A new limited-time pack every day, made from your own cards
  const dayKey = (t = Date.now()) => { const d = new Date(t); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
  const seeded = (seed) => () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
  const SPECIAL_NAMES = ["Midnight Surge", "Golden Hour", "Star Shower", "Lucky Strike", "Neon Rush", "Crystal Storm", "Ember Night", "Tidal Wave", "Thunder Day"];
  const SPECIAL_COLORS = [["#1b1033", "#ffcf33"], ["#0b2a3a", "#7af6ff"], ["#2b0b2e", "#ff4fd8"], ["#102a12", "#8dff9a"], ["#2e140b", "#ff8a3d"]];
  let specialCache = null;
  function specialPack() {
    const cards = live(); if (cards.length < 4) return null;
    const day = dayKey(), sig = day + ":" + cards.length;
    if (specialCache && specialCache.sig === sig) return specialCache.pack;
    const r = seeded(day * 7 + 13), pool = cards.slice().sort(() => r() - .5).slice(0, Math.min(12, Math.max(4, Math.ceil(cards.length / 2))));
    const [c1, c2] = SPECIAL_COLORS[Math.floor(r() * SPECIAL_COLORS.length)];
    const pack = { id: "today-" + day, limited: true, name: SPECIAL_NAMES[Math.floor(r() * SPECIAL_NAMES.length)], color: c1, color2: c2,
      pattern: "stars", finish: "holo", coverMode: "auto", luck: 2.5, cards: pool.map((c) => c.id),
      slots: [{ min: "common" }, { min: "common" }, { min: "rare" }, { min: "rare" }, { min: "epic" }],
      about: "Today only · 2.5× luck · 1 epic or better" };
    fixSlots([pack]);
    specialCache = { sig, pack };
    return pack;
  }
  const allPacks = () => { const sp = specialPack(), mine = new Set(myPacks.map((p) => String(p.id || p.name)));
    return PACK_LIST.filter((p) => !mine.has(String(p.id || p.name))).concat(myPacks, sp ? [sp] : []); };
  const endOfDay = () => { const d = new Date(); d.setHours(24, 0, 0, 0); return d.getTime(); };

  // Give every card an id (its position in the list)
  CARDS.forEach((card, i) => { if (card.id == null) card.id = i; card.rarity = norm(card.rarity); });   // published cards keep their own ids

  // Cards made on the "Make cards" tab (saved in this browser). Their ids start with "c".
  let myCards = [];
  try { const c = JSON.parse(localStorage.getItem(SET.saveKey + "-cards")); if (Array.isArray(c) && !playerMode) myCards = c; } catch (e) {}
  const BUILT_IN = CARDS.length;
  if (myCards.some((c) => !RARITIES[c.rarity])) {
    myCards.forEach((c) => { c.rarity = norm(c.rarity); });
    try { localStorage.setItem(SET.saveKey + "-cards", JSON.stringify(myCards)); } catch (e) {}
  }
  // Until the pictures load, keep each "idb:" note aside so nothing tries to show it as a picture
  myCards.forEach((c) => { if ((c.image || "").startsWith("idb:")) { c._img = c.image; c.image = ""; } });
  myPacks.forEach((p) => { if ((p.coverImg || "").startsWith("idb:")) { p._img = p.coverImg; p.coverImg = ""; } });
  // The maker's own copy of a published card replaces the published one (no doubles)
  const BASE = CARDS.slice();
  const syncCards = () => {
    const mine = new Set(myCards.map((c) => String(c.id)));
    CARDS.length = 0; BASE.forEach((c) => { if (!mine.has(String(c.id))) CARDS.push(c); });
    myCards.forEach((c) => { c.custom = true; CARDS.push(c); });
  };
  syncCards();
  // Load saved pictures, then move any pictures still kept in normal storage over to IndexedDB
  const picsReady = (async () => {
    try {
      const keys = await tx("readonly", (s) => s.getAllKeys()), blobs = await tx("readonly", (s) => s.getAll());
      (keys || []).forEach((k, i) => remember(k, blobs[i]));
      myCards.forEach((c) => { if (c._img) { c.image = liveSrc(c._img); if (c.image) delete c._img; } });
      myPacks.forEach((p) => { if (p._img) { p.coverImg = liveSrc(p._img); if (p.coverImg) delete p._img; } });
      const inline = myCards.some((c) => (c.image || "").startsWith("data:")) || myPacks.some((p) => (p.coverImg || "").startsWith("data:"));
      if (inline) { await persistCards(); await persistPacks(); }
      try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
    } catch (e) { console.error("Picture storage unavailable", e); }
    emit("pictures");
  })();
  // Players can switch the sample cards from cards.js off and play with only their own
  let useSamples = true;
  try { useSamples = localStorage.getItem(SET.saveKey + "-samples") !== "off"; } catch (e) {}
  const live = () => CARDS.filter((c) => c.custom || useSamples);
  const byId = (id) => CARDS.find((c) => String(c.id) === String(id));

  // Make text safe to put into the page
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));

  // ---------- Saving ----------
  let save = { packs: 0, owned: {}, best: -1 };
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && s.owned) save = s; } catch (e) {}
  save.hits = Array.isArray(save.hits) ? save.hits : [];
  // A new built-in set (SET.version changed): old pulls of built-in cards no longer match, so clear
  // them. Cards made on the "Make cards" tab (ids starting with "c") are kept.
  if ((save.setVersion || 1) !== (SET.version || 1)) {
    const keep = (id) => String(id)[0] === "c";
    Object.keys(save.owned).forEach((id) => { if (!keep(id)) delete save.owned[id]; });
    save.hits = save.hits.filter((h) => keep(h.id));
    save.counts = {}; save.best = -1; save.packs = 0;
    save.setVersion = SET.version || 1;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
  }
  save.counts = save.counts && typeof save.counts === "object" ? save.counts : {};
  // Coins (see COINS in cards.js). null = coins are switched off and packs are free.
  const CO = typeof COINS !== "undefined" && COINS.enabled !== false ? COINS : null;
  if (CO && typeof save.coins !== "number") { save.coins = CO.start || 0; save.lastFree = 0; save.earned = 0; save.spent = 0; }
  // The rarity list changed since this save was made: move pull counts to the new names
  // and work out the best pull again from the cards you own.
  if (save.rarities !== RARITY_KEYS.join()) {
    const counts = {};
    Object.entries(save.counts).forEach(([k, n]) => { counts[norm(k)] = (counts[norm(k)] || 0) + n; });
    save.counts = counts;
    save.best = Math.max(-1, ...Object.keys(save.owned).map((id) => byId(id)).filter(Boolean).map((c) => rank(c.rarity)));
    save.rarities = RARITY_KEYS.join();
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
  }
  const store = () => {
    if (typeof ensure === "function") ensure();
    if (save.shiny) for (const id in save.shiny) { save.shiny[id] = Math.min(save.shiny[id], save.owned[id] || 0); if (!save.shiny[id]) delete save.shiny[id]; }
    if (save.grades) for (const id in save.grades) if (!save.owned[id]) delete save.grades[id];
    if (save.shinyGrades) for (const id in save.shinyGrades) if (!save.shiny || !save.shiny[id]) delete save.shinyGrades[id];
    if (save.fav) save.fav = save.fav.filter((id) => save.owned[id]);
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
  };

  // ---------- Apply set settings ----------
  document.title = SET.name;
  $("setName").textContent = SET.name;
  $("heroTitle").textContent = SET.name;
  document.documentElement.style.setProperty("--card-back", SET.cardBack);

  // =================== Sound (made in code, no files needed) ===================
  let soundOn = true;
  try { soundOn = localStorage.getItem(SET.saveKey + "-sound") !== "off"; } catch (e) {}
  let ac = null;
  const audio = () => { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } return ac; };
  function tone(freq, start = 0, dur = 0.15, type = "triangle", vol = 0.15) {
    const a = soundOn && audio(); if (!a) return;
    const t = a.currentTime + start, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur = 0.3, vol = 0.2) {
    const a = soundOn && audio(); if (!a) return;
    const buf = a.createBuffer(1, a.sampleRate * dur, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    f.type = "highpass"; f.frequency.value = 1800; g.gain.value = vol;
    src.buffer = buf; src.connect(f).connect(g).connect(a.destination); src.start();
  }
  const sfx = {
    shake: () => [0, .09, .18, .27].forEach((t) => tone(140, t, .08, "square", .05)),
    tear:  () => noise(.35, .25),
    flip:  () => { tone(520, 0, .07); tone(780, .04, .07); },
    charge: () => { for (let i = 0; i < 6; i++) tone(300 + i * 70, i * .1, .1, "sine", .08); },
    hype: (h) => {
      const notes = [[], [659, 784], [523, 659, 784, 1047], [523, 659, 784, 1047, 1319, 1568]][h] || [];
      notes.forEach((f, i) => tone(f, i * .08, .35, "triangle", .14));
      if (h >= 3) [523, 659, 784].forEach((f) => tone(f, .5, 1.2, "sine", .07));
    },
  };
  const paintSound = () => {
    const b = $("sound");
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/>${soundOn
      ? '<path d="M16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'
      : '<path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'}</svg><span class="lbl-long">Sound: ${soundOn ? "on" : "off"}</span>`;
    b.setAttribute("aria-pressed", soundOn); b.setAttribute("aria-label", "Sound " + (soundOn ? "on" : "off"));
  };
  $("sound").onclick = () => { soundOn = !soundOn; try { localStorage.setItem(SET.saveKey + "-sound", soundOn ? "on" : "off"); } catch (e) {} paintSound(); };
  paintSound();

  // =================== Confetti ===================
  const cv = $("confetti"), cx = cv.getContext("2d");
  let bits = [], running = false;
  function confetti(count, colors) {
    if (calm) return;
    cv.width = innerWidth * devicePixelRatio; cv.height = innerHeight * devicePixelRatio;
    for (let i = 0; i < count; i++) bits.push({
      x: innerWidth / 2 + (Math.random() - .5) * 120, y: innerHeight * .45,
      vx: (Math.random() - .5) * 16, vy: -Math.random() * 16 - 6, r: Math.random() * 6.3, vr: (Math.random() - .5) * .4,
      w: 6 + Math.random() * 6, h: 10 + Math.random() * 8, c: colors[i % colors.length], life: 0,
    });
    if (!running) { running = true; requestAnimationFrame(tick); }
  }
  function tick() {
    const s = devicePixelRatio; cx.clearRect(0, 0, cv.width, cv.height);
    bits = bits.filter((b) => b.y < innerHeight + 40 && b.life < 260);
    for (const b of bits) {
      b.life++; b.vy += .45; b.vx *= .985; b.x += b.vx; b.y += b.vy; b.r += b.vr;
      cx.save(); cx.translate(b.x * s, b.y * s); cx.rotate(b.r); cx.scale(1, Math.cos(b.life * .2));
      cx.fillStyle = b.c; cx.fillRect(-b.w * s / 2, -b.h * s / 2, b.w * s, b.h * s); cx.restore();
    }
    if (bits.length) requestAnimationFrame(tick); else { running = false; cx.clearRect(0, 0, cv.width, cv.height); }
  }
  function flash() { if (calm) return; const f = document.createElement("div"); f.className = "flash"; document.body.append(f); setTimeout(() => f.remove(), 800); }

  // =================== Drawing a card ===================
  const cardNo = (card) => { const l = live(), i = l.findIndex((c) => String(c.id) === String(card.id)); return i < 0 ? "" : `#${String(i + 1).padStart(3, "0")}/${String(l.length).padStart(3, "0")}`; };
  function cardHTML(card, hidden) {
    const inner = cardInner(card, hidden);
    if (hidden) return inner;
    const g = card.graded ? card.grade || (card.shiny ? (save.shinyGrades || {})[card.id] : save.grades[card.id]) || 0 : 0;
    return (card.shiny || g || card.promo) ? inner.replace(/^<div class="card/, `<div class="card${card.shiny ? " is-shiny" : ""}${g ? " is-graded" : ""}${card.promo ? " is-promo" : ""}`)
      .replace(/<\/div>\s*$/, `${card.promo ? '<span class="promo-tag">★ PROMO</span>' : ""}${card.shiny ? '<span class="shiny-tag">✦ Shiny</span>' : ""}${g ? `<span class="grade-tag${g === 10 ? " ten" : ""}">Grade ${g}</span>` : ""}</div>`) : inner;
  }
  function cardInner(card, hidden) {
    const [color, picBg] = TYPES[card.type] || ["#e6e0d8", "#f7f4ef"];
    const r = rarityOf(card);
    const initials = card.name.split(" ").map((w) => w[0]).join("").replace(/[^A-Za-z0-9]/g, "").slice(0, 2);
    const pic = hidden ? "" :
      `<img src="${esc(card.image)}" alt="" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'ph',textContent:'${initials}'}))">`;
    // A finished card picture (already has its name and attacks): show the picture as the whole card
    if (card.art === "card" && !hidden) {
      return `<div class="card whole" data-r="${esc(card.rarity)}" style="--c:${color};--a:${picBg}">
        <img src="${esc(card.image)}" alt="${esc(card.name)}" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'ph',textContent:'${initials}'}))"></div>`;
    }
    const full = card.art ? card.art === "full" : !!r.fullArt;
    return `<div class="card${full ? " full" : ""}" data-r="${esc(card.rarity)}"${(card.frame || r.frame) ? ` data-frame="${esc(card.frame || r.frame)}"` : ""} style="--c:${color};--a:${picBg}">
      <div class="top"><span class="name">${hidden ? "???" : esc(card.name)}</span><span>${esc(card.hp)} HP</span></div>
      <div class="pic">${pic}</div>
      <div class="move"><span>${esc(card.move)}</span><span>${esc(card.damage)}</span></div>
      <div class="bottom"><span>${esc(card.type)}</span><span title="${r.label}">${r.symbol} ${hidden ? "" : cardNo(card)}</span></div>
    </div>`;
  }

  // =================== Pulling a random card ===================
  // Picks a rarity by weight (at least `min`), then a random card of that rarity
  // from the pack's pool. If the pool has no card of that rarity, it uses the
  // closest rarity it does have.
  // Which cards a pack can give: the cards picked for it, or its types, or everything
  // Promo cards never come out of packs (only from products, codes and events)
  const poolFor = (pack) => {
    const every = live(), all = every.filter((c) => !c.promo).length ? every.filter((c) => !c.promo) : every;
    let p = all;
    if (pack.cards && pack.cards.length) { const ids = new Set(pack.cards.map(String)); p = all.filter((c) => ids.has(String(c.id))); }
    else if (pack.types) p = all.filter((c) => pack.types.includes(c.type));
    return p.length ? p : all;
  };
  // luck multiplies the weight of Rare and better (2 = twice as likely, and so on)
  const weightOf = (k, luck = 1) => RARITIES[k].weight * (rank(k) >= 1 ? luck : 1);
  // Step 1: roll a rarity for a slot (at least `min`)
  function rollRarity(min, luck = 1) {
    const options = RARITY_KEYS.slice(Math.max(0, rank(min)));
    let roll = Math.random() * options.reduce((t, k) => t + weightOf(k, luck), 0);
    for (const k of options) { roll -= weightOf(k, luck); if (roll <= 0) return rank(k); }
    return rank(options[0]);
  }
  // Step 2: if the pack has no card at that rarity, use the closest one it does have that still
  // honours the slot's minimum (so a guaranteed Rare never turns into a Common), then anything else.
  function resolveRank(target, min, has) {
    const lo = Math.max(0, rank(min)), cost = (i) => (i < lo ? 100 + (lo - i) : Math.abs(i - target) * 2 - (i > target ? 1 : 0));
    return RARITY_KEYS.map((k, i) => i).filter((i) => has.has(i)).sort((a, b) => cost(a) - cost(b))[0];
  }
  function pull(min, pool, luck = 1) {
    const has = new Set(pool.map((c) => rank(c.rarity)));
    const r = resolveRank(rollRarity(min, luck), min, has);
    const options = pool.filter((c) => rank(c.rarity) === r);
    return options[Math.floor(Math.random() * options.length)];
  }

  // =================== 1. Pick a pack ===================
  // Dark or light lettering, whichever reads better on the wrapper colour
  function inkFor(hex) {
    const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex || "");
    if (!m) return "#1b1214";
    const [r, g2, b] = m.slice(1).map((x) => parseInt(x, 16) / 255);
    return 0.2126 * r + 0.7152 * g2 + 0.0722 * b > 0.55 ? "#1b1214" : "#fff8ee";
  }
  function coverOf(pack, i = 0) {
    if (pack.coverImg) return pack.coverImg;                       // uploaded in the workshop
    if (pack.coverCard != null && byId(pack.coverCard)) return byId(pack.coverCard).image;
    if (pack.cover) return pack.cover;                             // set in cards.js
    if (pack.coverMode === "none") return "";
    const pool = poolFor(pack);
    return pool.length ? pool[(save.packs + i) % pool.length].image : "";
  }
  function packFace(pack, i = 0) {
    const c1 = pack.color || "#ffc929", c2 = pack.color2 || c1, img = coverOf(pack, i);
    return `<div class="tear"></div><div class="pat" aria-hidden="true"></div>
      <div class="cover${img ? "" : " empty"}">${img ? `<img src="${esc(img)}" alt="" onerror="this.remove()">` : ""}</div>
      ${pack.showName === false ? "" : `<div class="label">${esc(pack.name)}</div>
      <div class="sub">${pack.slots.length} card${pack.slots.length === 1 ? "" : "s"}</div>`}
      <div class="gloss" aria-hidden="true"></div>`;
  }
  const packAttrs = (pack) =>
    `style="--pack:${esc(pack.color || "#ffc929")};--pack2:${esc(pack.color2 || pack.color || "#ffc929")};--pack-ink:${inkFor(pack.color2 || pack.color)}" data-pattern="${esc(pack.pattern || "crimp")}" data-finish="${esc(pack.finish || "matte")}" data-art="${pack.artSize === "whole" && coverOf(pack) ? "whole" : "window"}"`;

  // =================== Coins ===================
  const fmt = (n) => Math.round(n).toLocaleString();
  const coinTag = (n) => `<span class="price"><i class="coin" aria-hidden="true"></i>${fmt(n)}</span>`;
  function priceOf(pack) {
    if (!CO) return 0;
    if (typeof pack.price === "number") return pack.price;
    const base = pack.slots.length * (CO.perCard || 0) + pack.slots.reduce((t, s) => t + ((CO.guaranteeExtra || {})[s.min] || 0), 0);
    const mult = ((CO.luckPrice || {})[pack.luck || 1] || 1) * (1 + Math.max(0, shinyChance(pack) - .2) * 1.5) * (pack.graded ? 3 : 1);
    return Math.max(5, Math.round((base * mult) / 5) * 5);
  }
  // Average coins you'd get back by selling everything in the pack
  function packValue(pack) {
    if (!CO) return 0;
    const pool = poolFor(pack), has = new Set(pool.map((c) => rank(c.rarity)));
    return pack.slots.reduce((t, slot) => {
      const opts = RARITY_KEYS.slice(Math.max(0, rank(slot.min)));
      const total = opts.reduce((a, k) => a + weightOf(k, pack.luck || 1), 0);
      return t + opts.reduce((a, k) => a + (weightOf(k, pack.luck || 1) / total) * ((CO.sell || {})[RARITY_KEYS[resolveRank(rank(k), slot.min, has)]] || 0), 0);
    }, 0) * (1 + shinyChance(pack) * (SHINY_MULT - 1) / Math.max(1, pack.slots.length)) * (pack.graded ? 2.2 : 1);
  }
  const boxPrice = (pack, n = 10) => (CO ? Math.round((priceOf(pack) * n * (CO.boxDiscount || 1)) / 5) * 5 : 0);
  const spinHours = () => (CO ? CO.spinEveryHours || CO.freeEveryHours || 4 : 4);
  const freeWait = () => (CO ? Math.max(0, (save.lastFree || 0) + spinHours() * 3600e3 - Date.now()) : 0);
  // Market: sell prices drift each day, between 70% and 150%
  const hash = (s) => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const marketMult = (c, day = dayKey()) => .7 + (hash(day + ":" + c.id + ":" + c.name) % 81) / 100;
  const yesterday = () => dayKey(Date.now() - 864e5);
  const baseSell = (c) => (CO ? (CO.sell || {})[c.rarity] || 0 : 0);
  const PACK_GRADES = [[10, 8], [9, 22], [8, 30], [7, 22], [6, 12], [5, 6]];   // grades in a graded pack
  const SHINY_MULT = 5, SHINY_PACK_CHANCE = 1 / 5, GOD_CHANCE = 1 / 500, SHINY_GOD_SHARE = 1 / 10;   // 1 in 10 god packs is a Shiny God Pack (1 in 5,000)   // 1 in 5 packs has a shiny (unless the pack says otherwise)
  // Each pack can set its own shiny odds: shinyEvery = N means 1 in N packs (0 = no shinies)
  const shinyChance = (pack) => { const n = pack && typeof pack.shinyEvery === "number" ? pack.shinyEvery : 1 / SHINY_PACK_CHANCE; return n > 0 ? 1 / n : 0; };
  const shinyText = (pack) => { const p = shinyChance(pack); return !p ? "No shinies" : p >= 1 ? "A shiny in every pack!" : `1 in ${Math.round(1 / p)} packs`; };
  const GRADE_SELL = { 10: 10, 9: 4, 8: 2, 7: 1.5 };   // a graded copy (from a graded pack) sells for more
  const sellValue = (c) => { const b = baseSell(c); return b ? Math.max(1, Math.round(b * marketMult(c) * (c.shiny ? SHINY_MULT : 1) * (c.grade ? GRADE_SELL[c.grade] || 1 : 1))) : 0; };
  const marketTrend = (c) => { const a = marketMult(c, yesterday()), b = marketMult(c); return b > a + .02 ? "up" : b < a - .02 ? "down" : "flat"; };
  const ensure = () => { save.shiny = save.shiny || {}; save.grades = save.grades || {}; save.fav = save.fav || []; save.top = save.top || []; };
  ensure();
  const shinyOf = (id) => (ensure(), Math.min(save.shiny[id] || 0, save.owned[id] || 0));
  // Normal (non-shiny) copies you could sell and still keep one card
  const spareNormal = (id) => { const n = save.owned[id] || 0, s = shinyOf(id); return Math.max(0, n - s - (s ? 0 : 1)); };
  const dupes = () => live().filter((c) => spareNormal(c.id) > 0);
  const dupeValue = () => dupes().reduce((t, c) => t + spareNormal(c.id) * sellValue(c), 0);

  function renderWallet() {
    const w = $("wallet");
    if (!CO) { w.hidden = true; return; }
    w.hidden = false;
    $("coinBal").textContent = fmt(save.coins);
    const left = freeWait(), btn = $("freeCoins");
    btn.classList.toggle("wait", left > 0);
    // A big "free spin ready" button at the top of every page, so it's never hidden
    let top = $("spinReady");
    if (!top) {
      top = document.createElement("button"); top.type = "button"; top.id = "spinReady"; top.className = "spin-ready";
      top.innerHTML = `<i class="wheel-ic" aria-hidden="true"></i><span><b>Free spin ready!</b><small>Tap to spin the prize wheel</small></span>`;
      top.onclick = () => $("freeCoins").click();
      const main = document.querySelector(".main"); if (main) main.prepend(top);
    }
    top.hidden = left > 0;
    if (left <= 0) { btn.disabled = false; btn.innerHTML = `<i class="wheel-ic" aria-hidden="true"></i><span class="lbl-long">Spin the wheel</span><span class="lbl-short">Spin</span>`; }
    else {
      const mins = Math.ceil(left / 60e3), h = Math.floor(mins / 60), m = mins % 60;
      const t = `${h ? h + "h" : ""}${h && m ? " " : ""}${m || !h ? m + "m" : ""}`;
      btn.disabled = false; btn.innerHTML = `<i class="wheel-ic" aria-hidden="true"></i><span class="lbl-long">Next spin in ${t}</span><span class="lbl-short">${t}</span>`;
    }
  }
  function earn(n) {
    if (!CO || n <= 0) return;
    save.coins += n; save.earned = (save.earned || 0) + n; store(); renderWallet();
    const b = $("coinBal"); b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump");
    tone(880, 0, .08); tone(1320, .07, .12);
  }
  // Pay for something; if there aren't enough coins, say how to get more
  function spend(n) {
    if (!CO || n <= 0) return true;
    if (save.coins >= n) { save.coins -= n; save.spent = (save.spent || 0) + n; store(); renderWallet(); return true; }
    const ways = [];
    if (freeWait() <= 0) ways.push(`<button type="button" class="btn small" data-act="spin">Spin the prize wheel</button>`);
    if (dupeValue() > 0) ways.push(`<button type="button" class="btn small alt" data-act="sell">Sell duplicates for ${fmt(dupeValue())}</button>`);
    toast(`<b>Not enough coins.</b> You need ${fmt(n - save.coins)} more.` + (ways.length ? `<div class="toast-acts">${ways.join("")}</div>`
      : ` Your next wheel spin is in ${Math.ceil(freeWait() / 60e3)} min.`), 6000);
    return false;
  }
  // =================== Prize wheel ===================
  const short = (n) => (n >= 1000 ? (n / 1000).toLocaleString(undefined, { maximumFractionDigits: 1 }) + "K" : String(n));
  const SLICE_COLORS = ["#ff2e7e", "#7d4cff", "#2f8fd1", "#14a06b", "#ff8a3d", "#b35cff", "#00b3c7", "#e0457b"];
  let wheelRot = 0, spinning = false;
  const wheelSlices = () => (CO && Array.isArray(CO.wheel) && CO.wheel.length ? CO.wheel : [{ coins: 100 }])
    .map((s) => (typeof s === "number" ? { coins: s, chance: 1 } : { coins: +s.coins || 0, chance: s.chance > 0 ? +s.chance : 1 }));
  function drawWheel() {
    const sl = wheelSlices(), total = sl.reduce((t, s) => t + s.chance, 0), top = Math.max(...sl.map((s) => s.coins));
    const R = 150, pt = (deg, r) => [r * Math.sin((deg * Math.PI) / 180), -r * Math.cos((deg * Math.PI) / 180)];
    let at = 0, out = "";
    sl.forEach((s, i) => {
      const span = (s.chance / total) * 360, a0 = at, a1 = at + span, mid = at + span / 2;
      s.mid = mid; at = a1;
      const [x0, y0] = pt(a0, R), [x1, y1] = pt(a1, R), jackpot = s.coins === top;
      const fill = jackpot ? "url(#gold)" : SLICE_COLORS[i % SLICE_COLORS.length];
      out += `<path d="M0 0 L${x0.toFixed(2)} ${y0.toFixed(2)} A${R} ${R} 0 ${span > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}Z" fill="${fill}" stroke="#0d1220" stroke-width="2"/>`;
      // labels run along the radius so even thin slices fit
      const fs = Math.max(9, Math.min(17, (span / 360) * 2 * Math.PI * 95 * 0.62));
      const flip = mid > 180;   // keep labels on the left half the right way up
      out += `<text transform="rotate(${(mid - 90).toFixed(2)}) translate(${R - 12} 0)${flip ? " rotate(180)" : ""}" text-anchor="${flip ? "start" : "end"}" dominant-baseline="central"
        font-size="${fs.toFixed(1)}" font-weight="800" fill="${jackpot ? "#4a3206" : "#fff"}" font-family="Sora, sans-serif">${short(s.coins)}</text>`;
    });
    $("wheelSvg").innerHTML = `<defs><linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3c4"/><stop offset=".5" stop-color="#ffcf33"/><stop offset="1" stop-color="#c58b14"/></linearGradient></defs>
      <g id="wheelRot" transform="rotate(${wheelRot % 360})">${out}</g>
      <circle r="${R + 4}" fill="none" stroke="#ffcf33" stroke-width="6"/>
      ${Array.from({ length: 24 }, (_, i) => { const [x, y] = pt(i * 15, R + 4); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3" fill="#fff8d6"/>`; }).join("")}`;
    return sl;
  }
  function paintWheel() {
    const left = freeWait(), ready = left <= 0 && !spinning;
    $("spinBtn").disabled = !ready; $("spinHub").disabled = !ready;
    if (!spinning) $("wheelMsg").innerHTML = left > 0
      ? `Next spin in <b>${$("freeCoins").querySelector(".lbl-short")?.textContent || ""}</b>. You can spin once every ${spinHours()} hours.`
      : `Spin to win up to <b>${fmt(Math.max(...wheelSlices().map((s) => s.coins)))}</b> coins!`;
  }
  function openWheel() {
    if (!CO) return;
    drawWheel(); paintWheel();
    const d = $("wheelDlg"); if (!d.open) d.showModal();
    d.append($("confetti"));               // so confetti shows on top of the dialog
  }
  $("wheelDlg").addEventListener("close", () => document.body.prepend($("confetti")));
  function spinWheel() {
    if (!CO || spinning || freeWait() > 0) return;
    const sl = drawWheel(), total = sl.reduce((t, s) => t + s.chance, 0);
    let roll = Math.random() * total, win = sl[sl.length - 1];
    for (const s of sl) { roll -= s.chance; if (roll <= 0) { win = s; break; } }
    spinning = true;
    save.lastFree = Date.now(); store(); renderWallet();   // the spin is used as soon as it starts
    const span = (win.chance / total) * 360, jitter = (Math.random() - 0.5) * span * 0.7;
    const target = wheelRot + 360 * 6 + ((((-win.mid - jitter - wheelRot) % 360) + 360) % 360);
    // Turn the wheel frame by frame (works the same in every browser). With "reduce motion"
    // switched on in the computer's settings, the spin is shorter and gentler but still happens.
    const g2 = $("wheelRot"), dur = calm ? 1.5 : 5, from = wheelRot, dist = target - from;
    $("wheelMsg").textContent = "Spinning…"; paintWheel();
    const ease = (t) => 1 - Math.pow(1 - t, 4);           // fast start, long slow finish
    const setRot = (deg) => g2.setAttribute("transform", `rotate(${(deg % 360).toFixed(2)})`);
    const SLICE = 360 / Math.max(8, sl.length);
    let lastTick = from, t0 = performance.now();
    const frame = (now) => {
      const t = Math.min(1, (now - t0) / (dur * 1000)), deg = from + dist * ease(t);
      setRot(deg);
      if (deg - lastTick >= SLICE) { tone(1400, 0, .025, "square", .03); lastTick = deg; }   // tick as slices pass
      if (t < 1 && spinning) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    setTimeout(() => {
      wheelRot = target; spinning = false; setRot(target);
      earn(win.coins);
      emit("spin", { coins: win.coins, jackpot: win.coins === Math.max(...sl.map((s) => s.coins)) });
      const top = Math.max(...sl.map((s) => s.coins)), big = win.coins >= top / 10;
      $("wheelMsg").innerHTML = win.coins === top ? `<b class="jackpot">JACKPOT! +${fmt(win.coins)} coins!</b>` : `You won <b>+${fmt(win.coins)}</b> coins!`;
      if (big) { sfx.hype(win.coins === top ? 3 : 2); confetti(win.coins === top ? 260 : 120, ["#ffcf33", "#fff3c4", "#ff2e7e", "#7af6ff"]); }
      $("spinBtn").disabled = true; $("spinHub").disabled = true;
    }, dur * 1000 + 100);
  }
  $("spinBtn").onclick = spinWheel; $("spinHub").onclick = spinWheel;
  const claimFree = openWheel;

  // =================== Selling ===================
  // Sell one copy of a card (used right after opening a pack)
  function sellOne(c) {
    if (!CO || !save.owned[c.id]) return 0;
    if (c.shiny) { if (!shinyOf(c.id)) return 0; save.shiny[c.id]--; }
    if (c.grade) { const book = c.shiny ? save.shinyGrades || {} : save.grades; if (book[c.id] === c.grade) delete book[c.id]; }   // that graded copy is gone
    else if ((save.owned[c.id] || 0) - shinyOf(c.id) <= 0) return 0;   // only shiny copies left: sell those on purpose
    save.owned[c.id]--;
    if (!save.owned[c.id]) delete save.owned[c.id];
    earn(sellValue(c));
    emit("sell", { n: 1, coins: sellValue(c) });
    return sellValue(c);
  }
  function sellDupes() {
    const total = dupeValue(), n = dupes().reduce((t, c) => t + save.owned[c.id] - 1, 0);
    if (!total) return;
    dupes().forEach((c) => { save.owned[c.id] -= spareNormal(c.id); });
    earn(total); emit("sell", { n, coins: total }); renderBinder();
    toast(`Sold ${n} duplicate card${n === 1 ? "" : "s"} for ${fmt(total)} coins.`);
  }
  let toastTimer = null;
  function toast(html, ms = 3500) {
    let t = $("toast");
    if (!t) { t = document.createElement("div"); t.id = "toast"; t.className = "toast"; t.setAttribute("role", "status"); t.hidden = true; document.body.append(t); }
    const open = document.querySelector("dialog[open]");   // show above any open pop-up
    if (open && t.parentElement !== open) open.append(t); else if (!open && t.parentElement !== document.body) document.body.append(t);
    t.innerHTML = html; t.hidden = false; t.classList.remove("show"); void t.offsetWidth; t.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.classList.remove("show"); setTimeout(() => (t.hidden = true), 300); }, ms);
  }
  $("toast").addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]"); if (!b) return;
    if (b.dataset.act === "spin") openWheel();
    if (b.dataset.act === "sell") sellDupes();
  });
  $("freeCoins").onclick = claimFree;
  setInterval(renderWallet, 30e3);
  setInterval(renderWallet, 30e3);

  // The rarest cards a pack can give (its "best hits")
  const chaseCards = (pack, n = 3) => poolFor(pack).slice().sort((a, b) => rank(b.rarity) - rank(a.rarity) || (save.owned[a.id] ? 1 : 0) - (save.owned[b.id] ? 1 : 0)).slice(0, n);
  // About how many packs it takes to pull one specific card
  function packsPerCard(pack, c) {
    const pool = poolFor(pack), has = new Set(pool.map((x) => rank(x.rarity))), r = rank(c.rarity);
    const same = pool.filter((x) => rank(x.rarity) === r).length || 1;
    let none = 1;
    for (const slot of pack.slots) {
      const opts = RARITY_KEYS.slice(Math.max(0, rank(slot.min)));
      const total = opts.reduce((t, k) => t + weightOf(k, pack.luck || 1), 0);
      const pr = opts.filter((k) => resolveRank(rank(k), slot.min, has) === r).reduce((t, k) => t + weightOf(k, pack.luck || 1), 0) / total;
      none *= 1 - pr / same;
    }
    const p = 1 - none;
    return p > 0 ? 1 / p : Infinity;
  }
  const perText = (n) => (!isFinite(n) ? "can't drop" : n <= 1.05 ? "every pack" : `~1 in ${n < 10 ? n.toFixed(1).replace(/\.0$/, "") : fmt(Math.round(n))} packs`);
  const thumb = (c) => {
    const r = rarityOf(c);
    return `<span class="ph-card${save.owned[c.id] ? "" : " need"}" style="--glow:${esc(r.glow || "#8e9ab0")}" title="${esc(c.name)} · ${esc(r.label)}">
      ${c.image ? `<img src="${esc(c.image)}" alt="" onerror="this.remove()">` : `<b>${esc(c.name.slice(0, 2))}</b>`}<i>${esc(r.symbol)}</i></span>`;
  };
  const packKey = (pack, i) => String(pack.id || "i" + i);

  function packHTML(pack, i) {
    const hits = chaseCards(pack), k = packKey(pack, i), on = favs().includes(k);
    return `<div class="pick"><button type="button" class="fav-pack" data-fav="${esc(k)}" aria-pressed="${on}" aria-label="${on ? "Remove from" : "Add to"} favorites">${on ? "★" : "☆"}</button>
      <button class="pack" data-pack="${i}" ${packAttrs(pack)} aria-label="See the ${esc(pack.name)} pack">${packFace(pack, i)}</button>
      <p class="about">${pack.limited ? '<span class="lim-tag">Today only</span> ' : ""}${pack.showName === false ? `<b class="pack-name">${esc(pack.name)}</b><br>` : ""}${pack.mine ? '<span class="yours">Yours</span> ' : ""}${esc(pack.about || "")}</p>
      ${pack.limited ? '<p class="lim-clock"></p>' : ""}
      ${hits.length ? `<div class="pick-hits"><span>Best hits</span><div>${hits.map(thumb).join("")}</div></div>` : ""}
      ${CO ? `<p class="pack-price">${priceOf(pack) ? coinTag(priceOf(pack)) + " a pack" : '<b class="free">Free</b>'}</p>` : ""}
      <p class="pack-shiny${shinyChance(pack) ? "" : " none"}">✦ Shiny: ${shinyText(pack)}</p>
      ${pack.graded ? '<p class="pack-graded">🏅 Graded pack: every card comes graded 5–10</p>' : ""}
      <button type="button" class="mini-btn" data-see="${i}">See pack</button></div>`;
  }

  // ---------- Pack list: search, price, sort, favorites and groups ----------
  const pf = { q: "", price: "all", sort: "default", tab: "all" };
  const favs = () => (save.favPacks = save.favPacks || []);
  const groupsOf = () => [...new Set(allPacks().map((p) => (p.group || "").trim()).filter(Boolean))];
  function packTools() {
    const tabs = [["all", "All"], ["fav", "★ Favorites"], ...(allPacks().some((p) => p.graded) ? [["graded", "🏅 Graded"]] : []), ...(allPacks().some((p) => p.limited) ? [["limited", "Today only"]] : []), ...groupsOf().map((g) => ["g:" + g, g])];
    return `<div class="pack-tools">
      <div class="chips pack-tabs">${tabs.map(([v, l]) => `<button type="button" class="chip" data-ptab="${esc(v)}" aria-pressed="${pf.tab === v}">${esc(l)}</button>`).join("")}</div>
      <div class="pack-filters">
        <input type="search" id="packQ" placeholder="Search packs" value="${esc(pf.q)}" aria-label="Search packs">
        ${CO ? `<select id="packPrice" aria-label="Price"><option value="all">All prices</option><option value="free">Free</option><option value="lo">Under 50</option><option value="mid">50 to 200</option><option value="hi">Over 200</option></select>` : ""}
        <select id="packSort" aria-label="Sort"><option value="default">Default order</option><option value="new">Newest</option>${CO ? '<option value="up">Price: low to high</option><option value="down">Price: high to low</option>' : ""}<option value="name">Name A–Z</option></select>
      </div></div>`;
  }
  function packGridHTML() {
    let list = allPacks().map((p, i) => [p, i]);
    const q = pf.q.toLowerCase(), f = favs();
    list = list.filter(([p, i]) => {
      if (q && !`${p.name} ${p.about || ""} ${p.group || ""}`.toLowerCase().includes(q)) return false;
      if (pf.tab === "fav" && !f.includes(packKey(p, i))) return false;
      if (pf.tab === "graded" && !p.graded) return false;
      if (pf.tab === "limited" && !p.limited) return false;
      if (pf.tab.startsWith("g:") && (p.group || "").trim() !== pf.tab.slice(2)) return false;
      const pr = priceOf(p);
      if (pf.price === "free" && pr) return false;
      if (pf.price === "lo" && !(pr < 50)) return false;
      if (pf.price === "mid" && !(pr >= 50 && pr <= 200)) return false;
      if (pf.price === "hi" && !(pr > 200)) return false;
      return true;
    });
    if (pf.sort === "new") list.reverse();
    if (pf.sort === "up") list.sort((a, b) => priceOf(a[0]) - priceOf(b[0]));
    if (pf.sort === "down") list.sort((a, b) => priceOf(b[0]) - priceOf(a[0]));
    if (pf.sort === "name") list.sort((a, b) => a[0].name.localeCompare(b[0].name));
    return list.length ? list.map(([p, i]) => packHTML(p, i)).join("")
      : `<p class="muted no-packs">${pf.tab === "fav" ? "No favorite packs yet. Tap the ☆ on a pack to add it." : "No packs match."}</p>`;
  }
  function paintPackGrid() { if ($("packGrid")) { $("packGrid").innerHTML = packGridHTML(); if (specialPack()) tickLimited(); } }
  function wirePackTools() {
    if (!$("packQ")) return;
    $("packQ").oninput = (e) => { pf.q = e.target.value.trim(); paintPackGrid(); };
    if ($("packPrice")) { $("packPrice").value = pf.price; $("packPrice").onchange = (e) => { pf.price = e.target.value; paintPackGrid(); }; }
    $("packSort").value = pf.sort; $("packSort").onchange = (e) => { pf.sort = e.target.value; paintPackGrid(); };
    document.querySelectorAll("#stage [data-ptab]").forEach((b) => (b.onclick = () => {
      pf.tab = b.dataset.ptab; document.querySelectorAll("#stage [data-ptab]").forEach((x) => x.setAttribute("aria-pressed", x === b)); paintPackGrid(); }));
  }

  // ---------- Pull history ----------
  function showHistory() {
    const h = save.history || [];
    let d = $("histDlg");
    if (!d) { d = document.createElement("dialog"); d.id = "histDlg"; d.className = "dlg wide"; document.body.appendChild(d); d.onclick = (e) => { if (e.target === d || e.target.closest("[data-close]")) d.close(); }; }
    const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? "just now" : m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) + " days ago"; };
    d.innerHTML = `<div class="dlg-head"><h2>🕘 Pull history</h2><button type="button" class="x" data-close aria-label="Close">×</button></div>
      <div class="dlg-body hist">${h.length ? h.map((e) => `<div class="hist-row">
        <div class="hist-top"><b>${esc(e.pack)}</b>${e.reel ? ' <span class="hist-tag">Single pull</span>' : ""}${e.shinyGod ? ' <span class="hist-tag sg">✦ Shiny God Pack</span>' : e.god ? ' <span class="hist-tag god">🌟 God Pack</span>' : ""}<small>${ago(e.t)}</small></div>
        <div class="hist-cards">${e.cards.map((x) => { const c = byId(x.id); if (!c) return ""; const r = rarityOf(c);
          return `<span class="hist-card" style="--glow:${esc(r.glow || "#8e9ab0")}" title="${esc(r.label)}"><i></i>${x.s ? "✦ " : ""}${esc(c.name)}${x.g ? ` <em>PSA ${x.g}</em>` : ""}<small>${x.p ? x.p : x.n > 1 ? "1 in " + fmt(x.n) : "common"}</small></span>`; }).join("")}</div></div>`).join("")
        : '<p class="muted">Nothing yet. Open a pack and it shows up here.</p>'}</div>`;
    if (!d.open) d.showModal();
  }

  // ---------- Welcome pack: a brand-new player picks 1 of 3 packs to open free ----------
  let welcomeShown = false;
  function maybeWelcome() {
    if (welcomeShown || save.welcomed || save.packs > 0 || !CO || G_player_blocked()) return;
    const list = allPacks().filter((p) => !p.limited).slice(0, 3);
    if (!list.length) return;
    welcomeShown = true;
    const d = document.createElement("dialog"); d.className = "dlg welcome-dlg";
    d.innerHTML = `<div class="dlg-head"><h2>👋 Welcome! Pick a free pack</h2><button type="button" class="x" data-close aria-label="Close">×</button></div>
      <div class="dlg-body"><p class="muted">Choose any one of these to open on us.</p>
        <div class="welcome-packs">${list.map((p) => `<button type="button" class="welcome-pick" data-wp="${allPacks().indexOf(p)}"><span class="pack" ${packAttrs(p)}>${packFace(p)}</span><b>${esc(p.name)}</b></button>`).join("")}</div></div>`;
    document.body.appendChild(d); d.showModal();
    d.onclick = (e) => {
      const b = e.target.closest("[data-wp]");
      const bye = () => { const t = $("toast"); if (t && d.contains(t)) document.body.append(t); d.close(); d.remove(); };
      if (b) { save.welcomed = true; store(); bye(); const p = allPacks()[+b.dataset.wp]; toast(`🎁 Your free ${esc(p.name)} pack!`); openSpecial(p, false); return; }
      if (e.target === d || e.target.closest("[data-close]")) bye();
    };
  }
  const G_player_blocked = () => !!document.querySelector("dialog[open]");

  // ---------- The FREE button: shows whenever something free is waiting ----------
  function paintFreeFab() {
    let b = $("freeFab");
    if (!b) {
      b = document.createElement("button"); b.type = "button"; b.id = "freeFab"; b.className = "free-fab";
      b.onclick = () => { history.replaceState(null, "", location.pathname + location.search); window.CardGame.go ? window.CardGame.go("play") : null; showPack(); scrollTo({ top: 0, behavior: "smooth" }); };
      document.body.appendChild(b);
    }
    const a = adv(), n = (freePackReady() ? 1 : 0) + (a.packs || 0) + (a.boxes || 0) + (a.god || 0) + (a.sgod || 0) + (CO && save.welcomed !== true && save.packs === 0 ? 1 : 0);
    b.hidden = !n || !CO;
    b.innerHTML = `<b>FREE</b><span class="ff-card">?</span>${n > 1 ? `<em>${n}</em>` : ""}`;
    b.title = n === 1 ? "You have something free to open!" : `You have ${n} free things to open!`;
  }

  // What the Space key does right now (changes with each screen)
  let spaceAction = null;
  let lastPack = null;

  function showPack() {
    spaceAction = null;
    if (!live().length) {
      $("stage").innerHTML = `<div class="empty-packs">${STEPS(1)}
        <a class="btn" href="#make">Make your first card</a>
        <p class="muted small move-hint">Made cards on another device? <button type="button" class="linkish" data-backup-load>Load your backup file</button></p></div>`;
      return;
    }
    if (!allPacks().length) {
      $("stage").innerHTML = `<div class="empty-packs">${STEPS(2)}
        <a class="btn" href="#build">Build your first pack</a>
        <p class="muted small move-hint">Built packs on another device? <button type="button" class="linkish" data-backup-load>Load your backup file</button></p></div>`;
      return;
    }
    const sp = specialPack(), bundle = bundlePacks();
    $("stage").innerHTML = `<div class="picker">
      <div class="deals">
        ${adv().sgod > 0 ? `<button type="button" class="deal god-deal sg-deal" data-deal="sgod"><b>✦ Your free Shiny God Pack!</b><span>Every card epic or better and shiny · tap, then pick a pack</span></button>` : ""}
        ${adv().god > 0 ? `<button type="button" class="deal god-deal" data-deal="god"><b>🌟 Your free God Pack!</b><span>Every card epic or better · tap, then pick a pack</span></button>` : ""}
        ${freePackReady() ? `<button type="button" class="deal free-deal" data-deal="free"><b>🎁 Daily free pack</b><span>Open any pack free, once a day</span></button>` : ""}
        ${adv().packs > 0 ? `<button type="button" class="deal advent-deal" data-deal="free"><b>🎁 ${adv().packs} free pack${adv().packs === 1 ? "" : "s"}</b><span>From codes and the advent calendar</span></button>` : ""}
        ${adv().boxes > 0 ? `<button type="button" class="deal advent-deal" data-deal="box"><b>📦 ${adv().boxes} free box${adv().boxes === 1 ? "" : "es"} of 10</b><span>From codes and the advent calendar</span></button>` : ""}
        ${bundle.length >= 2 && CO ? `<button type="button" class="deal" id="bundleBtn"><b>Bundle: ${bundle.length} packs</b><span>${bundle.map((p) => esc(p.name)).join(" + ")} · ${coinTag(bundlePrice(bundle))} <s>${fmt(bundle.reduce((t, p) => t + priceOf(p), 0))}</s></span></button>` : ""}
      </div>
      ${allPacks().length > 1 ? packTools() : ""}
      <p class="hint">${allPacks().length > 1 ? "Choose a pack" : "Tap the pack to open it"} <button type="button" class="linkish hist-link" id="histOpen">🕘 Pull history</button></p>
      <div class="packs" id="packGrid">${packGridHTML()}</div>
      ${pityOn() ? `<p class="pity">Bad-luck protection: ${esc(RARITIES[norm(PITY.rarity)].label)} or better guaranteed within <b>${pityLeft()}</b> pack${pityLeft() === 1 ? "" : "s"}</p>` : ""}
      <p class="hint small"><a href="#build">Build another pack →</a></p></div>`;
    $("packGrid").onclick = (e) => {
      const fav = e.target.closest("[data-fav]");
      if (fav) { const f = favs(), k = fav.dataset.fav; save.favPacks = f.includes(k) ? f.filter((x) => x !== k) : [...f, k]; store(); paintPackGrid(); return; }
      const el = e.target.closest("[data-pack], [data-see]"); if (el) showPackPage(+(el.dataset.pack ?? el.dataset.see));
    };
    wirePackTools();
    $("histOpen").onclick = showHistory;
    spaceAction = () => showPackPage(Math.max(0, allPacks().indexOf(lastPack)));
    maybeWelcome();
    document.querySelectorAll("#stage [data-deal]").forEach((b) => (b.onclick = () => {
      const i = Math.max(0, allPacks().indexOf(lastPack)), d = b.dataset.deal;
      showPackPage(i, true, d === "god" || d === "sgod" ? d : d === "box" ? "box" : true);
    }));
    if ($("bundleBtn")) $("bundleBtn").onclick = () => openBundle(bundle);
    if (sp) tickLimited();
  }
  // Limited pack countdown
  let limTimer = null;
  function tickLimited() {
    clearInterval(limTimer);
    const paint = () => {
      const left = endOfDay() - Date.now(), h = Math.floor(left / 3600e3), m = Math.floor((left % 3600e3) / 60e3), s = Math.floor((left % 60e3) / 1e3);
      document.querySelectorAll(".lim-clock").forEach((el) => { el.textContent = `Leaves in ${h}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`; });
      if (!document.querySelector(".lim-clock")) clearInterval(limTimer);
      if (left <= 0) { clearInterval(limTimer); specialCache = null; }
    };
    paint(); limTimer = setInterval(paint, 1000);
  }
  // Bundle: up to 3 different packs, 15% off
  const bundlePacks = () => allPacks().filter((p) => !p.limited).slice(0, 3);
  const bundlePrice = (list) => Math.round(list.reduce((t, p) => t + priceOf(p), 0) * .85 / 5) * 5;
  function openBundle(list) {
    if (!spend(bundlePrice(list))) { toast("Not enough coins for the bundle."); return; }
    const all = [], fresh = new Set(), byPack = [];
    list.forEach((p) => { const { pulls, isNew } = rollPack(p); byPack.push(pulls); pulls.forEach((c, j) => { all.push(c); if (isNew[j]) fresh.add(c.id); }); });
    store(); renderBinder(); emit("box", { n: list.length, cards: all });
    const fake = { name: "Bundle", color: list[0].color, color2: (list[1] || list[0]).color };
    boxFx(fake, byPack, fresh).then(() => shinyFx(all.filter((c) => c.shiny))).then(() => boxResults(fake, list.length, all, fresh));
  }

  // =================== A pack's own page ===================
  function showPackPage(i, push = true, free = false) {
    const fm = free === "box" ? null : freeModeFor(free);
    const pack = allPacks()[i];
    if (!pack) { showPack(); return; }
    lastPack = pack;
    if (push && location.hash !== "#pack-" + packKey(pack, i)) history.pushState(null, "", location.pathname + location.search + "#pack-" + packKey(pack, i));
    const pool = poolFor(pack), have = pool.filter((c) => save.owned[c.id]).length;
    const chase = chaseCards(pack, 6);
    const mine = save.hits.filter((h) => h.pack === pack.name).map((h) => byId(h.id)).filter(Boolean)
      .sort((a, b) => rank(b.rarity) - rank(a.rarity)).slice(0, 12);
    const has = new Set(pool.map((c) => rank(c.rarity)));
    const odds = RARITY_KEYS.slice(1).map((k) => {
      const r = rank(k);
      let none = 1;
      for (const slot of pack.slots) {
        const opts = RARITY_KEYS.slice(Math.max(0, rank(slot.min)));
        const total = opts.reduce((t, x) => t + weightOf(x, pack.luck || 1), 0);
        none *= 1 - opts.filter((x) => resolveRank(rank(x), slot.min, has) >= r).reduce((t, x) => t + weightOf(x, pack.luck || 1), 0) / total;
      }
      return [RARITIES[k], 1 - none];
    });
    const pct = (p) => (p >= .995 ? "100%" : p < .001 ? "<0.1%" : p < .1 ? (p * 100).toFixed(1) + "%" : Math.round(p * 100) + "%");
    const price = priceOf(pack);
    $("stage").innerHTML = `<div class="pp">
      <div class="pp-nav"><button type="button" class="btn small alt" id="ppBack">← All packs</button></div>
      <div class="pp-top">
        <div class="pp-packcol"><div class="pick"><button class="pack" data-pack="${i}"${fm ? ` data-free="${fm}"` : ""} ${packAttrs(pack)} aria-label="Open a ${esc(pack.name)} pack">${packFace(pack, i)}</button></div>
          <p class="hint small">Tap the pack to open it</p></div>
        <div class="pp-info">
          <h2>${esc(pack.name)}</h2>
          <p class="muted">${pack.mine ? '<span class="yours">Yours</span> ' : ""}${esc(pack.about || `${pack.slots.length} cards`)}</p>
          ${CO ? `<p class="pp-price">${price ? coinTag(price) + " a pack" : '<b class="free">Free</b>'} <span class="ev">· avg. value back ${fmt(packValue(pack))}</span></p>` : ""}
          ${pack.limited ? '<p class="lim-clock"></p>' : ""}
          ${fm ? "" : `<div class="qty-step" role="group" aria-label="How many packs"><span>How many?</span><button type="button" id="ppMinus" aria-label="One fewer">−</button><b id="ppQty">1</b><button type="button" id="ppPlus" aria-label="One more">+</button></div>`}
          <div class="actions pp-acts"><button type="button" class="btn${fm === "god" || fm === "sgod" ? " god-btn" : ""}" id="ppOpen">${fm === "sgod" ? "✦ Open your Shiny God Pack!" : fm === "god" ? "🌟 Open your God Pack!" : fm === "daily" ? "Open free 🎁" : fm === "advent" ? "Open free 🎄" : `Open pack${CO && price ? " · " + coinTag(price) : ""}`}</button>
            <button type="button" class="btn alt${adv().boxes > 0 ? " advent-box" : ""}" id="ppBox">Box of 10${adv().boxes > 0 ? " · free 🎄" : CO ? " · " + coinTag(boxPrice(pack)) : ""}</button>
            <button type="button" class="btn alt demo-btn" id="ppDemo">🧪 Demo open</button>
            ${adv().packs >= 2 ? `<button type="button" class="btn alt open-all" id="ppAll">🎁 Open all ${Math.min(adv().packs, MAX_ALL)} free packs at once</button>` : ""}</div>
          <div class="pp-odds"><b>Chance per pack</b>
            ${pack.graded ? `<div class="odd graded-odd"><span>🏅 Graded 9 or 10</span><span class="bar"><i style="width:30%"></i></span><b>30% a card</b></div>` : ""}
            <div class="odd god-odd"><span>🌟 God pack</span><span class="bar"><i style="width:2%"></i></span><b>1 in 500</b></div>
            <div class="odd god-odd sg"><span>✦ Shiny god pack</span><span class="bar"><i style="width:1%"></i></span><b>1 in 5,000</b></div>
            <div class="odd shiny-odd"><span>✦ Shiny</span><span class="bar"><i style="width:${Math.max(shinyChance(pack) ? 2 : 0, shinyChance(pack) * 100)}%"></i></span><b>${shinyChance(pack) ? pct(shinyChance(pack)) : "0%"}</b></div>${odds.map(([r, p]) => `<div class="odd"><span>${esc(r.label)} or better</span><span class="bar"><i style="width:${Math.max(p ? 2 : 0, p * 100)}%;background:${esc(r.glow || "#fff")}"></i></span><b>${pct(p)}</b></div>`).join("")}</div>
          <div class="pp-slots"><b>What's in each slot</b>${slotGroups(pack).map(([a, b, r]) => `<div class="slot-row"><span>${a === b ? `Card ${a}` : `Cards ${a}–${b}`}</span><span class="rbadge" style="--glow:${esc(RARITIES[r].glow || "#8e9ab0")}">${esc(RARITIES[r].label)}${rank(r) < RARITY_KEYS.length - 1 ? " or better" : ""}</span></div>`).join("")}</div>
          <div class="pp-have"><span>You have <b>${have}</b> of <b>${pool.length}</b> cards from this pack</span><span class="lvbar wide"><i style="width:${pool.length ? (have / pool.length) * 100 : 0}%"></i></span></div>
          ${pityOn() ? `<p class="pity left">Bad-luck protection: ${esc(RARITIES[norm(PITY.rarity)].label)} or better within <b>${pityLeft()}</b> pack${pityLeft() === 1 ? "" : "s"}</p>` : ""}
        </div>
      </div>
      <section class="pp-sec"><div class="pp-h"><h3>Chase cards</h3><p class="muted">The rarest cards in this pack</p></div>
        <div class="pp-chase">${chase.map((c) => `<div class="chase${save.owned[c.id] ? " got" : ""}"><div class="mini${rarityOf(c).shine ? " shine" : ""}" data-id="${esc(c.id)}">${cardHTML(c)}${badge(rarityOf(c))}</div>
          <small>${perText(packsPerCard(pack, c))}</small>${save.owned[c.id] ? '<em class="gotit">✓ You have it</em>' : ""}</div>`).join("")}</div></section>
      <section class="pp-sec"><div class="pp-h"><h3>Your best pulls from this pack</h3></div>
        ${mine.length ? `<div class="hit-grid">${mine.map((c) => hitHTML(c)).join("")}</div>`
          : `<p class="muted">No ${esc(RARITIES[RARITY_KEYS[HIT_RANK]].label)} or better pulls from this pack yet. Open one!</p>`}</section>
      <section class="pp-sec"><div class="pp-h"><h3>Every card in this pack <span class="muted">(${pool.length})</span></h3></div>
        <div class="grid pp-grid">${pool.slice().sort((a, b) => rank(b.rarity) - rank(a.rarity)).map((c) => {
          const n = save.owned[c.id] || 0;
          return `<div class="mini${n ? "" : " missing"}${rarityOf(c).shine ? " shine" : ""}"${n ? ` data-id="${esc(c.id)}"` : ""}>${n > 1 ? `<span class="count">×${n}</span>` : ""}${cardHTML(c, !n)}</div>`;
        }).join("")}</div></section>
    </div>`;
    const packBtn = $("stage").querySelector(".pp .pack");
    let qty = 1;
    const paintQty = () => {
      if (!$("ppQty")) return;
      $("ppQty").textContent = qty; $("ppMinus").disabled = qty <= 1; $("ppPlus").disabled = qty >= 10;
      if (!fm) $("ppOpen").innerHTML = `Open ${qty > 1 ? qty + " packs" : "pack"}${CO && price ? " · " + coinTag(price * qty) : ""}`;
    };
    if ($("ppQty")) { $("ppMinus").onclick = () => { qty = Math.max(1, qty - 1); paintQty(); }; $("ppPlus").onclick = () => { qty = Math.min(10, qty + 1); paintQty(); }; paintQty(); }
    $("ppDemo").onclick = () => openDemo(pack);
    const open = () => (qty > 1 && !fm ? openBox(pack, qty, { price: price * qty, label: `${qty} packs` }) : choose(packBtn));
    packBtn.onclick = open; $("ppOpen").onclick = open;
    $("ppBox").onclick = () => { const usedFree = adv().boxes > 0; openBox(pack); if (usedFree) showPackPage(i, false); };
    if ($("ppAll")) $("ppAll").onclick = () => {
      const k = Math.min(adv().packs, MAX_ALL); if (k < 1) return;
      adv().packs -= k; store();
      openBox(pack, k, { free: true, label: "Your free packs" });
      showPackPage(i, false);   // the free-pack buttons are used up, so draw the page again without them
    };
    $("ppBack").onclick = () => { history.pushState(null, "", location.pathname + location.search); showPack(); scrollTo({ top: 0, behavior: "smooth" }); };
    spaceAction = open;
    if (pack.limited) tickLimited();
    $("stage").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  // Group the pack's slots: "Cards 1–6: Common or better"
  function slotGroups(pack) {
    const out = [];
    pack.slots.forEach((s, i) => {
      const r = norm(s.min || RARITY_KEYS[0]), last = out[out.length - 1];
      if (last && last[2] === r) last[1] = i + 1; else out.push([i + 1, i + 1, r]);
    });
    return out;
  }
  // Open a pack without paying (demo, or the welcome pack)
  function openSpecial(pack, demo) {
    spaceAction = null;
    $("stage").innerHTML = `<div class="picker"><p class="hint" style="visibility:hidden">.</p><div class="packs">
      <div class="pick chosen"><button class="pack" ${packAttrs(pack)}>${packFace(pack)}</button></div></div></div>`;
    $("stage").scrollIntoView({ behavior: "smooth", block: "start" });
    openPack(pack, $("stage").querySelector(".pack"), demo);
  }
  const openDemo = (pack) => openSpecial(pack, true);
  ["pack", "box", "buy", "freePack", "advent", "gift", "game", "spin"].forEach((ev) => on(ev, () => setTimeout(paintFreeFab)));
  setInterval(paintFreeFab, 30000); setTimeout(paintFreeFab, 300);
  function showPackByKey(key) {
    const i = allPacks().findIndex((p, j) => packKey(p, j) === key);
    if (i < 0) { showPack(); return; }
    showPackPage(i, false);
  }

  // The 3-step guide shown before there's anything to open
  const STEPS = (now) => `<ol class="steps">${[
    ["Make cards", "Upload pictures and turn them into cards.", "#make"],
    ["Build a pack", "Pick the wrapper, how many cards and how lucky.", "#build"],
    ["Open packs", "Rip it open and chase the rare pulls.", "#"],
  ].map(([t, d, href], i) => `<li class="${i + 1 === now ? "now" : i + 1 < now ? "done" : ""}"><span class="num">${i + 1 < now ? "✓" : i + 1}</span>
      <div><b>${t}</b><p>${d}</p></div></li>`).join("")}</ol>`;

  const MAX_ALL = 70;
  const freePackReady = () => CO && save.freePackDay !== dayKey();
  // Advent calendar tokens: free packs, free boxes and the Christmas God Pack
  const adv = () => { save.advent = save.advent || {}; return save.advent; };
  const freeModeFor = (want) => want === "sgod" ? (adv().sgod > 0 ? "sgod" : null) : want === "god" ? (adv().god > 0 ? "god" : null)
    : want ? (freePackReady() ? "daily" : adv().packs > 0 ? "advent" : null) : null;
  let forceGod = false;
  async function choose(el) {
    const mode = el.dataset.free;
    if (mode === "daily" && freePackReady()) { save.freePackDay = dayKey(); store(); emit("freePack", {}); }
    else if (mode === "advent" && adv().packs > 0) { adv().packs--; store(); }
    else if (mode === "god" && adv().god > 0) { adv().god--; forceGod = true; store(); }
    else if (mode === "sgod" && adv().sgod > 0) { adv().sgod--; forceGod = "shiny"; store(); }
    else if (!spend(priceOf(allPacks()[+el.dataset.pack]))) {
      el.classList.remove("shake"); void el.offsetWidth; el.classList.add("shake");
      return;
    }
    spaceAction = null;
    const picks = [...document.querySelectorAll("#stage .pick")];
    document.querySelectorAll("#stage .pack, #stage [data-box]").forEach((p) => (p.onclick = null));
    const mine = el.closest(".pick");
    picks.forEach((p) => p !== mine && p.classList.add("fade"));
    $("stage").querySelectorAll(".hint").forEach((h) => (h.style.visibility = "hidden"));
    await wait(calm || picks.length < 2 ? 0 : 320);
    picks.forEach((p) => p !== mine && (p.style.display = "none"));
    mine.classList.add("chosen");
    openPack(allPacks()[+el.dataset.pack], el);
  }

  // Roll the cards for one pack and save them (so leaving mid-reveal never loses a pull).
  // Cards come back sorted so the rarest one is revealed last.
  const pityOn = () => typeof PITY !== "undefined" && PITY.packs > 0 && RARITIES[norm(PITY.rarity)];
  const pityLeft = () => (pityOn() ? Math.max(1, PITY.packs - (save.dry || 0)) : 0);
  const topScore = (x) => { const c = byId(x.id); return c ? rank(c.rarity) * 10 + (x.shiny ? 5 : 0) : -1; };
  function rollPack(packDef, demo = false) {
    ensure();
    const pool = poolFor(packDef);
    let slots = packDef.slots;
    const pityRank = pityOn() ? rank(PITY.rarity) : 99;
    const pityNow = pityOn() && (save.dry || 0) >= PITY.packs - 1 && pool.some((c) => rank(c.rarity) >= pityRank);
    if (pityNow) {   // bad-luck protection: the last slot is upgraded
      slots = slots.map((s, i) => (i === slots.length - 1 && rank(s.min) < pityRank ? { min: norm(PITY.rarity) } : s));
    }
    // God pack: every card epic or better
    const god = pool.some((c) => rank(c.rarity) >= HIT_RANK) && (forceGod || Math.random() < GOD_CHANCE * (packDef.godBoost || 1));
    const shinyGod = god && (forceGod === "shiny" || Math.random() < SHINY_GOD_SHARE);
    forceGod = false;
    if (god) slots = slots.map(() => ({ min: RARITY_KEYS[Math.min(RARITY_KEYS.length - 1, HIT_RANK)] }));
    // Charms from the shop: a Lucky Coin doubles luck, a Shiny Charm doubles the shiny chance (each for a few packs)
    const charms = save.charms = save.charms || {};
    const luckBoost = charms.luck > 0 ? 2 : 1, shinyBoost = charms.shiny > 0 ? 2 : 1;
    if (charms.luck > 0) charms.luck--;
    if (charms.shiny > 0) charms.shiny--;
    const pulls = slots.map((slot) => pull(slot.min, pool, god ? 3 : (packDef.luck || 1) * luckBoost)).filter(Boolean)
      .sort((a, b) => rank(a.rarity) - rank(b.rarity));
    // Shiny God Pack: every card is shiny. Otherwise about 1 in 5 packs has one shiny card.
    if (shinyGod) pulls.forEach((c, k) => { pulls[k] = { ...c, shiny: true }; });
    else if (pulls.length && Math.random() < Math.min(1, shinyChance(packDef) * shinyBoost)) { const k = Math.floor(Math.random() * pulls.length); pulls[k] = { ...pulls[k], shiny: true }; }
    // Graded pack: every card comes out already graded (and graded cards are worth more)
    if (packDef.graded) pulls.forEach((c, k) => {
      let roll = Math.random() * PACK_GRADES.reduce((t, x) => t + x[1], 0), gr = 5;
      for (const [gv, w] of PACK_GRADES) { roll -= w; if (roll <= 0) { gr = gv; break; } }
      pulls[k] = { ...c, graded: true, grade: gr };
    });
    const seen = {};
    const isNew = pulls.map((c) => { const n = !save.owned[c.id] && !seen[c.id]; seen[c.id] = 1; return n; });
    save.packs++;
    pulls.forEach((c) => {
      if (c.shiny) save.shiny[c.id] = (save.shiny[c.id] || 0) + 1;
      if (c.grade) {   // keep the best grade you have of each card
        const book = c.shiny ? (save.shinyGrades = save.shinyGrades || {}) : save.grades;
        book[c.id] = Math.max(book[c.id] || 0, c.grade);
      }
      if (rank(c.rarity) >= 1 || c.shiny) {   // your best pulls ever
        save.top.push({ id: c.id, shiny: !!c.shiny, pack: packDef.name, t: Date.now(), god, shinyGod });
        save.top.sort((a, b) => topScore(b) - topScore(a) || a.t - b.t); save.top.length = Math.min(save.top.length, 10);
      }
      save.owned[c.id] = (save.owned[c.id] || 0) + 1;
      save.best = Math.max(save.best, rank(c.rarity));
      save.counts[c.rarity] = (save.counts[c.rarity] || 0) + 1;
      if (rank(c.rarity) >= HIT_RANK) save.hits.unshift({ id: c.id, pack: packDef.name, t: Date.now() });
    });
    save.hits.length = Math.min(save.hits.length, 60);
    if (pityOn()) save.dry = pulls.some((c) => rank(c.rarity) >= pityRank) ? 0 : (save.dry || 0) + 1;
    if (god) save.gods = (save.gods || 0) + 1;
    if (shinyGod) save.shinyGods = (save.shinyGods || 0) + 1;
    if (!demo) {
      // Pull history: what came out of every pack, and how rare each card was
      save.history = save.history || [];
      save.history.unshift({ t: Date.now(), pack: packDef.name, god, shinyGod,
        cards: pulls.map((c) => ({ id: c.id, s: c.shiny ? 1 : 0, g: c.grade || 0, n: Math.round(packsPerCard(packDef, c)) || 0 })) });
      save.history.length = Math.min(save.history.length, 100);
      emit("pack", { pulls, isNew, pack: packDef, pity: pityNow, god, shinyGod });
    }
    return { pulls, isNew, god, shinyGod };
  }

  // demo = try the pack: everything happens on a copy of your save, so nothing is kept
  let demoMode = false;
  async function openPack(packDef, pack, demo = false) {
    spaceAction = null;
    lastPack = packDef;
    demoMode = demo;
    let rolled;
    if (demo) { const real = save, fg = forceGod; save = JSON.parse(JSON.stringify(real)); forceGod = false; try { rolled = rollPack(packDef, true); } finally { save = real; forceGod = fg; } }
    else { rolled = rollPack(packDef); store(); }
    const { pulls, isNew, god, shinyGod } = rolled;
    quietShiny = !!shinyGod;   // the banner already celebrated, so no big pop-up for every card
    if (god) await godBanner(shinyGod);
    if (speed === "instant") {
      const best = pulls.reduce((b, c) => (rank(c.rarity) > rank(b.rarity) ? c : b), pulls[0]);
      sfx.tear(); showSummary(pulls, isNew, false); celebrate(rarityOf(best));
      if (pulls.some((c) => c.shiny) && !shinyGod) setTimeout(() => shinyFx(pulls.filter((c) => c.shiny)), 500);
      return;
    }
    if (calm) { sfx.tear(); pack.classList.add("torn", "gone"); }
    else { pack.style.visibility = "hidden"; await ripFx(packDef, pack, pulls); }
    if (revealMode === "grid") { showSummary(pulls, isNew, true); if (pulls.some((c) => c.shiny) && !shinyGod) setTimeout(() => shinyFx(pulls.filter((c) => c.shiny)), calm ? 300 : 1600); }
    else showStack(pulls, isNew);
  }

  // =================== The pack rip ===================
  // The pack flies to the middle, shakes harder and harder (sparks leak out when there's a good card inside),
  // a glowing line tears across the top, the strip flies off and the cards rise out.
  function ripFx(packDef, fromEl, pulls) {
    const best = pulls.reduce((b, c) => (rank(c.rarity) > rank(b.rarity) ? c : b), pulls[0]);
    const r = rarityOf(best), heat = Math.min(4, r.hype || 0), shiny = pulls.some((c) => c.shiny);
    const glow = shiny ? "#7af6ff" : heat >= 1 ? (r.glow || "#ffffff") : "#ffffff";
    const fast = speed === "fast", T = (ms) => (fast ? ms * .45 : ms);
    const from = fromEl.getBoundingClientRect();
    const el = document.createElement("div");
    el.className = "rip"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Opening " + packDef.name);
    el.style.cssText = `--hit:${esc(glow)};--heat:${heat}`;
    const half = (cls) => `<div class="pack rip-half ${cls}" ${packAttrs(packDef)}>${packFace(packDef)}</div>`;
    el.innerHTML = `<div class="rip-dim"></div><div class="rip-rays" aria-hidden="true"></div>
      <div class="rip-stage">
        <div class="rip-cards" aria-hidden="true">${pulls.map((c, i) => `<i style="--i:${i};--n:${pulls.length}"></i>`).join("")}</div>
        <div class="rip-pack">${half("rip-body")}${half("rip-top")}<div class="rip-line" aria-hidden="true"></div>
          <div class="rip-leak" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => `<b style="--a:${i * 25.7}deg;--d:${(i % 5) * 110}ms"></b>`).join("")}</div></div>
      </div><p class="rip-skip">Tap to skip</p>`;
    document.body.appendChild(el);
    const pk = el.querySelector(".rip-pack"), to = pk.getBoundingClientRect();
    pk.style.setProperty("--fx", `${from.left + from.width / 2 - (to.left + to.width / 2)}px`);
    pk.style.setProperty("--fy", `${from.top + from.height / 2 - (to.top + to.height / 2)}px`);
    pk.style.setProperty("--fs", (from.width / to.width).toFixed(3));
    let skip = false, wake = null;
    const nap = (ms) => (skip ? Promise.resolve() : new Promise((res) => { wake = res; setTimeout(res, T(ms)); }));
    const stop = () => { skip = true; wake && wake(); };
    el.onclick = stop;
    const key = (e) => { if ([" ", "Enter", "Escape"].includes(e.key)) { e.preventDefault(); e.stopPropagation(); stop(); } };
    addEventListener("keydown", key, true);
    return (async () => {
      requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("in")));
      tone(140, 0, .3, "sine", .12);
      await nap(520);
      // build-up: three shakes, harder each time; a good pack leaks light
      for (let k = 1; k <= 3 && !skip; k++) {
        el.dataset.lvl = k; sfx.shake();
        if (heat >= 1 || shiny) { el.classList.add("leaking"); tone(300 + k * 120 + heat * 60, 0, .18, "triangle", .04); }
        await nap(k === 3 && heat >= 3 ? 700 : 430);
      }
      // the tear
      el.classList.add("tearing"); sfx.tear(); tone(900, 0, .25, "sawtooth", .025);
      await nap(380);
      el.classList.add("torn"); flash && heat >= 3 && !skip && flash();
      await nap(420);
      el.classList.add("rise"); sfx.flip();
      await nap(650);
    })().then(() => new Promise((res) => {
      removeEventListener("keydown", key, true);
      el.classList.add("bye"); setTimeout(() => { el.remove(); res(); }, skip ? 120 : 260);
    }));
  }
  // A ring and sparks bursting out of a card as it flips
  function burstAt(host, r, shiny) {
    const h = r.hype || 0; if (!h && !shiny) return;
    const b = document.createElement("div");
    b.className = "flip-burst" + (shiny ? " shiny" : "") + " h" + Math.min(4, h);
    b.style.setProperty("--glow", shiny ? "#7af6ff" : r.glow || "#fff");
    const n = 10 + Math.min(4, h) * 5;
    b.innerHTML = `<span class="ring"></span><span class="ring two"></span>${Array.from({ length: n }, (_, i) => `<i style="--a:${(i * 360) / n + Math.random() * 12}deg;--r:${90 + Math.random() * 90 + h * 25}px;--d:${Math.round(Math.random() * 120)}ms"></i>`).join("")}`;
    host.appendChild(b);
    setTimeout(() => b.remove(), 1300);
  }

  // Celebrate a card as it flips (shared by both reveal styles)
  // =================== The shiny reveal ===================
  function shinyFx(cards) {
    const list = [].concat(cards).filter(Boolean); if (!list.length) return Promise.resolve();
    const c = list.slice().sort((a, b) => rank(b.rarity) - rank(a.rarity))[0];
    const el = document.createElement("div");
    el.className = "shx"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Shiny card!");
    el.innerHTML = `<div class="shx-sky" aria-hidden="true"></div><div class="shx-rays" aria-hidden="true"></div>
      <div class="shx-stars" aria-hidden="true">${Array.from({ length: 28 }, (_, i) => `<i style="--a:${i * (360 / 28)}deg;--d:${(i % 7) * 60 + 700}ms;--r:${30 + (i % 4) * 9}vmin"></i>`).join("")}</div>
      <div class="shx-card"><div class="shx-spin">${cardHTML({ ...c, shiny: true })}</div></div>
      <div class="shx-title"><b>✦ SHINY ✦</b><span>${esc(c.name)}${list.length > 1 ? ` · and ${list.length - 1} more!` : ""}</span><small>Worth 5× · tap to continue</small></div>`;
    document.body.appendChild(el);
    // a sparkly rising arpeggio
    if (!calm) [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => tone(880 * Math.pow(2, n / 12), i * .07, .35, "triangle", .06));
    flash();
    setTimeout(() => confetti(calm ? 40 : 160, ["#7af6ff", "#ff9bf0", "#ffffff", "#fff6c9", "#b38cff"]), calm ? 0 : 900);
    emit("shiny", { cards: list });
    return new Promise((done) => {
      let gone = false;
      const end = () => { if (gone) return; gone = true; el.classList.add("bye"); removeEventListener("keydown", key, true); setTimeout(() => { el.remove(); done(); }, 350); };
      const key = (e) => { if ([" ", "Enter", "Escape"].includes(e.key)) { e.preventDefault(); e.stopPropagation(); end(); } };
      addEventListener("keydown", key, true);
      setTimeout(() => { el.onclick = end; }, calm ? 0 : 600);
      setTimeout(end, calm ? 1500 : 4200);
    });
  }
  let quietShiny = false;
  function godBanner(shiny) {
    const el = document.createElement("div");
    el.className = "god-banner" + (shiny ? " shiny-god" : "");
    el.innerHTML = shiny
      ? `<div><small>1 in 5,000</small><b>✦ SHINY ✦<br>GOD PACK</b><span>Every card is ${esc(RARITIES[RARITY_KEYS[HIT_RANK]].label)} or better… and every card is SHINY!</span></div>
         <div class="sg-stars" aria-hidden="true">${Array.from({ length: 30 }, (_, i) => `<i style="--a:${i * 12}deg;--d:${(i % 6) * 90}ms;--r:${30 + (i % 5) * 8}vmin"></i>`).join("")}</div>`
      : `<div><small>1 in 500</small><b>GOD PACK</b><span>Every card is ${esc(RARITIES[RARITY_KEYS[HIT_RANK]].label)} or better!</span></div>`;
    document.body.appendChild(el);
    sfx.charge(); flash();
    confetti(shiny ? 400 : 260, shiny ? ["#7af6ff", "#ff9bf0", "#ffffff", "#fff6c9", "#b38cff", "#8dffd9"] : ["#ffd84a", "#ffffff", "#ff4fd8", "#7af6ff"]);
    if (shiny && !calm) [0, 4, 7, 12, 16, 19, 24, 28, 31].forEach((n, i) => tone(660 * Math.pow(2, n / 12), i * .08, .4, "triangle", .06));
    if (shiny) setTimeout(() => confetti(calm ? 60 : 300, ["#7af6ff", "#ff9bf0", "#ffffff", "#ffd84a"]), calm ? 0 : 1400);
    return new Promise((r) => { const end = () => { el.classList.add("bye"); setTimeout(() => { el.remove(); r(); }, 300); }; el.onclick = end; setTimeout(end, calm ? 900 : shiny ? 4200 : 2600); });
  }
  function celebrate(r) {
    emit("celebrate", r);
    const h = r.hype || 0;
    if (!h) return;
    sfx.hype(h);
    if (h >= 2) confetti(h >= 4 ? 420 : h >= 3 ? 220 : 90, [r.glow || "#fff", "#ffffff", "#ff2e7e", "#7af6ff"]);
    if (h >= 3) flash();
    if (h >= 4) {   // Impossible: a second flash, more confetti and a deep boom
      setTimeout(flash, 450); setTimeout(() => confetti(300, ["#7af6ff", "#ff4fd8", "#ffd84a", "#ffffff", "#b38cff"]), 600);
      tone(55, 0, 1.4, "sawtooth", .12); tone(82, .05, 1.2, "sine", .1);
      document.body.classList.add("quake"); setTimeout(() => document.body.classList.remove("quake"), 700);
    }
  }

  // =================== 2. Reveal one card at a time ===================
  function showStack(pulls, isNew) {
    $("stage").innerHTML = `<div class="table">
      <div class="call" id="call" aria-live="polite">Tap the stack to reveal</div>
      <button class="pile" id="pile" aria-label="Reveal the next card">
        ${pulls.map((c, i) => `<div class="pb back" style="--i:${pulls.length - 1 - i}"></div>`).join("")}
      </button>
      <div class="ks-bar" id="ksBar" hidden></div>
      <div class="got" id="got"></div>
      <div class="actions" style="margin-top:4px"><button class="btn alt" id="skip">Reveal all</button></div>
      ${demoMode ? '<p class="demo-note">🧪 Demo open · these cards aren\'t kept</p>' : ""}
    </div>`;

    let next = 0, current = null, busy = false, skipping = false;
    const pile = $("pile"), call = $("call"), soldIdx = new Set();
    // Keep or Sell each card as it's revealed
    const ksBar = $("ksBar");
    const showKs = (i) => {
      if (!CO || demoMode || skipping) { ksBar.hidden = true; return; }
      const c = pulls[i];
      ksBar.hidden = false;
      ksBar.innerHTML = `<button type="button" class="btn small ks-keep" id="ksKeep">✓ Keep</button><button type="button" class="btn small alt ks-sell" id="ksSell">Sell ${coinTag(sellValue(c))}</button>`;
      $("ksKeep").onclick = (e) => { e.stopPropagation(); step(); };
      $("ksSell").onclick = (e) => {
        e.stopPropagation(); if (soldIdx.has(i)) return;
        const v = sellOne(c); if (!v) { toast("Can't sell that one."); return; }
        soldIdx.add(i); current && current.big.classList.add("sold-out"); tone(1200, 0, .08, "triangle", .05);
        ksBar.innerHTML = `<span class="ks-sold">Sold +${fmt(v)}</span>`; store(); setTimeout(step, calm ? 0 : 380);
      };
    };

    async function reveal() {
      const card = pulls[next], r = rarityOf(card), h = r.hype || 0, fresh = isNew[next];
      // take the top card off the pile
      const backs = pile.querySelectorAll(".pb");
      backs[backs.length - 1]?.remove();
      next++;
      const big = document.createElement("div");
      big.className = "big" + (r.shine ? " shine" : "");
      big.style.setProperty("--glow", r.glow || "#fff");
      big.innerHTML = `<div class="flip"><div class="face back"></div><div class="face front">${cardHTML(card)}</div></div>`;
      big.onpointermove = (e) => {
        const b = big.getBoundingClientRect();
        big.style.setProperty("--hx", ((e.clientX - b.left) / b.width) * 100 + "%");
        big.style.setProperty("--hy", ((e.clientY - b.top) / b.height) * 100 + "%");
      };
      pile.append(big);
      current = { big, card };
      call.className = "call"; call.style.removeProperty("--glow");

      // build-up before a shiny or rare card flips
      if (card.shiny && !skipping && !quietShiny) {
        call.textContent = "✦ Something's sparkling… ✦";
        call.className = "call shiny-call";
        big.classList.add("charge", "shiny-charge");
        [0, 3, 7].forEach((n, i) => tone(1320 * Math.pow(2, n / 12), i * .12, .2, "sine", .05));
        await wait(calm ? 0 : 1100);
        big.classList.remove("charge", "shiny-charge");
      } else if (h > 0 && r.glow && !skipping) {
        call.textContent = h >= 4 ? "Wait… this can't be…" : h >= 3 ? "Something huge…" : h >= 2 ? "It's shimmering…" : "Ooh…";
        big.classList.add("charge", "h" + h);
        sfx.charge();
        await wait(calm ? 0 : 500 + h * 300 + (h >= 4 ? 1200 : 0));
        big.classList.remove("charge", "h" + h);
      }

      sfx.flip();
      big.classList.add("open");
      if (!skipping) setTimeout(() => burstAt(big, r, card.shiny), calm ? 0 : 220);
      await wait(skipping ? 120 : 350);

      // celebrate
      if (card.shiny) {
        big.classList.add("is-shiny-big");
        if (!skipping && !quietShiny) await shinyFx(card);
        call.className = "call loud shiny-call";
        call.textContent = "✦ SHINY " + r.label.toUpperCase() + "! ✦" + (fresh ? " New!" : "");
        if (h > 0 && !skipping) celebrate(r);
      } else if (h > 0 && !skipping) {
        call.className = "call loud"; call.style.setProperty("--glow", r.glow || "#fff");
        call.textContent = r.label.toUpperCase() + "!" + (fresh ? " New!" : "");
        if (h >= 2) { const rays = document.createElement("div"); rays.className = "rays"; rays.style.setProperty("--glow", r.glow || "#fff"); pile.append(rays); }
        celebrate(r);
      } else {
        call.textContent = r.label + (fresh ? " · New!" : "");
      }
      if (next === pulls.length && !skipping) call.textContent += "  (tap to finish)";
      showKs(next - 1);
    }

    function tuck() {
      // move the shown card down into the row underneath
      if (!current) return;
      ksBar.hidden = true;
      const { big, card } = current;
      pile.querySelector(".rays")?.remove();
      big.classList.add("leave");
      setTimeout(() => big.remove(), 280);
      const tiny = document.createElement("div");
      tiny.className = "tiny" + (rarityOf(card).shine ? " shine" : "") + (big.classList.contains("sold-out") ? " sold" : "");
      tiny.innerHTML = `<div>${cardHTML(card)}</div>`;
      $("got").append(tiny);
      current = null;
    }

    async function step() {
      if (busy) return;
      busy = true;
      tuck();
      if (next < pulls.length) { await reveal(); busy = false; }
      else { spaceAction = null; await wait(250); showSummary(pulls, isNew, false, soldIdx); }
    }

    pile.onclick = step;
    spaceAction = step;
    $("skip").onclick = async () => {
      if (skipping) return;
      skipping = true; spaceAction = null;
      $("skip").disabled = true;
      while (busy) await wait(50);
      busy = true;
      while (next < pulls.length) { tuck(); await reveal(); await wait(120); }
      tuck(); await wait(250);
      showSummary(pulls, isNew, false, soldIdx);
    };
  }

  // =================== 3. Summary (and the "All at once" reveal) ===================
  const badge = (r) => `<span class="rbadge" style="--glow:${esc(r.glow || "#8e9ab0")}">${esc(r.label)}</span>`;

  async function showSummary(pulls, isNew, animate = false, preSold = null) {
    const demo = demoMode;
    spaceAction = null;
    const bestRank = Math.max(...pulls.map((c) => rank(c.rarity)));
    $("stage").innerHTML = `<div class="results">
      <div class="results-head"><h2>${esc(lastPack ? lastPack.name : "Pack")} contents</h2>
        ${animate ? '<button type="button" class="btn alt small" id="skipGrid">Skip</button>' : ""}</div>
      <div class="spread">${pulls.map((c, i) => {
        const r = rarityOf(c), best = rank(c.rarity) === bestRank && (r.hype || 0) > 0;
        return `<div>
          <div data-id="${esc(c.id)}" class="slot${animate ? "" : " open"}${r.shine ? " shine" : ""}${best ? " best" : ""}" style="--glow:${esc(r.glow || "#fff")}">
            <div class="flip"><div class="face back"></div><div class="face front">${cardHTML(c)}${badge(r)}</div></div>
          </div>
          <div class="tag"${animate ? "" : ' style="opacity:1"'}>${isNew[i] ? '<span class="newtag">New!</span>' : "&nbsp;"}
            ${CO && !demo ? `<button type="button" class="sell-btn" data-sell="${i}">Sell ${coinTag(sellValue(c))}</button>` : ""}</div></div>`;
      }).join("")}</div>
      ${demo ? '<p class="demo-note big">🧪 That was a demo, so these cards weren\'t kept. Like what you saw?</p>' : ""}
      <div class="actions" id="resultActions"${animate ? " hidden" : ""}>
        ${demo && lastPack ? `<button class="btn" id="again">Open it for real${CO ? " · " + coinTag(priceOf(lastPack)) : ""}</button><button class="btn alt" id="demoAgain">🧪 Demo again</button>` : ""}
        ${!demo && lastPack ? `<button class="btn" id="again">Open another ${esc(lastPack.name)}${CO ? " · " + coinTag(priceOf(lastPack)) : ""}</button>` : ""}
        <button class="btn alt" id="choose">Back to pack</button>
        <button class="btn alt" id="allPacks">All packs</button>
        <button class="btn alt" id="copyPull">Copy pull</button>
        <button class="btn alt" id="sharePull">Share picture</button>
        ${CO && !demo ? `<button class="btn alt" id="sellAll">Sell all ${coinTag(pulls.reduce((t, c) => t + sellValue(c), 0))}</button>` : ""}</div></div>`;
    const slots = [...document.querySelectorAll("#stage .slot")];
    slots.forEach((slot) => {
      slot.onpointermove = (e) => {
        const b = slot.getBoundingClientRect();
        slot.style.setProperty("--hx", ((e.clientX - b.left) / b.width) * 100 + "%");
        slot.style.setProperty("--hy", ((e.clientY - b.top) / b.height) * 100 + "%");
      };
    });

    if (animate) {
      // flip the cards over one after another; rare ones glow first
      let skip = false;
      $("skipGrid").onclick = () => { skip = true; };
      spaceAction = () => { skip = true; };
      for (let i = 0; i < slots.length; i++) {
        const r = rarityOf(pulls[i]), h = r.hype || 0;
        if (!skip && h > 0 && r.glow) { slots[i].classList.add("charge"); sfx.charge(); await wait(calm ? 0 : 350 + h * 250); slots[i].classList.remove("charge"); }
        slots[i].classList.add("open");
        if (!skip) setTimeout(() => burstAt(slots[i], r, pulls[i].shiny), calm ? 0 : 200);
        slots[i].nextElementSibling.style.opacity = 1;
        if (!skip) { sfx.flip(); celebrate(r); await wait(calm ? 0 : 260); }
      }
      $("skipGrid")?.remove();
      $("resultActions").hidden = false;
    }

    renderBinder();
    const again = $("again");
    if (again) { again.onclick = () => window.CardGame.openNow(lastPack); again.focus({ preventScroll: true }); }
    if ($("demoAgain")) $("demoAgain").onclick = () => openDemo(lastPack);
    $("choose").onclick = () => { const i = allPacks().indexOf(lastPack); if (i >= 0) showPackPage(i, false); else showPack(); };
    $("allPacks").onclick = () => { history.pushState(null, "", location.pathname + location.search); showPack(); };
    $("sharePull").onclick = () => window.CardFeatures && window.CardFeatures.sharePull(pulls, lastPack ? lastPack.name : "Pack");
    $("copyPull").onclick = async () => {
      const best = [...pulls].sort((a, b) => rank(b.rarity) - rank(a.rarity));
      const text = `I opened a ${lastPack ? lastPack.name : ""} pack in ${SET.name} and pulled:\n`
        + best.map((c) => `${rarityOf(c).symbol} ${c.name} (${rarityOf(c).label})`).join("\n") + `\n${location.href.split("#")[0]}`;
      try { await navigator.clipboard.writeText(text); toast("Pull copied! Paste it anywhere to share."); }
      catch (e) { toast("Couldn't copy here. Your browser blocked it."); }
    };
    if (CO && !demo) {
      const sold = new Set();
      const sellAt = (i) => {
        if (sold.has(i)) return 0;
        sold.add(i);
        const v = sellOne(pulls[i]);
        const btn = document.querySelector(`#stage [data-sell="${i}"]`);
        btn.disabled = true; btn.innerHTML = `Sold +${fmt(v)}`;
        btn.closest(".tag").previousElementSibling.classList.add("sold");
        return v;
      };
      const paintSellAll = () => {
        const left = pulls.reduce((t, c, i) => t + (sold.has(i) ? 0 : sellValue(c)), 0), b = $("sellAll");
        if (!b) return;
        b.disabled = !left; b.innerHTML = left ? `Sell all ${coinTag(left)}` : "All sold";
      };
      document.querySelectorAll("#stage [data-sell]").forEach((b) => { b.onclick = () => { sellAt(+b.dataset.sell); paintSellAll(); renderBinder(); }; });
      if (preSold) preSold.forEach((i) => {   // sold while revealing
        sold.add(i); const btn = document.querySelector(`#stage [data-sell="${i}"]`);
        if (btn) { btn.disabled = true; btn.innerHTML = "Sold"; btn.closest(".tag").previousElementSibling.classList.add("sold"); }
      });
      paintSellAll();
      $("sellAll").onclick = () => {
        let total = 0; pulls.forEach((c, i) => { total += sellAt(i); });
        paintSellAll(); renderBinder();
        if (total) toast(`Sold the whole pack for ${fmt(total)} coins.`);
      };
    }
    spaceAction = lastPack ? () => window.CardGame.openNow(lastPack) : showPack;
    demoMode = false;
  }

  // =================== Booster box: open 10 packs at once ===================
  // opt.free = the packs are already paid for (built into a product, or your free packs); opt.label names them
  function openBox(packDef, n = 10, opt = {}) {
    if (!packDef || n < 1) return;
    if (opt.free) {}
    else if (opt.price != null) { if (!spend(opt.price)) return; }
    else if (n === 10 && adv().boxes > 0) { adv().boxes--; store(); }
    else if (!spend(boxPrice(packDef, n))) return;
    lastPack = packDef;
    const all = [], fresh = new Set(), byPack = [];
    let sg = false;
    for (let i = 0; i < n; i++) {
      const { pulls, isNew, shinyGod } = rollPack(packDef);
      if (shinyGod) sg = true;
      byPack.push(pulls);
      pulls.forEach((c, j) => { all.push(c); if (isNew[j]) fresh.add(c.id); });
    }
    store(); renderBinder();
    emit("box", { n, cards: all });
    if ($("boxDlg").open) $("boxDlg").close();
    boxFx(packDef, byPack, fresh, opt).then(() => (sg ? godBanner(true) : shinyFx(all.filter((c) => c.shiny)))).then(() => boxResults(packDef, n, all, fresh, opt));
  }

  // Fit any number of packs on screen: 5 across for a normal box, more for big ones
  function packGrid(n) {
    if (n <= 10) return "";
    const cols = Math.min(10, Math.ceil(Math.sqrt(n * 1.8))), rows = Math.ceil(n / cols);
    return `grid-template-columns:repeat(${cols}, min(150px, ${(86 / cols).toFixed(2)}vw, ${(62 / rows * 5 / 7).toFixed(2)}vh));gap:min(10px, 1.2vw)`;
  }
  // Safety net: never leave the page unable to scroll. If the scroll lock is on but no
  // box or product animation is showing, take the lock off.
  new MutationObserver(() => {
    if (document.body.classList.contains("bx-lock") && !document.querySelector(".bx:not(.bye), .ubx:not(.bye)")) document.body.classList.remove("bx-lock");
  }).observe(document.body, { childList: true });
  // =================== The box-opening show ===================
  async function boxFx(packDef, byPack, fresh, opt = {}) {
    if (speed === "instant" || calm) return;
    const bestOf = (p) => p.slice().sort((a, b) => rank(b.rarity) - rank(a.rarity))[0];
    const bests = byPack.map(bestOf);
    const top = bests.slice().sort((a, b) => rank(b.rarity) - rank(a.rarity))[0];
    const tr = rarityOf(top), heat = Math.min(4, tr.hype || 0);
    const fx = document.createElement("div");
    fx.className = "bx"; fx.id = "boxFx";
    fx.setAttribute("role", "dialog"); fx.setAttribute("aria-label", "Opening a booster box");
    fx.style.cssText = `--pack:${packDef.color || "#ffc929"};--pack2:${packDef.color2 || packDef.color || "#ffc929"};--hit:${tr.glow || "#ffffff"};--heat:${heat}`;
    fx.innerHTML = `<div class="bx-rays" aria-hidden="true"></div>
      <div class="bx-box"><div class="bx-lid"><span></span></div><div class="bx-front"><b>${esc(packDef.name)}</b><small>${esc(opt.label || "Booster box")} · ${byPack.length} packs</small></div><div class="bx-seam"></div></div>
      <div class="bx-packs" style="${packGrid(byPack.length)}">${bests.map((c, k) => `<div class="bx-pack" style="--k:${k}"><div class="bx-flip">
        <div class="bx-pf"><i class="bx-crimp"></i><b>${esc(packDef.name)}</b><i class="bx-crimp b"></i></div>
        <div class="bx-pb${rank(c.rarity) >= HIT_RANK ? " hit" : ""}" style="--glow:${esc(rarityOf(c).glow || "#8e9ab0")}"><div class="mini">${cardHTML(c)}</div>${badge(rarityOf(c))}${fresh.has(c.id) ? '<em class="bx-new">New!</em>' : ""}</div>
      </div></div>`).join("")}</div>
      <div class="bx-foot"><button type="button" class="btn" id="bxGo" hidden>See all cards</button><p class="bx-skip">Tap anywhere to skip</p></div>`;
    document.body.appendChild(fx);
    document.body.classList.add("bx-lock");
    let skip = false, wake = null;
    const nap = (ms) => skip ? Promise.resolve() : new Promise((r) => { wake = r; setTimeout(r, speed === "fast" ? ms * .4 : ms); });
    let finished = false, leave;
    const left = new Promise((r) => { leave = r; });
    const exit = () => { fx.classList.add("bye"); document.body.classList.remove("bx-lock"); setTimeout(() => fx.remove(), 250); removeEventListener("keydown", key, true); leave(); };
    const key = (e) => { if (e.key === " " || e.key === "Enter" || e.key === "Escape") { e.preventDefault(); e.stopPropagation(); finished ? exit() : (skip = true, wake && wake()); } };
    addEventListener("keydown", key, true);
    fx.onclick = () => { if (finished) exit(); else { skip = true; if (wake) wake(); } };

    // 1. The box drops in
    requestAnimationFrame(() => fx.classList.add("in"));
    tone(90, .25, .25, "sine", .2);
    await nap(700);
    // 2. It shakes; better hits glow and shake harder
    fx.classList.add("shaking");
    for (let s = 0; s < 3 && !skip; s++) { sfx.shake(); fx.style.setProperty("--lvl", s + 1); await nap(420); }
    // 3. The lid blasts off and the packs fly out
    fx.classList.remove("shaking"); fx.classList.add("burst");
    sfx.tear(); tone(180, 0, .5, "sawtooth", .06);
    const box = fx.querySelector(".bx-box").getBoundingClientRect(), bx = box.left + box.width / 2, by = box.top + box.height / 2;
    fx.querySelectorAll(".bx-pack").forEach((p) => {
      const r = p.getBoundingClientRect();
      p.style.setProperty("--fx", `${bx - (r.left + r.width / 2)}px`);
      p.style.setProperty("--fy", `${by - (r.top + r.height / 2)}px`);
      p.style.setProperty("--fr", `${Math.round(Math.random() * 60 - 30)}deg`);
    });
    fx.classList.add("out");
    await nap(1000);
    // 4. Flip every pack to show its best card, saving the best for last
    const order = bests.map((c, k) => k).sort((a, b) => rank(bests[a].rarity) - rank(bests[b].rarity));
    const packs = fx.querySelectorAll(".bx-pack");
    for (const k of order) {
      const c = bests[k], last = k === order[order.length - 1];
      if (last && !skip && heat >= 2) { fx.classList.add("tease"); sfx.charge(); await nap(800); fx.classList.remove("tease"); }
      packs[k].classList.add("flip");
      if (!skip) { sfx.flip(); if (rank(c.rarity) >= HIT_RANK) tone(660 + rank(c.rarity) * 120, .05, .2, "sine", .1); }
      await nap(last ? 300 : 170);
    }
    if (skip) packs.forEach((p) => p.classList.add("flip"));
    fx.classList.add("done");
    celebrate(tr);
    finished = true;
    const go = $("bxGo"); go.hidden = false; go.focus();
    fx.querySelector(".bx-skip").textContent = "Tap anywhere to see all your cards";
    return left;
  }

  function boxResults(packDef, n, all, fresh, opt = {}) {
    const counts = RARITY_KEYS.map((k) => [RARITIES[k], all.filter((c) => c.rarity === k).length]);
    const hits = all.filter((c) => rank(c.rarity) >= HIT_RANK).sort((a, b) => rank(b.rarity) - rank(a.rarity));
    const top = hits[0] ? rarityOf(hits[0]) : null;
    $("boxBody").innerHTML = `
      <p class="box-sum">${opt.label ? `<b>${esc(opt.label)}</b> · ` : ""}<b>${n} ${esc(packDef.name)} pack${n === 1 ? "" : "s"}</b> · ${all.length} cards · ${fresh.size} new to your collection</p>
      <div class="rar-row">${counts.map(([r, k]) => `<span class="rar-chip" style="--glow:${esc(r.glow || "#8e9ab0")}"><i></i>${esc(r.label)} <b>${k}</b></span>`).join("")}</div>
      <h3>Hits <span class="muted">(${hits.length})</span></h3>
      ${hits.length ? `<div class="hit-grid in-dlg">${hits.map((c) => hitHTML(c, fresh.has(c.id) ? "New!" : "")).join("")}</div>`
        : `<p class="muted">No rare cards in this box. Unlucky!</p>`}
      <div class="actions">${opt.free ? "" : `<button class="btn" id="boxAgain">Open another box${CO ? " · " + coinTag(boxPrice(packDef, n)) : ""}</button>`}
        ${CO ? `<button class="btn alt" id="boxSell">Sell everything ${coinTag(all.reduce((t, c) => t + sellValue(c), 0))}</button>` : ""}<button class="btn alt" data-close>Done</button></div>`;
    const d = $("boxDlg");
    if (!d.open) d.showModal();
    d.querySelector(".dlg-body, #boxBody").scrollTop = 0;
    if ($("boxAgain")) $("boxAgain").onclick = () => openBox(packDef, n);
    if (CO) $("boxSell").onclick = () => {
      let total = 0; all.forEach((c) => { total += sellOne(c); });
      const b = $("boxSell"); b.disabled = true; b.textContent = `Sold for ${fmt(total)} coins`;
      renderBinder();
    };
    if (top && (speed === "instant" || calm)) { sfx.charge(); setTimeout(() => celebrate(top), 300); }
  }

  // =================== Card hits & stats ===================
  const hitHTML = (c, note = "") => {
    const r = rarityOf(c);
    return `<div class="hit${r.shine ? " shine" : ""}" data-id="${esc(c.id)}"><div class="hit-card">${cardHTML(c)}${badge(r)}</div>
      ${note ? `<small>${esc(note)}</small>` : ""}</div>`;
  };
  function renderHits() {
    const list = save.hits.map((h) => ({ h, c: byId(h.id) })).filter((x) => x.c);
    $("hitCount").textContent = list.length ? `${list.length} hit${list.length === 1 ? "" : "s"}` : "";
    $("hits").innerHTML = list.length ? list.slice(0, 30).map(({ h, c }) => hitHTML(c, "from " + h.pack)).join("")
      : `<div class="hits-empty"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12l-1 4H7zM7 7h10v14H7z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>
        <b>No card hits yet</b><span>${esc(RARITIES[RARITY_KEYS[HIT_RANK]].label)} and better pulls will show up here as you open packs.</span></div>`;
  }

  function showStats() {
    const CARDS = live(), total = RARITY_KEYS.reduce((t, k) => t + (save.counts[k] || 0), 0);
    const found = CARDS.filter((c) => save.owned[c.id]).length;
    $("statsBody").innerHTML = `
      <div class="stat-grid">
        <div><span>Packs opened</span><b>${save.packs}</b></div>
        <div><span>Cards pulled</span><b>${total}</b></div>
        <div><span>Found</span><b>${found} / ${CARDS.length}</b></div>
        <div><span>Best pull</span><b>${save.best < 0 ? "—" : esc(RARITIES[RARITY_KEYS[save.best]].label)}</b></div>
        ${CO ? `<div><span>Coins spent</span><b>${fmt(save.spent || 0)}</b></div><div><span>Coins earned</span><b>${fmt(save.earned || 0)}</b></div>` : ""}
      </div>
      <h3>Your pulls by rarity</h3>
      <div class="rate-list">${RARITY_KEYS.map((k) => {
        const n = save.counts[k] || 0, p = total ? n / total : 0, r = RARITIES[k];
        return `<div class="rate"><span>${esc(r.symbol)} ${esc(r.label)}</span><span class="bar"><i style="width:${Math.max(p ? 2 : 0, p * 100)}%;background:${esc(r.glow || "#8e9ab0")}"></i></span>
          <b>${n}</b><em>${total ? (p * 100 < 1 && p > 0 ? (p * 100).toFixed(1) : Math.round(p * 100)) + "%" : "—"}</em></div>`;
      }).join("")}</div>
      ${total ? "" : '<p class="muted">Open some packs to see your pull rates.</p>'}`;
    $("statsDlg").showModal();
  }

  // =================== Header banner ===================
  function renderHero() {
    const imgs = live().map((c) => c.image).filter(Boolean);
    $("heroCollage").innerHTML = imgs.length ? Array.from({ length: 14 }, (_, i) =>
      `<div class="hc"><img src="${esc(imgs[i % imgs.length])}" alt="" onerror="this.remove()"></div>`).join("") : "";
  }

  // =================== Binder ===================
  let filter = "All", setKey = null, bookMode = false, bookPage = 0;
  function renderBinder() {
    ensure();
    const CARDS = live();
    const found = CARDS.filter((c) => save.owned[c.id]).length;
    $("sPacks").textContent = save.packs;
    $("sFound").textContent = found;
    $("sFoundOf").textContent = " / " + CARDS.length;
    $("sTotal").textContent = CARDS.length;
    $("binderSub").textContent = `${found} of ${CARDS.length} cards found · ${save.packs} pack${save.packs === 1 ? "" : "s"} opened`
      + (CO ? ` · collection worth ${fmt(CARDS.reduce((t, c) => t + (save.owned[c.id] || 0) * sellValue(c), 0))} coins` : "");
    $("sBest").textContent = save.best < 0 ? "—" : RARITIES[RARITY_KEYS[save.best]].label;

    const types = [...new Set(CARDS.map((c) => c.type))];
    $("filters").innerHTML = ["All", "Owned", ...types]
      .map((f) => `<button class="chip" aria-pressed="${f === filter}" data-f="${esc(f)}">${esc(f)}</button>`).join("");

    // One set per pack
    const packs = allPacks().filter((p) => !p.limited);
    if (setKey && setKey !== "shiny" && setKey !== "promo" && !packs.some((p, j) => packKey(p, j) === setKey)) setKey = null;
    const shinyView = setKey === "shiny";
    const shinyFound = CARDS.filter((c) => shinyOf(c.id)).length, shinyCopies = CARDS.reduce((t, c) => t + shinyOf(c.id), 0);
    const setTile = (p, j) => {
      const pool = poolFor(p), got = pool.filter((c) => save.owned[c.id]).length, full = pool.length && got === pool.length, key = packKey(p, j);
      return `<button type="button" class="set-tile${full ? " full" : ""}" data-set="${esc(key)}" aria-pressed="${setKey === key}">
        <span class="set-pack" style="--pack:${esc(p.color || "#ffc929")};--pack2:${esc(p.color2 || p.color || "#ffc929")}"><i></i><b>${esc(p.name.slice(0, 12))}</b><i class="b"></i></span>
        <span class="set-info"><b>${esc(p.name)}</b><small>${got} / ${pool.length} cards${full ? " · ✓ Complete" : ""}</small>
        <span class="lvbar"><i style="width:${pool.length ? (got / pool.length) * 100 : 0}%"></i></span></span></button>`;
    };
    const fullSets = packs.filter((p) => { const pool = poolFor(p); return pool.length && pool.every((c) => save.owned[c.id]); }).length;
    $("sets").innerHTML = packs.length ? `<div class="sets-head"><h3>Sets</h3><span class="muted">${fullSets} of ${packs.length} complete</span></div>
      <div class="sets-row"><button type="button" class="set-tile all" data-set="" aria-pressed="${!setKey}"><span class="set-pack all"><b>All</b></span>
        <span class="set-info"><b>All cards</b><small>${found} / ${CARDS.length} cards</small><span class="lvbar"><i style="width:${CARDS.length ? (found / CARDS.length) * 100 : 0}%"></i></span></span></button>
        ${CARDS.some((c) => c.promo) ? (() => { const pr = CARDS.filter((c) => c.promo), got = pr.filter((c) => save.owned[c.id]).length;
          return `<button type="button" class="set-tile promo-tile${got === pr.length ? " full" : ""}" data-set="promo" aria-pressed="${setKey === "promo"}"><span class="set-pack promo-pack"><b>★</b></span>
          <span class="set-info"><b>★ Promos</b><small>${got} / ${pr.length} promo${pr.length === 1 ? "" : "s"}${got === pr.length ? " · ✓ Complete" : ""}</small><span class="lvbar"><i style="width:${(got / pr.length) * 100}%"></i></span></span></button>`; })() : ""}
        <button type="button" class="set-tile shiny-tile${shinyFound && shinyFound === CARDS.length ? " full" : ""}" data-set="shiny" aria-pressed="${shinyView}"><span class="set-pack shiny-pack"><b>✦</b></span>
          <span class="set-info"><b>✦ Shinies</b><small>${shinyFound} / ${CARDS.length} shiny${shinyFound && shinyFound === CARDS.length ? " · ✓ Complete" : ""}</small><span class="lvbar shiny-bar"><i style="width:${CARDS.length ? (shinyFound / CARDS.length) * 100 : 0}%"></i></span></span></button>
        ${packs.map(setTile).join("")}</div>` : "";
    const promoView = setKey === "promo";
    const setIdx = setKey && !promoView ? packs.findIndex((p, j) => packKey(p, j) === setKey) : -1;
    const setPool = promoView ? new Set(CARDS.filter((c) => c.promo).map((c) => c.id)) : setIdx >= 0 ? new Set(poolFor(packs[setIdx]).map((c) => c.id)) : null;
    $("setBar").innerHTML = promoView ? `<div class="set-bar promo-setbar"><div><b>★ Promo cards</b>
      <span class="muted">Promos never come out of packs. Get them from products in the Card shop, reward codes and events.</span></div></div>` : shinyView ? `<div class="set-bar shiny-setbar"><div><b>✦ Your shiny collection</b>
      <span class="muted">${shinyFound} of ${CARDS.length} found · ${shinyCopies} shiny card${shinyCopies === 1 ? "" : "s"} in all · about 1 in 5 packs has a shiny</span></div>
      ${CO ? `<span class="muted">Worth ${coinTag(CARDS.reduce((t, c) => t + shinyOf(c.id) * sellValue({ ...c, shiny: true }), 0))}</span>` : ""}</div>`
      : setIdx >= 0 ? `<div class="set-bar"><div><b>${esc(packs[setIdx].name)} set</b>
      <span class="muted">${[...setPool].filter((id) => save.owned[id]).length} of ${setPool.size} found</span></div>
      <button type="button" class="btn small" data-openset="${setIdx}">Open this pack</button></div>` : "";
    // Selling: only duplicates (cards you have a spare copy of), and the search box
    const sq = selling ? sellQ.trim().toLowerCase() : "";
    const list = CARDS.filter((c) => (!setPool || setPool.has(c.id)) && (filter === "All" || (filter === "Owned" ? (shinyView ? shinyOf(c.id) : save.owned[c.id]) : c.type === filter))
      && (!selling || spareNormal(c.id) > 0) && (!sq || c.name.toLowerCase().includes(sq)))
      .sort((a, b) => setPool || shinyView ? (shinyView ? (shinyOf(b.id) ? 1 : 0) - (shinyOf(a.id) ? 1 : 0) : 0) || rank(b.rarity) - rank(a.rarity) : 0);
    const tiles = list.map((c) => {
      if (shinyView && !selling) {   // the shiny collection: every card's shiny version
        const sh = shinyOf(c.id), sg = (save.shinyGrades || {})[c.id];
        return sh ? `<div class="mini shine shiny-pocket" data-id="${esc(c.id)}" tabindex="0" role="button" aria-label="Look at shiny ${esc(c.name)}">
            ${sh > 1 ? `<span class="count">×${sh}</span>` : ""}${cardHTML({ ...c, shiny: true, graded: !!sg })}</div>`
          : `<div class="mini missing shiny-missing" aria-label="Shiny ${esc(c.name)} not found yet">${cardHTML(c, true)}<span class="shiny-need">✦ ${save.owned[c.id] ? esc(c.name) : "???"}<small>Not found</small></span></div>`;
      }
      const n = save.owned[c.id] || 0;
      const k = selling ? basket[c.id] || 0 : 0, sh = shinyOf(c.id), fav = save.fav.includes(String(c.id));
      const shown = n ? { ...c, shiny: sh > 0, graded: true } : c;
      return `<div class="mini${n ? "" : " missing"}${rarityOf(c).shine || sh ? " shine" : ""}${k ? " picked" : ""}"${n ? ` data-id="${esc(c.id)}" tabindex="0" role="button" aria-label="${selling ? `Pick ${esc(c.name)} to sell` : `Look at ${esc(c.name)}`}"` : ""}>
        ${n > 1 ? `<span class="count">×${n}</span>` : ""}${fav ? '<span class="fav-star" title="In your showcase">★</span>' : ""}${cardHTML(shown, !n)}
        ${selling && n ? `<span class="sell-tag">${k ? `Selling ${k}${n > 1 ? ` of ${n}` : ""}<button type="button" class="sell-minus" data-minus="${esc(c.id)}" aria-label="Sell one fewer">−</button>` : `+ ${coinTag(sellValue(c))}`}</span>` : ""}</div>`;
    });
    $("viewMode").innerHTML = `<button type="button" class="chip" data-view="grid" aria-pressed="${!bookMode}">Grid</button><button type="button" class="chip" data-view="book" aria-pressed="${bookMode}">Binder</button>`;
    if (bookMode && tiles.length && !selling) {
      const per = 9, pages = [];
      for (let i = 0; i < tiles.length; i += per) pages.push(tiles.slice(i, i + per));
      const spread = innerWidth > 900 ? 2 : 1, last = Math.max(0, Math.ceil(pages.length / spread) - 1);
      bookPage = Math.min(bookPage, last);
      const shown = pages.slice(bookPage * spread, bookPage * spread + spread);
      $("grid").className = "book";
      $("grid").innerHTML = `<div class="book-pages">${shown.map((p, j) => `<div class="book-page"><div class="pockets">${p.join("")}${'<div class="pocket-empty"></div>'.repeat(per - p.length)}</div>
          <span class="pg-no">Page ${bookPage * spread + j + 1} of ${pages.length}</span></div>`).join("")}</div>
        <div class="book-nav"><button type="button" class="btn small alt" data-pg="-1" ${bookPage ? "" : "disabled"}>← Previous</button>
          <button type="button" class="btn small alt" data-pg="1" ${bookPage < last ? "" : "disabled"}>Next →</button></div>`;
    } else {
      $("grid").className = "grid";
      $("grid").innerHTML = tiles.join("") || (selling ? `<p class="muted">${sq ? `No duplicates match “${esc(sellQ.trim())}”.` : "You don't have any duplicates to sell right now."}</p>` : "<p>No cards here yet.</p>");
    }
    const sb = $("sellDupes");
    if (CO) {
      const v = dupeValue();
      sb.hidden = false; sb.disabled = !v;
      sb.innerHTML = v ? `Sell duplicates for ${coinTag(v)}` : "No duplicates to sell";
    } else sb.hidden = true;
    paintSellBar();
    renderHits();
    renderHero();
    renderWallet();
  }

  // =================== Sell mode in the collection ===================
  let selling = false, sellQ = "";
  const keepOne = true;   // selling only ever uses duplicates: you always keep one of each
  const basket = {};
  const maxSell = (id) => (keepOne ? spareNormal(id) : Math.max(0, (save.owned[id] || 0) - shinyOf(id)));
  const basketCount = () => Object.values(basket).reduce((t, n) => t + n, 0);
  const basketValue = () => Object.entries(basket).reduce((t, [id, n]) => t + (byId(id) ? sellValue(byId(id)) * n : 0), 0);
  function paintSellBar() {
    const m = $("sellMode"); if (!m) return;
    m.hidden = !CO;
    m.textContent = selling ? "Done selling" : "Sell cards";
    m.classList.toggle("alt", selling);
    $("binder").classList.toggle("selling", selling);
    const bar = $("sellBar"); bar.hidden = !selling;
    $("sellSearchBox").hidden = !selling;
    if (!selling) return;
    for (const id in basket) { basket[id] = Math.min(basket[id], maxSell(id)); if (!basket[id]) delete basket[id]; }
    const n = basketCount(), v = basketValue();
    $("sellSum").innerHTML = n ? `<b>${n}</b> card${n === 1 ? "" : "s"} picked · ${coinTag(v)}` : "Tap cards to pick them";
    $("sellGo").disabled = !n;
    $("sellGo").innerHTML = n ? `Sell ${n} for ${coinTag(v)}` : "Sell";
    $("sellSearchBox").hidden = false;
  }
  function setSelling(on) {
    selling = on; sellQ = ""; $("sellSearch").value = "";
    for (const id in basket) delete basket[id];
    renderBinder();
  }
  $("sellMode").onclick = () => setSelling(!selling);
  $("sellDone").onclick = () => setSelling(false);
  $("sellClear").onclick = () => { for (const id in basket) delete basket[id]; renderBinder(); };
  $("sellSearch").oninput = (e) => { sellQ = e.target.value; renderBinder(); };
  // Picks every duplicate you can see (so it works with the search too)
  $("sellAllDupes").onclick = () => {
    const sq = sellQ.trim().toLowerCase();
    live().forEach((c) => { const n = spareNormal(c.id); if (n > 0 && (!sq || c.name.toLowerCase().includes(sq))) basket[c.id] = n; });
    if (!basketCount()) toast(sq ? "No duplicates match your search." : "You don't have any duplicates.");
    renderBinder();
  };
  $("sellGo").onclick = () => {
    let n = 0, total = 0;
    for (const [id, k] of Object.entries(basket)) {
      const c = byId(id); if (!c) continue;
      for (let i = 0; i < k; i++) { const v = sellOne(c); if (!v && !save.owned[id]) break; total += v; n++; }
      delete basket[id];
    }
    store(); renderBinder();
    if (n) { toast(`Sold ${n} card${n === 1 ? "" : "s"} for ${fmt(total)} coins.`); sfx.flip(); }
  };
  // In sell mode, tapping a card picks one more copy to sell
  $("grid").addEventListener("click", (e) => {
    if (!selling) return;
    e.stopPropagation();
    const minus = e.target.closest("[data-minus]");
    if (minus) { const id = minus.dataset.minus; basket[id] = (basket[id] || 0) - 1; if (basket[id] <= 0) delete basket[id]; renderBinder(); return; }
    const el = e.target.closest(".mini[data-id]"); if (!el) return;
    const id = el.dataset.id, max = maxSell(id);
    if (!max) { toast("That's your last copy, so you keep it."); return; }
    if ((basket[id] || 0) >= max) { toast(`You picked all ${max} spare cop${max === 1 ? "y" : "ies"}. Tap − to pick fewer.`); return; }
    basket[id] = (basket[id] || 0) + 1;
    renderBinder();
  }, true);
  $("grid").addEventListener("keydown", (e) => { if (selling && (e.key === "Enter" || e.key === " ") && e.target.closest(".mini[data-id]")) { e.preventDefault(); e.stopPropagation(); e.target.click(); } }, true);
  $("sets").onclick = (e) => { const b = e.target.closest("[data-set]"); if (b) { setKey = b.dataset.set || null; renderBinder(); } };
  $("setBar").onclick = (e) => {
    const b = e.target.closest("[data-openset]"); if (!b) return;
    if (window.CardGame.go) window.CardGame.go("play");
    showPackPage(+b.dataset.openset);
  };
  $("viewMode").onclick = (e) => { const b = e.target.closest("[data-view]"); if (b) { bookMode = b.dataset.view === "book"; bookPage = 0; renderBinder(); } };
  $("grid").addEventListener("click", (e) => {
    const b = e.target.closest("[data-pg]"); if (!b) return;
    bookPage = Math.max(0, bookPage + +b.dataset.pg);
    $("grid").classList.add(+b.dataset.pg > 0 ? "flip-next" : "flip-prev");
    setTimeout(() => { renderBinder(); $("grid").scrollIntoView({ behavior: "smooth", block: "nearest" }); }, 180);
  });
  $("filters").onclick = (e) => { const b = e.target.closest("[data-f]"); if (b) { filter = b.dataset.f; renderBinder(); } };

  let sellArmed = false;
  $("sellDupes").onclick = () => {
    const b = $("sellDupes");
    if (!sellArmed) { sellArmed = true; b.textContent = "Tap again to sell (keeps one of each)"; setTimeout(() => { sellArmed = false; renderBinder(); }, 3000); return; }
    sellArmed = false; sellDupes();
  };

  // Reset asks for a second tap instead of a pop-up
  let armed = false;
  $("reset").onclick = () => {
    const b = $("reset");
    if (!armed) {
      armed = true; b.textContent = "Tap again to confirm";
      setTimeout(() => { armed = false; b.textContent = "Reset collection"; }, 3000);
      return;
    }
    save = { packs: 0, owned: {}, best: -1, hits: [], counts: {}, setVersion: SET.version || 1, rarities: RARITY_KEYS.join(),
      ...(CO ? { coins: CO.start || 0, lastFree: 0, earned: 0, spent: 0 } : {}) };
    store(); armed = false; b.textContent = "Reset collection";
    renderBinder(); showPack();
  };

  // =================== Controls: reveal style, stats, dialogs, Space key ===================
  let revealMode = "stack";
  try { revealMode = localStorage.getItem(SET.saveKey + "-reveal") === "grid" ? "grid" : "stack"; } catch (e) {}
  const paintMode = () => document.querySelectorAll(".seg [data-mode]").forEach((b) => b.setAttribute("aria-checked", b.dataset.mode === revealMode));
  document.querySelector(".seg").onclick = (e) => {
    const b = e.target.closest("[data-mode]"); if (!b) return;
    revealMode = b.dataset.mode; paintMode();
    try { localStorage.setItem(SET.saveKey + "-reveal", revealMode); } catch (e2) {}
  };
  paintMode();
  $("statsBtn").onclick = showStats;
  document.querySelectorAll("dialog").forEach((d) => {
    d.addEventListener("click", (e) => { if (e.target === d || e.target.closest("[data-close]")) d.close(); });
  });
  document.addEventListener("keydown", (e) => {
    if (e.code !== "Space" || e.repeat) return;
    if ($("playView").hidden || document.querySelector("dialog[open]")) return;
    const t = e.target;
    if (t.closest && t.closest("input, textarea, select, button, a, [contenteditable]")) return;
    if (!spaceAction) return;
    e.preventDefault();
    spaceAction();
  });

  // =================== Card inspector (tap a card to see it big) ===================
  const buyPrice = (c) => (CO ? Math.max(5, sellValue(c) * ((typeof PROGRESS !== "undefined" && PROGRESS.buyMultiplier) || 6)) : 0);
  function inspect(id) {
    const c = byId(id); if (!c) return;
    const r = rarityOf(c), n = save.owned[c.id] || 0;
    const show = { ...c, shiny: shinyOf(c.id) > 0, graded: true };
    $("inspectBody").innerHTML = `<div class="insp-stage"><div class="insp-card${r.shine || show.shiny ? " shine" : ""}" id="inspCard">${cardHTML(show)}</div></div>
      <div class="insp-info"><h2>${esc(c.name)}</h2>
        <p><span class="rar-chip" style="--glow:${esc(r.glow || "#8e9ab0")}"><i></i>${esc(r.label)}</span> <span class="muted">${esc(c.type)}${c.custom ? " · made by you" : ""}</span></p>
        <dl><div><dt>You own</dt><dd>${n}${shinyOf(c.id) ? ` <small class="shiny-txt">(${shinyOf(c.id)} shiny)</small>` : ""}</dd></div>${CO ? `<div><dt>Sells for today</dt><dd>${coinTag(sellValue(c))} <span class="trend ${marketTrend(c)}">${{ up: "▲", down: "▼", flat: "▬" }[marketTrend(c)]}</span></dd></div><div><dt>Shop price</dt><dd>${coinTag(buyPrice(c))}</dd></div>` : ""}
          ${save.grades[c.id] ? `<div><dt>Grade</dt><dd>${save.grades[c.id]} / 10</dd></div>` : ""}${(save.shinyGrades || {})[c.id] ? `<div><dt>Shiny grade</dt><dd>${save.shinyGrades[c.id]} / 10</dd></div>` : ""}</dl>
        <div id="inspExtra"></div>
        <div class="actions">${CO && n && (n - shinyOf(c.id)) > (save.grades[c.id] ? 1 : 0) ? `<button class="btn alt" id="inspSell">Sell one</button>` : ""}${CO && shinyOf(c.id) > ((save.shinyGrades || {})[c.id] ? 1 : 0) ? `<button class="btn alt" id="inspSellShiny">Sell a shiny · ${coinTag(sellValue({ ...c, shiny: true }))}</button>` : ""}<button class="btn alt" data-close>Close</button></div></div>`;
    emit("inspect", { card: c, owned: n });
    const d = $("inspectDlg"); if (!d.open) d.showModal();
    const card = $("inspCard"), stage = card.parentElement;
    stage.onpointermove = (e) => {
      const b = stage.getBoundingClientRect(), x = (e.clientX - b.left) / b.width - .5, y = (e.clientY - b.top) / b.height - .5;
      card.style.transform = `rotateY(${x * 24}deg) rotateX(${-y * 18}deg)`;
      card.style.setProperty("--hx", (x + .5) * 100 + "%"); card.style.setProperty("--hy", (y + .5) * 100 + "%");
    };
    stage.onpointerleave = () => { card.style.transform = ""; };
    const s = $("inspSell");
    if (s) s.onclick = () => { sellOne(c); store(); renderBinder(); inspect(c.id); };
    const ss = $("inspSellShiny");
    if (ss) ss.onclick = () => { sellOne({ ...c, shiny: true }); store(); renderBinder(); inspect(c.id); };
  }
  document.addEventListener("click", (e) => {
    if (e.target.closest("button, a, dialog")) return;
    const el = e.target.closest("#grid [data-id], #hits [data-id], .hit-grid [data-id], #stage .slot.open[data-id], #martView .mini[data-id], #shopGrid .mini[data-id], #stage .pp .mini[data-id]");
    if (el) inspect(el.dataset.id);
  });
  document.addEventListener("keydown", (e) => {
    if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches("#grid [data-id]")) { e.preventDefault(); inspect(e.target.dataset.id); }
  });
  function buyCard(c) {
    if (!c || !spend(buyPrice(c))) return false;
    const isNew = !save.owned[c.id];
    save.owned[c.id] = (save.owned[c.id] || 0) + 1;
    save.best = Math.max(save.best, rank(c.rarity));
    store(); renderBinder();
    emit("buy", { card: c, isNew });
    toast(`Bought ${esc(c.name)}${isNew ? " · New!" : ""}`);
    return true;
  }
  // Speed buttons
  const paintSpeed = () => document.querySelectorAll("[data-speed]").forEach((b) => b.setAttribute("aria-checked", b.dataset.speed === speed));
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-speed]"); if (!b) return;
    speed = b.dataset.speed; document.documentElement.dataset.speed = speed; paintSpeed();
    try { localStorage.setItem(SET.saveKey + "-speed", speed); } catch (e2) {}
  });
  paintSpeed();

  // =================== Hooks used by builder.js ===================
  window.CardGame = {
    RARITIES, RARITY_KEYS, TYPES, esc, rank, weightOf, poolFor, resolveRank, packFace, packAttrs, cardHTML, byId,
    get cards() { return live(); },
    get myCards() { return myCards; },
    get useSamples() { return useSamples; }, get promos() { return live().filter((c) => c.promo); }, get packCards() { const l = live(), n = l.filter((c) => !c.promo); return n.length ? n : l; }, forceGodNext: (kind) => { forceGod = kind || true; }, shinyChance, shinyText, profiles, PROFILES_KEY, saveKeyFor, SAVE_KEY, playerMode, isMaker, publishedCount,
    get builtInCount() { return BUILT_IN; },
    saveMyCards(list) {
      myCards = list; syncCards(); renderBinder();
      persistCards().catch(storageFail);
      return true;
    },
    picsReady, persistCards,
    setUseSamples(on) {
      useSamples = on;
      try { localStorage.setItem(SET.saveKey + "-samples", on ? "on" : "off"); } catch (e) {}
      renderBinder();
    },
    get myPacks() { return myPacks; },
    saveMyPacks(list) {
      myPacks = list;
      persistPacks().catch(storageFail);
      return true;
    },
    showPicker: showPack,
    // Open a pack straight away (used by "Open it now")
    openNow(pack) {
      if (!spend(priceOf(pack))) return false;
      spaceAction = null;
      $("stage").innerHTML = `<div class="picker"><p class="hint" style="visibility:hidden">.</p><div class="packs">
        <div class="pick chosen"><button class="pack" ${packAttrs(pack)}>${packFace(pack)}</button></div></div></div>`;
      const el = $("stage").querySelector(".pack");
      openPack(pack, el);
      return true;
    },
    priceOf, boxPrice, get coinsOn() { return !!CO; },
    packValue,
    showPackByKey, on, emit, rollPack, spend, earn, store, toast, fmt, coinTag, sellValue, buyPrice, buyCard, inspect, packValue, celebrate, renderBinder,
    rarityOf, tone, sfx, calm, shinyFx, get save() { return save; }, dayKey, seeded, shinyOf, spareNormal, marketMult, marketTrend, baseSell, specialPack, flash, confetti, showPackPage, openBox, openDemo, slotGroups, packsPerCard, paintFreeFab, showHistory, SHINY_MULT, get allPacks() { return allPacks(); }, get lastPack() { return lastPack; }, set lastPack(p) { lastPack = p; },
  };

  renderBinder();
  showPack();
  on("pictures", () => {
    renderBinder();
    if (!$("playView").hidden && document.querySelector("#stage .picker:not(:has(.chosen)), #stage .empty-packs")) showPack();
  });
}
