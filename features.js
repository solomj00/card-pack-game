// =====================================================================
//  features.js — Extra features:
//   · special effects when you pull each rarity
//   · set completion rewards
//   · your profile: name, avatar, theme, background music
//   · showcase (favorite cards), best pulls ever, bank with interest
//   · card grading and the showcase button in the card viewer
//   · share a picture of your pull
//   · gift codes for friends
// =====================================================================
{
  const G = window.CardGame;
  const $ = (id) => document.getElementById(id);
  const esc = G.esc, fmt = G.fmt;
  const S = () => G.save;
  const KEY = SET.saveKey;
  const pref = (k, v) => { try { if (v === undefined) return localStorage.getItem(KEY + "-" + k); localStorage.setItem(KEY + "-" + k, v); } catch (e) {} return null; };
  const rarityKey = (r) => G.RARITY_KEYS.find((k) => G.RARITIES[k] === r) || "";

  // =================== 1. A special effect for each rarity ===================
  G.on("celebrate", (r) => {
    if (G.calm) return;
    const k = rarityKey(r), lv = G.rank(k);
    if (lv < 2) return;
    const fx = document.createElement("div");
    fx.className = "rfx rfx-" + k; fx.setAttribute("aria-hidden", "true"); fx.style.setProperty("--glow", r.glow || "#fff");
    if (lv === 2) fx.innerHTML = Array.from({ length: 18 }, (_, i) => `<i style="--a:${i * 20}deg;--d:${(i % 3) * 60}ms"></i>`).join("");
    else if (lv === 3) fx.innerHTML = [12, 38, 64, 88].map((x, i) => `<svg viewBox="0 0 40 200" style="left:${x}%;--d:${i * 110}ms"><path d="M24 0 L10 90 L22 90 L6 200 L34 80 L20 80 L30 0Z"/></svg>`).join("");
    else if (lv === 4) fx.innerHTML = [0, 1, 2, 3].map((i) => `<b style="--d:${i * 160}ms"></b>`).join("");
    else fx.innerHTML = `<div class="hole"></div>` + Array.from({ length: 24 }, (_, i) => `<i style="--a:${i * 15}deg;--d:${(i % 6) * 70}ms"></i>`).join("");
    document.body.appendChild(fx);
    setTimeout(() => fx.remove(), lv >= 5 ? 2600 : 1800);
  });

  // =================== 2. Set completion rewards ===================
  const SET_REWARD_PER_CARD = 150;
  const packKey = (p) => String(p.id || p.name);
  function checkSets(quiet) {
    const s = S(); s.setsDone = s.setsDone || {};
    let got = 0;
    G.allPacks.filter((p) => !p.limited).forEach((p) => {
      const pool = G.poolFor(p), k = packKey(p);
      if (!pool.length || s.setsDone[k] || !pool.every((c) => s.owned[c.id])) return;
      const reward = pool.length * SET_REWARD_PER_CARD;
      s.setsDone[k] = Date.now();
      if (quiet) return;
      G.earn(reward); got++;
      G.toast(`🏆 Set complete: <b>${esc(p.name)}</b>! +${fmt(reward)} coins`, 5000);
      G.celebrate({ hype: 3, glow: "#ffd84a" });
    });
    // The shiny collection: a big reward for finding every card's shiny
    const cards = G.cards;
    if (cards.length && !s.setsDone.shiny && cards.every((c) => G.shinyOf(c.id))) {
      s.setsDone.shiny = Date.now();
      if (!quiet) { const reward = cards.length * 1000; G.earn(reward); got++; G.toast(`✦ Shiny collection complete! +${fmt(reward)} coins`, 6000); G.celebrate({ hype: 4, glow: "#7af6ff" }); }
    }
    if (got) { G.store(); G.renderBinder(); }
  }
  ["pack", "box", "buy", "trade", "wall", "gift", "game"].forEach((ev) => G.on(ev, () => setTimeout(() => checkSets(false), 600)));

  // =================== 3. Profile: name, avatar, theme, music ===================
  const AV_COLORS = ["#ff2e7e", "#3a7bff", "#22b07d", "#ff8a3d", "#8b5cf6", "#ffcf33", "#1ec8ff", "#e0446a"];
  const AV_ICONS = ["★", "◆", "●", "▲", "♥", "✦", "☾", "⚡", "✿", "♣", "♠", "☀"];
  const THEMES = {
    midnight: { name: "Midnight", vars: {} },
    neon: { name: "Neon", vars: { "--bg": "#0a0614", "--side": "#07040f", "--panel": "#150c26", "--panel2": "#1d1233", "--line": "#33204f", "--accent": "#b14bff" } },
    ocean: { name: "Ocean", vars: { "--bg": "#06141c", "--side": "#041018", "--panel": "#0c2230", "--panel2": "#11303f", "--line": "#1b4256", "--accent": "#0e8fd6" } },
    sunset: { name: "Sunset", vars: { "--bg": "#1a0d12", "--side": "#13080c", "--panel": "#2a141b", "--panel2": "#361a22", "--line": "#4a2630", "--accent": "#e8572a" } },
    forest: { name: "Forest", vars: { "--bg": "#0a140e", "--side": "#07100a", "--panel": "#12221a", "--panel2": "#183024", "--line": "#24402f", "--accent": "#1c9a5c" } },
    candy: { name: "Candy", vars: { "--bg": "#1a0f1e", "--side": "#140a17", "--panel": "#2a1830", "--panel2": "#35203c", "--line": "#4c2c55", "--accent": "#e8408f" } },
  };
  const P = () => { const s = S(); s.me = s.me || { name: "", color: AV_COLORS[0], icon: "★", card: "", theme: "midnight" }; return s.me; };
  function applyTheme() {
    const t = THEMES[P().theme] || THEMES.midnight, root = document.documentElement;
    Object.values(THEMES).forEach((x) => Object.keys(x.vars).forEach((v) => root.style.removeProperty(v)));
    Object.entries(t.vars).forEach(([v, val]) => root.style.setProperty(v, val));
    root.dataset.theme = P().theme;
  }
  function avatar(size = 40) {
    const me = P(), c = me.card && G.byId(me.card);
    if (c && c.image && S().owned[c.id]) return `<span class="av" style="--s:${size}px;--avc:${me.color}"><img src="${esc(c.image)}" alt=""></span>`;
    return `<span class="av" style="--s:${size}px;--avc:${me.color}">${esc(me.icon)}</span>`;
  }
  const myName = () => P().name || "Collector";
  function paintChip() {
    $("meChip").innerHTML = `${avatar(34)}<span><b>${esc(myName())}</b><small>${fmt(S().coins || 0)} coins</small></span>`;
  }
  function paintProfile() {
    const me = P(), picCards = G.cards.filter((c) => S().owned[c.id] && c.image).slice(0, 40);
    $("profile").innerHTML = `<div class="prof">
      <div class="prof-av">${avatar(84)}</div>
      <div class="prof-main">
        <label class="prof-name"><span>Your name</span><input id="meName" maxlength="20" value="${esc(me.name)}" placeholder="Collector"></label>
        <div class="prof-row"><span>Color</span><div class="sw-row">${AV_COLORS.map((c) => `<button type="button" class="sw" data-avc="${c}" style="--sw:${c}" aria-pressed="${me.color === c}" aria-label="Color ${c}"></button>`).join("")}</div></div>
        <div class="prof-row"><span>Icon</span><div class="sw-row">${AV_ICONS.map((i) => `<button type="button" class="ic" data-avi="${i}" aria-pressed="${!me.card && me.icon === i}">${i}</button>`).join("")}</div></div>
        ${picCards.length ? `<div class="prof-row"><span>Or a card</span><div class="sw-row pic-row">${picCards.map((c) => `<button type="button" class="pic-av" data-avcard="${esc(c.id)}" aria-pressed="${me.card === String(c.id)}" aria-label="${esc(c.name)}"><img src="${esc(c.image)}" alt=""></button>`).join("")}</div></div>` : ""}
        <div class="prof-row"><span>Theme</span><div class="sw-row">${Object.entries(THEMES).map(([k, t]) => `<button type="button" class="chip theme-chip" data-theme="${k}" aria-pressed="${me.theme === k}" style="--tc:${t.vars["--accent"] || "#ff2e7e"}">${t.name}</button>`).join("")}</div></div>
      </div></div>`;
  }
  $("profile").addEventListener("input", (e) => { if (e.target.id === "meName") { P().name = e.target.value.trim().slice(0, 20); G.store(); paintChip(); } });
  $("profile").addEventListener("click", (e) => {
    const me = P(), b = e.target.closest("button"); if (!b) return;
    if (b.dataset.avc) me.color = b.dataset.avc;
    else if (b.dataset.avi) { me.icon = b.dataset.avi; me.card = ""; }
    else if (b.dataset.avcard) me.card = me.card === b.dataset.avcard ? "" : b.dataset.avcard;
    else if (b.dataset.theme) { me.theme = b.dataset.theme; applyTheme(); }
    else return;
    G.store(); paintProfile(); paintChip();
  });

  // Background music: a gentle loop made with the same sound engine
  let music = pref("music") === "on", musicTimer = null, step = 0;
  const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const CHORDS = [[60, 64, 67, 72], [55, 59, 62, 67], [57, 60, 64, 69], [53, 57, 60, 65]];
  function musicTick() {
    const ch = CHORDS[Math.floor(step / 8) % CHORDS.length], i = step % 8;
    const arp = [0, 1, 2, 3, 2, 1, 2, 3][i];
    G.tone(NOTE(ch[arp] + 12), 0, .32, "triangle", .028);
    if (i === 0) G.tone(NOTE(ch[0] - 12), 0, 1.6, "sine", .05);
    if (i === 4) G.tone(NOTE(ch[2] - 12), 0, .8, "sine", .03);
    step++;
  }
  function paintMusic() {
    const b = $("musicBtn");
    b.innerHTML = `<span aria-hidden="true">♪</span><span class="lbl-long"> Music: ${music ? "on" : "off"}</span>`;
    b.setAttribute("aria-pressed", music);
  }
  function setMusic(on) {
    music = on; pref("music", on ? "on" : "off"); paintMusic();
    clearInterval(musicTimer); musicTimer = null;
    if (on) musicTimer = setInterval(musicTick, 280);
  }
  $("musicBtn").onclick = () => setMusic(!music);
  // browsers only allow sound after you tap something
  if (music) addEventListener("pointerdown", () => setMusic(true), { once: true });
  paintMusic();

  // =================== 4. Showcase, best pulls ===================
  function paintShowcase() {
    const favs = S().fav.map((id) => G.byId(id)).filter(Boolean);
    $("showcase").innerHTML = favs.length ? `<div class="showcase">${favs.map((c) => {
      const show = { ...c, shiny: G.shinyOf(c.id) > 0, graded: !!S().grades[c.id] };
      return `<div class="mini${G.rarityOf(c).shine || show.shiny ? " shine" : ""}" data-sc="${esc(c.id)}" role="button" tabindex="0" aria-label="Look at ${esc(c.name)}">${G.cardHTML(show)}</div>`;
    }).join("")}${'<div class="sc-empty">Empty slot</div>'.repeat(5 - favs.length)}</div>`
      : `<p class="muted">No cards in your showcase yet. Open a card you own and tap <b>☆ Add to showcase</b>.</p>`;
  }
  $("showcase").addEventListener("click", (e) => { const m = e.target.closest("[data-sc]"); if (m) G.inspect(m.dataset.sc); });
  function paintTop() {
    const list = (S().top || []).map((x) => ({ ...x, c: G.byId(x.id) })).filter((x) => x.c);
    $("topPulls").innerHTML = list.length ? list.map((x, i) => {
      const r = G.rarityOf(x.c);
      return `<li data-top="${esc(x.c.id)}"><span class="tp-n">${i + 1}</span><span class="ph-card" style="--glow:${esc(r.glow || "#8e9ab0")}">${x.c.image ? `<img src="${esc(x.c.image)}" alt="">` : `<b>${esc(x.c.name.slice(0, 2))}</b>`}<i>${esc(r.symbol)}</i></span>
        <span class="tp-main"><b>${esc(x.c.name)}${x.shiny ? ' <em class="shiny-txt">✦ Shiny</em>' : ""}${x.shinyGod ? ' <em class="god-txt sg-txt">✦ Shiny god pack</em>' : x.god ? ' <em class="god-txt">God pack</em>' : ""}</b>
        <small>${esc(r.label)} · ${esc(x.pack)} · ${new Date(x.t).toLocaleDateString()}</small></span></li>`;
    }).join("") : `<p class="muted">Open some packs! Your rarest pulls will show up here.</p>`;
  }
  $("topPulls").addEventListener("click", (e) => { const li = e.target.closest("[data-top]"); if (li) G.inspect(li.dataset.top); });

  // =================== 5. Bank ===================
  const BANK = { rate: 0.01, max: 1000000 };   // 1% interest a day, up to 1,000,000 in the bank
  const B = () => { const s = S(); s.bank = s.bank || { bal: 0, t: Date.now(), earned: 0 }; return s.bank; };
  function accrue() {
    const b = B(), days = (Date.now() - b.t) / 864e5;
    if (b.bal > 0 && days > 0) { const before = b.bal; b.bal = Math.min(BANK.max * 1.5, b.bal * Math.pow(1 + BANK.rate, Math.min(days, 60))); b.earned += b.bal - before; }
    b.t = Date.now();
  }
  function paintBank() {
    accrue(); const b = B(), daily = Math.min(b.bal, BANK.max) * BANK.rate;
    $("bankPanel").innerHTML = `<div class="panel-head"><div><h2>Bank</h2><p>Coins in the bank earn <b>1% interest every day</b>, up to ${fmt(BANK.max)} coins. Take them out any time.</p></div></div>
      <div class="bank-row">
        <div class="bank-bal"><small>In the bank</small><b>${G.coinTag(Math.floor(b.bal))}</b><small>About +${fmt(daily)} a day · earned ${fmt(b.earned)} so far</small></div>
        <div class="bank-form"><input type="number" id="bankAmt" min="1" step="1" inputmode="numeric" placeholder="Amount" aria-label="Amount of coins">
          <div class="bank-quick"><button type="button" class="chip" data-q="100">100</button><button type="button" class="chip" data-q="1000">1,000</button><button type="button" class="chip" data-q="10000">10,000</button><button type="button" class="chip" data-q="all">All</button></div>
          <div class="actions"><button type="button" class="btn small" id="bankIn">Put in</button><button type="button" class="btn small alt" id="bankOut">Take out</button></div></div>
      </div>`;
    let lastQ = null;
    $("bankPanel").querySelectorAll("[data-q]").forEach((q) => { q.onclick = () => { lastQ = q.dataset.q; $("bankAmt").value = q.dataset.q === "all" ? "" : q.dataset.q; $("bankAmt").placeholder = q.dataset.q === "all" ? "All" : "Amount"; }; });
    const amount = (max) => (lastQ === "all" && !$("bankAmt").value ? Math.floor(max) : Math.floor(+$("bankAmt").value || 0));
    $("bankIn").onclick = () => {
      accrue(); const n = Math.min(amount(S().coins || 0), Math.max(0, BANK.max - B().bal));
      if (n <= 0) { G.toast(B().bal >= BANK.max ? "Your bank is full." : "Type how many coins to put in."); return; }
      if (!G.spend(n)) { G.toast("You don't have that many coins."); return; }
      S().spent -= n; B().bal += n; G.store(); paintBank(); paintChip(); G.toast(`Put ${fmt(n)} coins in the bank.`);
    };
    $("bankOut").onclick = () => {
      accrue(); const n = Math.min(amount(B().bal), Math.floor(B().bal));
      if (n <= 0) { G.toast("Type how many coins to take out."); return; }
      B().bal -= n; S().coins = (S().coins || 0) + n; G.store(); G.renderBinder(); paintBank(); paintChip(); G.toast(`Took ${fmt(n)} coins out of the bank.`);
    };
  }

  // =================== 6. Grading and showcase in the card viewer ===================
  const GRADES = [[10, 5], [9, 15], [8, 25], [7, 20], [6, 15], [5, 10], [4, 5], [3, 3], [2, 1.5], [1, .5]];
  const GRADE_NAMES = { 10: "Perfect", 9: "Mint", 8: "Near mint", 7: "Excellent", 6: "Very good", 5: "Good", 4: "Fair", 3: "Worn", 2: "Poor", 1: "Damaged" };
  const GRADE_MULT = { 10: 10, 9: 4, 8: 2, 7: 1.5 };
  const gradeCost = (c) => Math.max(25, G.baseSell(c) * 3);
  const gradedValue = (c, g) => Math.round(G.sellValue(c) * (GRADE_MULT[g] || 1));
  const SG = () => { const s = S(); s.shinyGrades = s.shinyGrades || {}; return s.shinyGrades; };
  const shinyGradeCost = (c) => gradeCost(c) * 3;
  // One line in the card viewer: grade a normal copy or your shiny copy
  function gradeRow(c, shiny) {
    const s = S(), g = shiny ? SG()[c.id] : s.grades[c.id], cc = shiny ? { ...c, shiny: true } : c, label = shiny ? "shiny" : "card";
    if (g) return `<p class="grade-line${shiny ? " shiny-line" : ""}">${shiny ? "✦ Your shiny is graded" : "Graded"} <b>${g} · ${GRADE_NAMES[g]}</b>. Sells for ${G.coinTag(gradedValue(cc, g))}.
      <button type="button" class="btn small alt" data-sellgraded="${shiny ? 1 : 0}">Sell graded ${label}</button></p>`;
    return `<p class="grade-line${shiny ? " shiny-line" : ""}">${shiny ? "✦ Grade your shiny! A shiny 10 is worth 50× a normal copy." : "Send one copy to be graded from 1 to 10. A 10 is worth 10× more!"}
      <button type="button" class="btn small ${shiny ? "shiny-btn" : "alt"}" data-grade="${shiny ? 1 : 0}">${shiny ? "✦ Grade your shiny" : "Grade it"} · ${G.coinTag(shiny ? shinyGradeCost(c) : gradeCost(c))}</button></p>`;
  }
  function gradeOne(c, shiny) {
    const s = S(), cost = shiny ? shinyGradeCost(c) : gradeCost(c);
    if (shiny && !G.shinyOf(c.id)) return;
    if (!shiny && (s.owned[c.id] || 0) - G.shinyOf(c.id) <= 0) { G.toast("You only have shiny copies of this card. Grade your shiny instead!"); return; }
    if (!G.spend(cost)) { G.toast("Not enough coins to grade this card."); return; }
    const total = GRADES.reduce((t, x) => t + x[1], 0); let r = Math.random() * total, grade = 1;
    for (const [gv, w] of GRADES) { r -= w; if (r <= 0) { grade = gv; break; } }
    if (shiny) SG()[c.id] = grade; else s.grades[c.id] = grade;
    G.store();
    const slab = document.createElement("div");
    slab.className = "grade-reveal"; slab.innerHTML = `<div class="${shiny ? "shiny-slab" : ""}"><small>Grading…</small><b>?</b></div>`;
    document.body.appendChild(slab);
    setTimeout(() => {
      slab.innerHTML = `<div class="${grade === 10 ? "ten" : ""}${shiny ? " shiny-slab" : ""}"><small>${shiny ? "✦ Shiny " : ""}${esc(c.name)}</small><b>${grade}</b><span>${GRADE_NAMES[grade]}</span></div>`;
      if (grade >= 9) G.celebrate({ hype: grade === 10 ? (shiny ? 4 : 3) : 2, glow: shiny ? "#7af6ff" : "#ffd84a" }); else G.sfx.flip();
    }, G.calm ? 100 : 1400);
    setTimeout(() => { slab.classList.add("bye"); setTimeout(() => slab.remove(), 300); G.inspect(c.id); G.renderBinder(); }, G.calm ? 1200 : 3200);
    slab.onclick = () => slab.remove();
  }
  function sellGraded(c, shiny) {
    const s = S(), g = shiny ? SG()[c.id] : s.grades[c.id]; if (!g) return;
    const v = gradedValue(shiny ? { ...c, shiny: true } : c, g);
    s.owned[c.id]--; if (!s.owned[c.id]) delete s.owned[c.id];
    if (shiny) { s.shiny[c.id]--; delete SG()[c.id]; } else delete s.grades[c.id];
    G.earn(v); G.emit("sell", { n: 1, coins: v }); G.store(); G.renderBinder(); G.inspect(c.id);
    G.toast(`Sold your graded ${shiny ? "shiny " : ""}${esc(c.name)} for ${fmt(v)} coins.`);
  }
  G.on("inspect", ({ card: c, owned: n }) => {
    const box = $("inspExtra"); if (!box || !n) return;
    const s = S(), id = String(c.id), fav = s.fav.includes(id), normals = n - G.shinyOf(c.id);
    box.innerHTML = `<div class="insp-extra">
      <button type="button" class="btn small alt" id="favBtn">${fav ? "★ In your showcase" : "☆ Add to showcase"}</button>
      ${normals > 0 || s.grades[c.id] ? gradeRow(c, false) : ""}
      ${G.shinyOf(c.id) ? gradeRow(c, true) : ""}
    </div>`;
    $("favBtn").onclick = () => {
      if (fav) s.fav = s.fav.filter((x) => x !== id);
      else { if (s.fav.length >= 5) { G.toast("Your showcase is full (5 cards). Remove one first."); return; } s.fav.push(id); }
      G.store(); G.renderBinder(); G.inspect(c.id); paintShowcase();
    };
    box.querySelectorAll("[data-grade]").forEach((b) => (b.onclick = () => gradeOne(c, b.dataset.grade === "1")));
    box.querySelectorAll("[data-sellgraded]").forEach((b) => (b.onclick = () => sellGraded(c, b.dataset.sellgraded === "1")));
  });

  // =================== 7. Share a picture of your pull ===================
  const loadImg = (src) => new Promise((ok) => { if (!src) return ok(null); const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); setTimeout(() => ok(null), 3000); im.src = src; });
  function rr(cx, x, y, w, h, r) { cx.beginPath(); cx.moveTo(x + r, y); cx.arcTo(x + w, y, x + w, y + h, r); cx.arcTo(x + w, y + h, x, y + h, r); cx.arcTo(x, y + h, x, y, r); cx.arcTo(x, y, x + w, y, r); cx.closePath(); }
  async function sharePull(pulls, packName) {
    const list = pulls.slice().sort((a, b) => G.rank(b.rarity) - G.rank(a.rarity) || (b.shiny ? 1 : 0) - (a.shiny ? 1 : 0));
    const per = Math.min(5, list.length), rows = Math.ceil(list.length / per), cw = 220, ch = 308, gap = 24;
    const W = Math.max(720, per * cw + (per - 1) * gap + 96), H = 170 + rows * (ch + 50) + 40;
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const cx = cv.getContext("2d");
    const bg = cx.createLinearGradient(0, 0, W, H); bg.addColorStop(0, "#151d2c"); bg.addColorStop(1, "#0a0f1a");
    cx.fillStyle = bg; cx.fillRect(0, 0, W, H);
    const best = G.rarityOf(list[0]);
    const glow = cx.createRadialGradient(W / 2, 120, 10, W / 2, 120, W * .6); glow.addColorStop(0, (best.glow || "#ff2e7e") + "55"); glow.addColorStop(1, "transparent");
    cx.fillStyle = glow; cx.fillRect(0, 0, W, H);
    cx.fillStyle = "#ff2e7e"; cx.font = "700 22px Sora, system-ui, sans-serif"; cx.textAlign = "center";
    cx.fillText(`${myName()}'s pull`.toUpperCase(), W / 2, 58);
    cx.fillStyle = "#ffffff"; cx.font = "800 44px Sora, system-ui, sans-serif";
    cx.fillText(packName, W / 2, 112, W - 60);
    const imgs = await Promise.all(list.map((c) => loadImg(c.image)));
    list.forEach((c, i) => {
      const r = G.rarityOf(c), row = Math.floor(i / per), inRow = Math.min(per, list.length - row * per);
      const x0 = (W - (inRow * cw + (inRow - 1) * gap)) / 2, x = x0 + (i % per) * (cw + gap), y = 150 + row * (ch + 50);
      cx.save(); cx.shadowColor = r.glow || "#000"; cx.shadowBlur = G.rank(c.rarity) >= 2 || c.shiny ? 30 : 8;
      rr(cx, x, y, cw, ch, 16); cx.fillStyle = (G.TYPES[c.type] || ["#e6e0d8"])[0]; cx.fill(); cx.restore();
      cx.save(); rr(cx, x, y, cw, ch, 16); cx.clip();
      const im = imgs[i];
      if (im) {
        const whole = c.art === "card" || c.art === "full" || (!c.art && r.fullArt);
        const bx = whole ? x : x + 14, by = whole ? y : y + 44, bw = whole ? cw : cw - 28, bh = whole ? ch : 150;
        const k = Math.max(bw / im.width, bh / im.height), dw = im.width * k, dh = im.height * k;
        cx.save(); cx.beginPath(); cx.rect(bx, by, bw, bh); cx.clip(); cx.drawImage(im, bx + (bw - dw) / 2, by + (bh - dh) / 2, dw, dh); cx.restore();
      } else { cx.fillStyle = "rgba(255,255,255,.55)"; cx.fillRect(x + 14, y + 44, cw - 28, 150); cx.fillStyle = "#555"; cx.font = "800 40px Sora, sans-serif"; cx.fillText(c.name.slice(0, 2), x + cw / 2, y + 134); }
      if (c.art !== "card") {
        cx.fillStyle = "#17121a"; cx.textAlign = "left"; cx.font = "800 17px Sora, system-ui, sans-serif";
        if (!(c.art === "full" || (!c.art && r.fullArt)) || !im) { cx.fillText(c.name, x + 14, y + 30, cw - 80); cx.textAlign = "right"; cx.font = "700 13px system-ui"; cx.fillText(`${c.hp} HP`, x + cw - 14, y + 30); }
      }
      if (c.shiny) { cx.fillStyle = "rgba(255,255,255,.18)"; cx.beginPath(); cx.moveTo(x, y + ch * .7); cx.lineTo(x + cw, y + ch * .2); cx.lineTo(x + cw, y + ch * .35); cx.lineTo(x, y + ch * .85); cx.fill(); }
      cx.restore();
      cx.lineWidth = G.rank(c.rarity) >= 2 ? 5 : 3; cx.strokeStyle = r.glow || "#888"; rr(cx, x, y, cw, ch, 16); cx.stroke();
      cx.textAlign = "center"; cx.fillStyle = r.glow || "#fff"; cx.font = "800 18px Sora, system-ui, sans-serif";
      cx.fillText(`${r.symbol || ""} ${r.label}${c.shiny ? " ✦ Shiny" : ""}`, x + cw / 2, y + ch + 30);
    });
    cx.fillStyle = "rgba(255,255,255,.45)"; cx.font = "600 16px system-ui"; cx.textAlign = "center";
    cx.fillText(`${SET.name} · ${new Date().toLocaleDateString()}`, W / 2, H - 22);
    const blob = await new Promise((ok) => cv.toBlob(ok, "image/png"));
    const url = URL.createObjectURL(blob), file = new File([blob], "my-pull.png", { type: "image/png" });
    const canShare = navigator.canShare && navigator.canShare({ files: [file] });
    $("shareBody").innerHTML = `<img class="share-img" src="${url}" alt="A picture of your pull from ${esc(packName)}">
      <div class="actions">${canShare ? `<button type="button" class="btn" id="shareGo">Share</button>` : ""}<a class="btn${canShare ? " alt" : ""}" href="${url}" download="my-pull.png">Download picture</a></div>`;
    if (canShare) $("shareGo").onclick = () => navigator.share({ files: [file], title: `My ${packName} pull` }).catch(() => {});
    const d = $("shareDlg"); if (!d.open) d.showModal();
    d.addEventListener("close", () => setTimeout(() => URL.revokeObjectURL(url), 2000), { once: true });
  }

  // =================== 8. Gift codes ===================
  const GP = "GIFT-";
  const enc = (o) => GP + btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  function dec(code) {
    try {
      let s = String(code).trim().replace(/\s+/g, "");
      const at = s.indexOf("#gift="); if (at >= 0) s = decodeURIComponent(s.slice(at + 6));
      if (!s.startsWith(GP)) return null;
      let b = s.slice(GP.length).replace(/-/g, "+").replace(/_/g, "/"); while (b.length % 4) b += "=";
      return JSON.parse(decodeURIComponent(escape(atob(b))));
    } catch (e) { return null; }
  }
  const GS = () => { const s = S(); s.gifts = s.gifts || { sent: {}, got: {} }; return s.gifts; };
  let gDraft = {}, gCoins = 0, gQ = "", giftCode = "";
  const linkFor = (code) => location.href.split("#")[0].split("?")[0] + "#gift=" + code;
  function paintGifts() {
    if ($("martView").hidden) return;
    const s = S(), giftable = G.cards.filter((c) => (s.owned[c.id] || 0) - G.shinyOf(c.id) > 0 && (!gQ || c.name.toLowerCase().includes(gQ)));
    const picked = Object.entries(gDraft).filter(([, n]) => n > 0);
    $("giftPanel").innerHTML = `<div class="panel-head"><div><h2>Gifts</h2><p>Send cards or coins to a friend with a gift code. They're taken from you when you make the code.</p></div></div>
      <div class="gift-cols">
        <div><h3>Make a gift</h3>
          <input type="search" id="giftQ" placeholder="Search your cards" value="${esc(gQ)}" aria-label="Search your cards">
          <div class="gift-pick">${giftable.slice(0, 60).map((c) => {
            const n = gDraft[c.id] || 0, max = (s.owned[c.id] || 0) - G.shinyOf(c.id), r = G.rarityOf(c);
            return `<button type="button" class="gift-card${n ? " on" : ""}" data-g="${esc(c.id)}" title="${esc(c.name)} · ${esc(r.label)} · you have ${max}">
              <span class="ph-card" style="--glow:${esc(r.glow || "#8e9ab0")}">${c.image ? `<img src="${esc(c.image)}" alt="">` : `<b>${esc(c.name.slice(0, 2))}</b>`}<i>${esc(r.symbol)}</i></span>
              <small>${esc(c.name)}</small>${n ? `<em>×${n}</em>` : ""}</button>`;
          }).join("") || '<p class="muted">No cards to give yet.</p>'}</div>
          <label class="gift-coins">Coins to give <input type="number" id="giftCoins" min="0" step="1" value="${gCoins || ""}" placeholder="0"></label>
          <p class="muted small">${picked.length ? `${picked.reduce((t, [, n]) => t + n, 0)} card(s) picked. Tap a card again to add another copy, or long-press to remove.` : "Tap cards to add them."}</p>
          <div class="actions"><button type="button" class="btn" id="giftMake" ${picked.length || gCoins > 0 ? "" : "disabled"}>Make gift code</button>${picked.length ? '<button type="button" class="btn alt" id="giftClear">Clear</button>' : ""}</div>
          <div id="giftOut"></div>
        </div>
        <div><h3>Open a gift</h3>
          <textarea id="giftIn" rows="3" placeholder="Paste a GIFT- code or link here"></textarea>
          <div class="actions"><button type="button" class="btn" id="giftRead">Open gift</button></div>
          <div id="giftResult"></div>
        </div>
      </div>`;
    $("giftQ").oninput = (e) => { gQ = e.target.value.trim().toLowerCase(); const pos = e.target.selectionStart; paintGifts(); $("giftQ").focus(); $("giftQ").setSelectionRange(pos, pos); };
    $("giftCoins").onchange = (e) => { gCoins = Math.max(0, Math.floor(+e.target.value || 0)); paintGifts(); };
    $("giftPanel").querySelectorAll("[data-g]").forEach((b) => {
      const id = b.dataset.g;
      b.onclick = () => { const max = (s.owned[id] || 0) - G.shinyOf(id); gDraft[id] = (gDraft[id] || 0) >= max ? 0 : (gDraft[id] || 0) + 1; paintGifts(); };
      b.oncontextmenu = (e) => { e.preventDefault(); gDraft[id] = 0; paintGifts(); };
    });
    if ($("giftClear")) $("giftClear").onclick = () => { gDraft = {}; paintGifts(); };
    $("giftMake").onclick = makeGift;
    $("giftRead").onclick = () => readGift($("giftIn").value);
    if (giftCode) { $("giftIn").value = giftCode; readGift(giftCode); }
  }
  async function makeGift() {
    const s = S(), picked = Object.entries(gDraft).filter(([, n]) => n > 0), coins = Math.max(0, Math.floor(gCoins || 0));
    if (coins > (s.coins || 0)) { G.toast("You don't have that many coins."); return; }
    if (picked.some(([id, n]) => (s.owned[id] || 0) - G.shinyOf(id) < n)) { G.toast("You don't have all those cards any more."); return; }
    const give = [];
    for (const [id, n] of picked) {
      const c = G.byId(id);
      give.push(c.custom || typeof c.id === "string" ? { i: c.id, name: c.name, n, card: await window.CardMart.packCard(c) } : { i: c.id, name: c.name, n });
    }
    if (coins && !G.spend(coins)) return;
    picked.forEach(([id, n]) => { s.owned[id] -= n; if (s.owned[id] <= 0) delete s.owned[id]; });
    const gid = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const code = enc({ t: "gift", set: SET.name, id: gid, from: myName(), give, coins });
    GS().sent[gid] = { t: Date.now(), n: picked.length, coins };
    gDraft = {}; gCoins = 0;
    G.store(); G.renderBinder(); G.emit("gift", {});
    paintGifts();
    const link = linkFor(code);
    $("giftOut").innerHTML = `<div class="code-box"><p><b>Gift ready!</b> Send this link to your friend:</p>
      <textarea readonly rows="3">${esc(link)}</textarea>
      <div class="actions">${navigator.share ? '<button type="button" class="btn" id="giftShare">Share link</button>' : ""}<button type="button" class="btn alt" id="giftCopy">Copy link</button></div></div>`;
    if ($("giftShare")) $("giftShare").onclick = () => navigator.share({ title: "A gift for you", text: `${myName()} sent you a gift!`, url: link }).catch(() => {});
    $("giftCopy").onclick = async () => { try { await navigator.clipboard.writeText(link); G.toast("Gift link copied."); } catch (e) { $("giftOut").querySelector("textarea").select(); } };
  }
  function readGift(code) {
    giftCode = code;
    const o = dec(code), box = $("giftResult"), gs = GS();
    if (!o || o.t !== "gift") { box.innerHTML = `<p class="bad">That doesn't look like a gift code.</p>`; return; }
    if (o.set !== SET.name) { box.innerHTML = `<p class="bad">That gift is for a different card set (${esc(o.set || "?")}).</p>`; return; }
    if (gs.got[o.id]) { box.innerHTML = `<p class="bad">This gift has already been opened.</p>`; return; }
    const mine = !!gs.sent[o.id];
    const items = (o.give || []).map((x) => ({ x, c: G.byId(x.i) || (x.card ? { ...x.card, id: x.i, custom: true } : null) })).filter((y) => y.c && y.c.name === y.x.name);
    box.innerHTML = `<div class="gift-open"><p>${mine ? "This is your own gift. You can take it back if your friend hasn't opened it." : `A gift from <b>${esc(o.from || "a friend")}</b>:`}</p>
      <div class="trade-cards">${items.map((y) => `<div class="mini">${y.x.n > 1 ? `<span class="count">×${y.x.n}</span>` : ""}${G.cardHTML(y.c)}</div>`).join("")}</div>
      ${o.coins ? `<p class="gift-coin-line">${G.coinTag(o.coins)} coins</p>` : ""}
      <div class="actions"><button type="button" class="btn" id="giftTake">${mine ? "Take it back" : "Open gift 🎁"}</button></div></div>`;
    $("giftTake").onclick = () => {
      if (GS().got[o.id]) return;
      items.forEach((y) => { if (y.x.card && !G.byId(y.x.i)) window.CardMart.ensureCard({ ...y.x.card, id: y.x.i }); S().owned[y.x.i] = (S().owned[y.x.i] || 0) + y.x.n; S().best = Math.max(S().best, G.rank(y.c.rarity)); });
      if (o.coins) G.earn(o.coins);
      GS().got[o.id] = Date.now(); if (mine) delete GS().sent[o.id];
      giftCode = "";
      G.store(); G.renderBinder(); G.emit("gift", {});
      box.innerHTML = `<p class="good">${mine ? "You took your gift back." : "Gift opened! The cards are in your collection."}</p>`;
      if (!mine) G.celebrate({ hype: 2, glow: "#ff4fd8" });
    };
  }
  function openGift(code) {
    giftCode = code;
    paintGifts();
    setTimeout(() => $("giftPanel").scrollIntoView({ behavior: "smooth", block: "start" }), 300);
  }

  // =================== Reward codes ===================
  // Each code works once per player. god / sgod = free God / Shiny God Packs (used on the Open packs page).
  // Prizes: coins, packs (free packs), boxes (free boxes of 10), spin (free wheel spin), god, sgod
  const CODES = {
    GODPACKS:   { god: 1, sgod: 1 },
    STARTER:    { coins: 1000, packs: 3 },
    COINRAIN:   { coins: 5000 },
    MEGACOINS:  { coins: 25000 },
    FREEPACKS:  { packs: 5 },
    BOXTIME:    { boxes: 1 },
    SPINME:     { spin: 1 },
    GODMODE:    { god: 1 },
    SPARKLE:    { sgod: 1 },
    SHINYSNOW:  { sgod: 1, coins: 2500 },
    MERRYXMAS:  { coins: 10000, boxes: 1, god: 1 },
    JACKPOT:    { coins: 100000 },
    SNOWDAY: { coins: 2000 },
    FROSTY: { coins: 3000, packs: 1 },
    HOLLYJOLLY: { coins: 4000 },
    GINGERBREAD: { packs: 2 },
    CANDYCANE: { coins: 1500, spin: 1 },
    SLEIGHRIDE: { boxes: 1 },
    REINDEER: { coins: 6000 },
    ELFMAGIC: { packs: 4 },
    NORTHPOLE: { coins: 8000, packs: 2 },
    STOCKING: { coins: 2500, packs: 1 },
    MISTLETOE: { sgod: 1 },
    SNOWFLAKE: { spin: 1, packs: 1 },
    WINTERWIN: { coins: 12000 },
    COCOA: { coins: 1000 },
    YULELOG: { boxes: 1, coins: 2000 },
    NEWYEAR: { coins: 20000 },
    FIREWORKS: { god: 1, coins: 5000 },
    PARTYTIME: { packs: 6 },
    CONFETTI: { coins: 3500 },
    COUNTDOWN: { boxes: 2 },
    DRAGONFIRE: { coins: 7000 },
    DRAGONEGG: { packs: 3 },
    DRAGONHOARD: { coins: 30000 },
    DRAGONKING: { god: 1 },
    DRAGONSHINE: { sgod: 1, packs: 2 },
    LUCKYSTAR: { spin: 1, coins: 2000 },
    LUCKYDAY: { packs: 2, spin: 1 },
    FOURLEAF: { coins: 4444 },
    HORSESHOE: { boxes: 1 },
    RAINBOW: { sgod: 1, coins: 5000 },
    BIGWIN: { coins: 50000 },
    TREASURE: { coins: 15000, packs: 2 },
    GOLDRUSH: { coins: 40000 },
    PIGGYBANK: { coins: 2500 },
    PAYDAY: { coins: 10000 },
    PACKATTACK: { packs: 8 },
    RIPEMOPEN: { packs: 5, spin: 1 },
    BOXOFFUN: { boxes: 1, packs: 2 },
    DOUBLEBOX: { boxes: 2, coins: 3000 },
    PACKPARTY: { packs: 10 },
    GODLIKE: { god: 2 },
    HOLYMOLY: { god: 1, sgod: 1, coins: 10000 },
    SUPERSHINY: { sgod: 2 },
    ULTRAGOD: { god: 3 },
    MEGAPULL: { god: 1, boxes: 1 },
    LEGEND: { coins: 25000, god: 1 },
    CHAMPION: { coins: 15000, sgod: 1 },
    COLLECTOR: { packs: 5, boxes: 1 },
    SPINSPIN: { spin: 1, coins: 500 },
    PROMOCARD: { promo: 1 },
    PROMOPACK: { promo: 1, packs: 3 },
    PROMOPARTY: { promo: 2, coins: 5000 },
    THEBIG50: { coins: 50000, boxes: 2, god: 1, sgod: 1 },
  };
  const prizeText = (c) => [c.coins && `${fmt(c.coins)} coins`, c.packs && `${c.packs} free pack${c.packs > 1 ? "s" : ""}`,
    c.boxes && `${c.boxes} free box${c.boxes > 1 ? "es" : ""} of 10`, c.spin && "a free wheel spin",
    c.promo && `${c.promo} promo card${c.promo > 1 ? "s" : ""}`, c.god && `${c.god} free God Pack${c.god > 1 ? "s" : ""}`, c.sgod && `${c.sgod} free Shiny God Pack${c.sgod > 1 ? "s" : ""}`]
    .filter(Boolean).join(", ").replace(/, ([^,]*)$/, " and $1");
  function redeem(raw) {
    const code = String(raw || "").trim().toUpperCase().replace(/\s+/g, ""), c = CODES[code], s = S();
    s.codes = s.codes || {};
    if (!code) return;
    if (!c) { G.toast("That code doesn't work. Check the spelling!"); return; }
    if (s.codes[code]) { G.toast("You've already used that code."); return; }
    s.codes[code] = Date.now(); lastCode = code;
    s.advent = s.advent || {};
    if (c.god) s.advent.god = (s.advent.god || 0) + c.god;
    if (c.sgod) s.advent.sgod = (s.advent.sgod || 0) + c.sgod;
    if (c.packs) s.advent.packs = (s.advent.packs || 0) + c.packs;
    if (c.boxes) s.advent.boxes = (s.advent.boxes || 0) + c.boxes;
    if (c.spin) s.lastFree = 0;
    if (c.coins) G.earn(c.coins);
    const promos = [];
    for (let k = 0; k < (c.promo || 0); k++) {
      const all = G.promos, pc = all[Math.floor(Math.random() * all.length)];
      if (pc) { s.owned[pc.id] = (s.owned[pc.id] || 0) + 1; promos.push(pc.name); } else G.earn(1000);
    }
    if (c.promo && !promos.length) G.toast("No promo cards exist yet, so you got 1,000 coins instead.");
    G.store(); G.renderBinder(); paintCodes();
    G.celebrate({ hype: 4, glow: "#ff9bf0" });
    const where = c.god || c.sgod || c.packs || c.boxes ? " Free packs wait on the <b>Open packs</b> page." : c.spin ? " Your free spin is ready!" : "";
    G.toast(`🎁 Code redeemed! You got ${prizeText(c)}.${where}`, 7000);
  }
  let lastCode = "";
  function paintCodes() {
    const el = $("codePanel"); if (!el) return;
    const s = S(), a = s.advent || {}, used = Object.entries(s.codes || {}).filter(([k]) => CODES[k]).sort((x, y) => y[1] - x[1]);
    el.innerHTML = `<div class="panel-head"><div><h2>Got a code? 🎁</h2><p>Type a reward code to get a prize. Each code works once per player.</p></div></div>
      <div class="code-cols">
        <div>
          <form class="code-form" id="rewardCodeForm"><input id="rewardCodeIn" placeholder="Enter code" aria-label="Reward code" autocomplete="off" autocapitalize="characters">
            <button type="submit" class="btn">Redeem</button></form>
          ${a.god > 0 || a.sgod > 0 ? `<p class="code-have">Waiting for you: ${a.sgod > 0 ? `<b>✦ ${a.sgod} Shiny God Pack${a.sgod > 1 ? "s" : ""}</b>` : ""}${a.sgod > 0 && a.god > 0 ? " and " : ""}${a.god > 0 ? `<b>🌟 ${a.god} God Pack${a.god > 1 ? "s" : ""}</b>` : ""}
            <a class="btn small god-btn" href="#play">Go open ${a.god + (a.sgod || 0) > 1 ? "them" : "it"}!</a></p>` : ""}
        </div>
        <div class="code-used">
          <h3>Codes you've used <span class="muted">(${used.length} of ${Object.keys(CODES).length})</span></h3>
          ${used.length ? `<ul>${used.map(([k, t]) => `<li class="${k === lastCode ? "new" : ""}"><b>${esc(k)}</b><span>${esc(prizeText(CODES[k]))}</span><small>${new Date(t).toLocaleDateString()}</small></li>`).join("")}</ul>`
            : `<p class="muted">No codes used yet. Codes you redeem show up here.</p>`}
        </div>
      </div>`;
    $("rewardCodeForm").onsubmit = (e) => { e.preventDefault(); redeem($("rewardCodeIn").value); };
  }

  // =================== Painting ===================
  function paintMe() {
    if ($("rewardsView").hidden) return;
    paintProfile(); paintShowcase(); paintTop(); paintBank(); paintCodes();
  }
  const watch = (id, fn) => new MutationObserver(() => { if (!$(id).hidden) fn(); }).observe($(id), { attributes: true, attributeFilter: ["hidden"] });
  watch("rewardsView", paintMe);
  watch("martView", paintGifts);
  ["pack", "box", "sell", "buy", "trade", "wall", "gift", "game", "spin"].forEach((ev) => G.on(ev, () => { paintChip(); }));
  G.on("pictures", () => { paintChip(); paintMe(); paintGifts(); });
  setInterval(() => { paintChip(); if (!$("rewardsView").hidden) paintBank(); }, 60e3);
  applyTheme(); paintChip();
  setTimeout(() => checkSets(false), 1500);   // sets you already finished pay out once

  window.CardFeatures = { sharePull, openGift, paintMe, checkSets, redeem };
}
