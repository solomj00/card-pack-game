// =====================================================================
//  reels.js — Single Pulls: pay once, win one card from a list.
//  Every card in a reel shows its exact chance and what it's worth.
//  A strip of cards spins past a marker, slows down and stops on your prize.
//  Reels are made from your cards automatically; tune them in REELS below.
// =====================================================================
{
  const G = window.CardGame;
  const $ = (id) => document.getElementById(id);
  const esc = G.esc, fmt = G.fmt;
  // How likely ONE card of each rarity is (common → rarest), so a rarer card is always less likely.
  const WEIGHTS = [10, 4, 1.5, .5, .12, .03, .01];
  const REELS = [
    { id: "starter", name: "Starter Reel", icon: "🎰", color: "#3a7bff", color2: "#7af6ff", pick: () => true, about: "Any card from your set" },
    { id: "rare", name: "Rare Rush", icon: "💎", color: "#8b5cf6", color2: "#ff9bf0", pick: (c) => G.rank(c.rarity) >= 1, about: "Rare or better only", boost: 1 },
    { id: "chase", name: "Chase Reel", icon: "👑", color: "#c9a227", color2: "#ff2e7e", pick: (c) => G.rank(c.rarity) >= 2, about: "Epic or better only", boost: 2 },
  ];
  const MAX = 30, EDGE = 1.12;   // up to 30 cards a reel; the price is a bit above the average win

  // A reel per type too, when a type has enough cards
  function allReels() {
    const cards = G.packCards, out = [];
    const types = [...new Set(cards.map((c) => c.type).filter(Boolean))];
    const list = REELS.concat(types.map((t) => ({ id: "t-" + t, name: `${t} Reel`, icon: "🎯", color: "#22b07d", color2: "#ffc929", pick: (c) => c.type === t, about: `${t} cards only` })));
    for (const r of list) {
      const pool = cards.filter(r.pick);
      if (pool.length < 4) continue;
      // keep the best 30: rarest first, then a mix
      const sorted = pool.slice().sort((a, b) => G.rank(b.rarity) - G.rank(a.rarity) || String(a.id).localeCompare(String(b.id))).slice(0, MAX);
      const base = Math.min(...sorted.map((c) => G.rank(c.rarity)));
      // chance of each card comes from its rarity
      const w = (c) => WEIGHTS[Math.min(WEIGHTS.length - 1, G.rank(c.rarity) - base)] || .005;
      const total = sorted.reduce((t, c) => t + w(c), 0);
      const items = sorted.map((c) => ({ c, p: w(c) / total, v: G.sellValue(c) })).sort((a, b) => b.v - a.v || a.p - b.p);
      const ev = items.reduce((t, x) => t + x.p * x.v, 0);
      out.push({ ...r, items, price: G.coinsOn ? Math.max(5, Math.round((ev * EDGE) / 5) * 5) : 0, ev });
    }
    return out;
  }
  const pctTxt = (p) => (p < .001 ? (p * 100).toFixed(2) : p < .1 ? (p * 100).toFixed(1) : Math.round(p * 1000) / 10) + "%";

  // ---------- The Single Pulls page ----------
  let open = null;   // the reel being looked at
  function paint() {
    const el = $("pullsView");
    const reels = allReels();
    if (!reels.length) { el.innerHTML = `<div class="panel-head"><div><h2>Single pulls 🎰</h2><p>You need at least 4 cards in packs to make a reel. <a href="#make">Make some cards</a>.</p></div></div>`; return; }
    if (open && !reels.find((r) => r.id === open)) open = null;
    if (open) { paintReel(reels.find((r) => r.id === open)); return; }
    el.innerHTML = `<div class="panel-head"><div><h2>Single pulls 🎰</h2><p>Pay once, win <b>one card</b>. Every card shows its exact chance, and the reel spins until it lands on yours. Try a free demo spin first if you like.</p></div></div>
      <div class="reel-list">${reels.map((r) => `<button type="button" class="reel-tile" data-reel="${esc(r.id)}" style="--rc:${r.color};--rc2:${r.color2}">
        <span class="rt-icon">${r.icon}</span><b>${esc(r.name)}</b><small>${esc(r.about)} · ${r.items.length} cards</small>
        <span class="rt-top">${r.items.slice(0, 3).map((x) => `<i class="rt-thumb" style="--glow:${esc(G.rarityOf(x.c).glow || "#8e9ab0")}" title="${esc(x.c.name)}"></i>`).join("")}<em>Top prize: ${esc(r.items[0].c.name)}</em></span>
        <span class="rt-price">${r.price ? G.coinTag(r.price) : "Free"}</span></button>`).join("")}</div>`;
    el.querySelectorAll("[data-reel]").forEach((b) => (b.onclick = () => { open = b.dataset.reel; paint(); el.scrollIntoView({ behavior: "smooth", block: "start" }); }));
  }
  function paintReel(r, result) {
    const el = $("pullsView");
    el.innerHTML = `<div class="reel-page" style="--rc:${r.color};--rc2:${r.color2}">
      <div class="pp-nav"><button type="button" class="btn small alt" id="reelBack">← All reels</button></div>
      <div class="reel-head"><span class="rt-icon rt-icon-lg">${r.icon}</span><div><h2>${esc(r.name)}</h2><p class="muted">${esc(r.about)} · ${r.items.length} cards · avg. value ${fmt(r.ev)}</p></div></div>
      <div class="reel-machine" id="reelMachine"><div class="reel-marker" aria-hidden="true"></div><div class="reel-strip" id="reelStrip">${stripHTML(r, 40)}</div></div>
      <div class="reel-result" id="reelResult"></div>
      <div class="actions reel-acts"><button type="button" class="btn" id="reelSpin">Spin${r.price ? " · " + G.coinTag(r.price) : ""}</button><button type="button" class="btn alt" id="reelDemo">🧪 Demo spin</button></div>
      <section class="pp-sec"><div class="pp-h"><h3>Every card in this reel</h3><p class="muted">Exact chance of each card</p></div>
        <div class="reel-odds">${r.items.map((x) => `<div class="ro-row${G.save.owned[x.c.id] ? "" : " need"}"><div class="mini${G.rarityOf(x.c).shine ? " shine" : ""}">${G.cardHTML(x.c)}</div>
          <div class="ro-txt"><b>${esc(x.c.name)}</b><span class="rbadge" style="--glow:${esc(G.rarityOf(x.c).glow || "#8e9ab0")}">${esc(G.rarityOf(x.c).label)}</span>${G.coinsOn ? `<small>Worth ${G.coinTag(x.v)}</small>` : ""}</div><b class="ro-pct">${pctTxt(x.p)}</b></div>`).join("")}</div></section></div>`;
    $("reelBack").onclick = () => { open = null; paint(); };
    $("reelSpin").onclick = () => spin(r, false);
    $("reelDemo").onclick = () => spin(r, true);
  }
  const pickItem = (r) => { let roll = Math.random(); for (const x of r.items) { roll -= x.p; if (roll <= 0) return x; } return r.items[r.items.length - 1]; };
  const tile = (x, win) => `<div class="reel-card${win ? " win" : ""}" style="--glow:${esc(G.rarityOf(x.c).glow || "#8e9ab0")}"><div class="mini">${G.cardHTML(x.c)}</div></div>`;
  function stripHTML(r, n, winner, at) {
    let out = "";
    for (let i = 0; i < n; i++) out += tile(i === at ? winner : pickItem(r), i === at);
    return out;
  }

  // ---------- Spin! ----------
  let spinning = false;
  async function spin(r, demo) {
    if (spinning) return;
    if (!demo && r.price && !G.spend(r.price)) { G.toast("Not enough coins."); return; }
    spinning = true;
    const win = pickItem(r), AT = 44, strip = $("reelStrip"), machine = $("reelMachine");
    $("reelResult").innerHTML = ""; $("reelSpin").disabled = $("reelDemo").disabled = true;
    strip.style.transition = "none"; strip.style.transform = "translateX(0)";
    strip.innerHTML = stripHTML(r, AT + 6, win, AT);
    machine.classList.remove("landed"); machine.classList.toggle("demo", demo);
    const cardW = strip.firstElementChild.getBoundingClientRect().width + 10;   // card + gap
    const center = machine.clientWidth / 2, jitter = (Math.random() - .5) * cardW * .6;
    const dist = AT * cardW + cardW / 2 - center + jitter;
    const fast = G.calm, dur = fast ? 0.4 : 5.2;
    void strip.offsetWidth;
    strip.style.transition = `transform ${dur}s cubic-bezier(.08, .7, .12, 1)`;
    strip.style.transform = `translateX(${-dist}px)`;
    // ticking as cards pass the marker
    if (!fast) {
      let lastI = -1; const t0 = performance.now();
      const tick = () => {
        const m = new DOMMatrix(getComputedStyle(strip).transform), i = Math.floor((-m.m41 + center) / cardW);
        if (i !== lastI) { lastI = i; G.tone(900 + (i % 2) * 120, 0, .03, "square", .02); }
        if (performance.now() - t0 < dur * 1000) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
    await new Promise((res) => setTimeout(res, dur * 1000 + 120));
    // settle exactly on the winner's centre
    strip.style.transition = "transform .35s ease-out"; strip.style.transform = `translateX(${-(AT * cardW + cardW / 2 - center)}px)`;
    machine.classList.add("landed");
    const rr = G.rarityOf(win.c);
    G.celebrate(rr); G.sfx.flip();
    let isNew = false;
    if (!demo) {
      const s = G.save; isNew = !s.owned[win.c.id];
      s.owned[win.c.id] = (s.owned[win.c.id] || 0) + 1; s.best = Math.max(s.best, G.rank(win.c.rarity));
      s.history = s.history || [];
      s.history.unshift({ t: Date.now(), pack: r.name, reel: true, cards: [{ id: win.c.id, s: 0, g: 0, p: pctTxt(win.p) }] }); s.history.length = Math.min(s.history.length, 100);
      G.store(); G.renderBinder(); G.emit("game", { coins: 0 });
    }
    $("reelResult").innerHTML = `<div class="rr-card" style="--glow:${esc(rr.glow || "#fff")}"><b>${demo ? "🧪 Demo: you would have won" : "You won"}</b>
      <span class="rr-name">${esc(win.c.name)}</span><span class="rbadge" style="--glow:${esc(rr.glow || "#8e9ab0")}">${esc(rr.label)}</span> <small class="muted">${pctTxt(win.p)} chance</small>${isNew ? ' <em class="newtag">New!</em>' : ""}
      ${!demo && G.coinsOn ? `<div class="actions"><button type="button" class="btn small" id="rrKeep">✓ Keep it</button><button type="button" class="btn small alt" id="rrSell">Sell ${G.coinTag(win.v)}</button></div>` : ""}</div>`;
    if ($("rrKeep")) {
      $("rrKeep").onclick = () => { $("reelResult").querySelector(".actions").innerHTML = '<span class="ks-sold">Kept! It\'s in your collection.</span>'; };
      $("rrSell").onclick = () => { const v = G.sellValue(win.c); const s = G.save; s.owned[win.c.id]--; if (!s.owned[win.c.id]) delete s.owned[win.c.id]; G.earn(v); G.emit("sell", { n: 1, coins: v }); G.store(); G.renderBinder();
        $("reelResult").querySelector(".actions").innerHTML = `<span class="ks-sold">Sold +${fmt(v)}</span>`; };
    }
    $("reelSpin").disabled = $("reelDemo").disabled = false;
    spinning = false;
  }

  window.CardReels = { paint, allReels };
}
