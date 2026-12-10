// =====================================================================
//  games.js — Mini games.
//  Wheel Wall: a wall of prize wheels. Each wheel has its own price and
//  prizes (coins or cards). Spin one, or spin the whole wall at once.
//  To change a wheel, edit WALL below: price (0 = free), and slices with
//  coins or a card rarity plus a chance (bigger = more likely).
// =====================================================================
{
  const G = window.CardGame;
  const $ = (id) => document.getElementById(id);
  const esc = G.esc;

  const FREE_EVERY_MIN = 60;   // the free wheel can spin once an hour
  const WALL = [
    { id: "lucky", name: "Lucky wheel", price: 0, color: "#5fe0a5",
      slices: [[10, 4], [25, 3], [50, 2], [100, 1], [250, .5], [1000, .1]] },
    { id: "bronze", name: "Bronze", price: 100, color: "#d58a4a",
      slices: [[0, 3], [50, 3], [100, 2.5], [200, 1.5], [500, .5], [2000, .04]] },
    { id: "cards", name: "Card wheel", price: 150, color: "#4f8cff",
      slices: [["common", 50], ["rare", 30], ["epic", 14], ["legendary", 5], ["exotic", 1]] },
    { id: "silver", name: "Silver", price: 500, color: "#c9d3e6",
      slices: [[0, 3], [250, 3], [500, 2.5], [1000, 1.5], [2500, .5], [10000, .04]] },
    { id: "mystery", name: "Mystery", price: 750, color: "#b56cff",
      slices: [[0, 3], [300, 3], [700, 2.5], [1500, 1], ["epic", 1.2], ["legendary", .5], [5000, .1]] },
    { id: "hits", name: "Hit wheel", price: 2000, color: "#ff4fd8",
      slices: [["epic", 60], ["legendary", 30], ["exotic", 9], ["impossible", 1]] },
    { id: "gold", name: "Gold", price: 2500, color: "#ffcf33",
      slices: [[0, 3], [1250, 3], [2500, 2.5], [5000, 1.5], [12500, .5], [50000, .04]] },
    { id: "diamond", name: "Diamond", price: 10000, color: "#7af6ff",
      slices: [[0, 3], [5000, 3], [10000, 2.5], [20000, 1.5], [50000, .5], [100000, .04]] },
  ];
  const COLORS = ["#ff2e7e", "#3a7bff", "#22b07d", "#ff8a3d", "#8b5cf6", "#e0446a", "#1ea7c9", "#f0b429"];

  const W = () => { const s = G.save; s.wall = s.wall || { free: 0, won: 0, spent: 0, best: 0 }; return s.wall; };
  const short = (n) => (n >= 1e6 ? +(n / 1e6).toFixed(1) + "M" : n >= 1000 ? +(n / 1000).toFixed(1) + "K" : String(n));
  const isCard = (v) => typeof v === "string";
  const rot = {}, busy = {};

  // ---------- Draw one wheel ----------
  function wheelSVG(w) {
    const total = w.slices.reduce((t, s) => t + s[1], 0), R = 96;
    const top = Math.max(...w.slices.filter((s) => !isCard(s[0])).map((s) => s[0]), 0);
    const pt = (d, r) => [r * Math.sin((d * Math.PI) / 180), -r * Math.cos((d * Math.PI) / 180)];
    let at = 0, out = "";
    w.mids = [];
    w.slices.forEach(([v, ch], i) => {
      const span = (ch / total) * 360, a0 = at, a1 = at + span, mid = at + span / 2; at = a1;
      w.mids.push([mid, span]);
      const [x0, y0] = pt(a0, R), [x1, y1] = pt(a1, R);
      const r = isCard(v) ? G.RARITIES[v] : null, jackpot = !r && v === top && v > 0;
      const fill = r ? r.glow || "#888" : jackpot ? "url(#wwGold)" : v === 0 ? "#2a3248" : COLORS[i % COLORS.length];
      out += `<path d="M0 0 L${x0.toFixed(2)} ${y0.toFixed(2)} A${R} ${R} 0 ${span > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}Z" fill="${fill}" stroke="#0d1220" stroke-width="1.5"/>`;
      const label = r ? (r.label.length > 6 ? r.label.slice(0, 4) + "." : r.label).toUpperCase() : v === 0 ? "✕" : short(v);
      const fs = Math.max(6.5, Math.min(13, (span / 360) * 2 * Math.PI * 62 * 0.6));
      const flip = mid > 180;
      out += `<text transform="rotate(${(mid - 90).toFixed(2)}) translate(${R - 8} 0)${flip ? " rotate(180)" : ""}" text-anchor="${flip ? "start" : "end"}" dominant-baseline="central"
        font-size="${fs.toFixed(1)}" font-weight="800" fill="${jackpot || r ? "#1a1306" : "#fff"}" font-family="Sora, sans-serif">${label}</text>`;
    });
    const bulbs = Array.from({ length: 16 }, (_, i) => { const [x, y] = pt(i * 22.5, R + 5); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.2" fill="#fff8d6"/>`; }).join("");
    return `<svg viewBox="-112 -118 224 230" class="ww-svg" aria-hidden="true">
      <defs><linearGradient id="wwGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3c4"/><stop offset=".5" stop-color="#ffcf33"/><stop offset="1" stop-color="#c58b14"/></linearGradient></defs>
      <g class="ww-rot" transform="rotate(${(rot[w.id] || 0) % 360})">${out}</g>
      <circle r="${R + 5}" fill="none" stroke="${w.color}" stroke-width="5"/>${bulbs}
      <path d="M0 ${-R + 10} L-9 ${-R - 14} L9 ${-R - 14} Z" fill="#fff" stroke="#0d1220" stroke-width="2"/>
    </svg>`;
  }

  // ---------- Paint the wall ----------
  const freeLeft = () => Math.max(0, W().free + FREE_EVERY_MIN * 60e3 - Date.now());
  const clock = (ms) => { const m = Math.ceil(ms / 60e3); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`; };
  function paint() {
    if ($("gamesView").hidden) return;
    const s = W(), coins = G.save.coins || 0;
    $("wwStats").innerHTML = `<span>Won <b>${G.fmt(s.won)}</b></span><span>Spent <b>${G.fmt(s.spent)}</b></span><span>Biggest win <b>${G.fmt(s.best)}</b></span>`;
    if (!$("wall").children.length) {
      $("wall").innerHTML = WALL.map((w) => `<div class="ww" data-w="${w.id}" style="--wc:${w.color}">
        <div class="ww-head"><b>${esc(w.name)}</b><span>${w.slices.some((x) => isCard(x[0])) ? "Cards" : "Up to " + short(Math.max(...w.slices.map((x) => (isCard(x[0]) ? 0 : x[0]))))}</span></div>
        <div class="ww-wheel">${wheelSVG(w)}<div class="ww-hub"></div></div>
        <div class="ww-prize" aria-live="polite"></div>
        <button type="button" class="btn small ww-btn" data-spin="${w.id}"></button></div>`).join("");
    }
    let all = 0;
    WALL.forEach((w) => {
      const el = $("wall").querySelector(`[data-w="${w.id}"]`), b = el.querySelector(".ww-btn");
      const free = w.price === 0, wait = free ? freeLeft() : 0;
      b.disabled = busy[w.id] || (free ? wait > 0 : coins < w.price);
      b.innerHTML = busy[w.id] ? "Spinning…" : free ? (wait > 0 ? `Free in ${clock(wait)}` : "Spin free!") : `Spin · ${G.coinTag(w.price)}`;
      if (!busy[w.id] && !free) all += w.price;
    });
    const can = WALL.filter((w) => !busy[w.id] && (w.price === 0 ? freeLeft() === 0 : true));
    const cost = can.reduce((t, w) => t + w.price, 0);
    $("wwAll").disabled = !can.length || coins < cost || Object.values(busy).some(Boolean);
    $("wwAll").innerHTML = `Spin the whole wall · ${G.coinTag(cost)}`;
  }

  // ---------- Pick a prize and spin ----------
  function pickCard(rarity) {
    const cards = G.packCards; if (!cards.length) return null;
    const has = new Set(cards.map((c) => G.rank(c.rarity)));
    const r = G.resolveRank(G.rank(rarity), "common", has);
    const pool = cards.filter((c) => G.rank(c.rarity) === r);
    return pool[Math.floor(Math.random() * pool.length)] || null;
  }
  function spin(w, quiet = false) {
    if (busy[w.id]) return Promise.resolve(null);
    if (w.price === 0) { if (freeLeft() > 0) return Promise.resolve(null); W().free = Date.now(); }
    else { if (!G.spend(w.price)) return Promise.resolve(null); W().spent += w.price; }
    const total = w.slices.reduce((t, s) => t + s[1], 0);
    let roll = Math.random() * total, i = w.slices.length - 1;
    for (let k = 0; k < w.slices.length; k++) { roll -= w.slices[k][1]; if (roll <= 0) { i = k; break; } }
    const el = $("wall").querySelector(`[data-w="${w.id}"]`);
    el.querySelector(".ww-wheel").innerHTML = wheelSVG(w) + '<div class="ww-hub"></div>';
    el.querySelector(".ww-prize").innerHTML = "";
    el.classList.remove("won", "ww-big");
    busy[w.id] = true; G.store(); paint();
    const [mid, span] = w.mids[i], from = rot[w.id] || 0;
    const target = from + 360 * (4 + Math.floor(Math.random() * 2)) + ((((-mid - (Math.random() - .5) * span * .7 - from) % 360) + 360) % 360);
    const g = el.querySelector(".ww-rot"), dur = (G.calm ? 1.2 : 2.6 + Math.random() * 1.2) * 1000;
    const ease = (t) => 1 - Math.pow(1 - t, 4);
    let t0 = performance.now(), last = from;
    return new Promise((done) => {
      const frame = (now) => {
        const t = Math.min(1, (now - t0) / dur), d = from + (target - from) * ease(t);
        g.setAttribute("transform", `rotate(${(d % 360).toFixed(2)})`);
        if (!quiet && d - last >= 30 && G.tone) { G.tone(1300, 0, .02, "square", .02); last = d; }
        if (t < 1) requestAnimationFrame(frame);
        else { rot[w.id] = target; busy[w.id] = false; done(land(w, w.slices[i][0], el)); }
      };
      requestAnimationFrame(frame);
    });
  }
  function land(w, v, el) {
    const s = W(); let html, value = 0, card = null, big = false;
    if (isCard(v)) {
      card = pickCard(v);
      if (card) {
        const isNew = !G.save.owned[card.id];
        G.save.owned[card.id] = (G.save.owned[card.id] || 0) + 1;
        G.save.best = Math.max(G.save.best, G.rank(card.rarity));
        const r = G.rarityOf(card); big = G.rank(card.rarity) >= 3;
        html = `<button type="button" class="ww-card ph-card" data-id="${esc(card.id)}" style="--glow:${esc(r.glow || "#fff")}" aria-label="Look at ${esc(card.name)}">
            ${card.image ? `<img src="${esc(card.image)}" alt="" onerror="this.remove()">` : `<b>${esc(card.name.slice(0, 2))}</b>`}<i>${esc(r.symbol || "")}</i></button>
          <span><b>${esc(card.name)}</b><small>${esc(r.label)}${isNew ? " · New!" : ""}</small></span>`;
      } else { value = 50; html = `<b class="ww-coins">+50</b><small>No cards yet, so coins instead</small>`; }
    } else if (v === 0) {
      html = `<span class="ww-miss">No prize this time</span>`;
    } else {
      value = v; const top = Math.max(...w.slices.filter((x) => !isCard(x[0])).map((x) => x[0]));
      big = v === top || v >= (w.price || 100) * 4;
      html = `<b class="ww-coins">${v === top ? "JACKPOT! " : ""}+${G.fmt(v)}</b>`;
    }
    if (value) { G.earn(value); s.won += value; s.best = Math.max(s.best, value); }
    G.store(); G.renderBinder();
    el.querySelector(".ww-prize").innerHTML = html;
    el.classList.add("won"); if (big) el.classList.add("ww-big");
    G.emit("wall", { wheel: w.id, coins: value, card: card && card.id });
    paint();
    return { w, value, card, big };
  }
  async function spinOne(id) {
    const w = WALL.find((x) => x.id === id);
    const r = await spin(w);
    if (r && r.big) G.celebrate(r.card ? G.rarityOf(r.card) : { hype: 2, glow: "#ffcf33" });
    else if (r && (r.value || r.card) && G.sfx) G.sfx.flip();
  }
  async function spinAll() {
    const ws = WALL.filter((w) => !busy[w.id] && (w.price === 0 ? freeLeft() === 0 : true));
    const cost = ws.reduce((t, w) => t + w.price, 0);
    if (!ws.length || (G.save.coins || 0) < cost) { G.toast("Not enough coins to spin the whole wall."); return; }
    $("wall").classList.add("all");
    const res = (await Promise.all(ws.map((w, k) => new Promise((r) => setTimeout(() => r(spin(w, k > 0)), k * 90))))).filter(Boolean);
    $("wall").classList.remove("all");
    const coins = res.reduce((t, r) => t + r.value, 0), cards = res.filter((r) => r.card);
    const best = res.filter((r) => r.big).sort((a, b) => (b.card ? G.rank(b.card.rarity) * 1e6 : b.value) - (a.card ? G.rank(a.card.rarity) * 1e6 : a.value))[0];
    if (best) G.celebrate(best.card ? G.rarityOf(best.card) : { hype: 2, glow: "#ffcf33" });
    G.toast(`Wall spun! You paid ${G.fmt(cost)} and won ${G.fmt(coins)} coins${cards.length ? ` and ${cards.length} card${cards.length > 1 ? "s" : ""}` : ""}.`, 4500);
  }

  $("wall").addEventListener("click", (e) => {
    const b = e.target.closest("[data-spin]"); if (b) { spinOne(b.dataset.spin); return; }
    const c = e.target.closest(".ww-card[data-id]"); if (c) G.inspect(c.dataset.id);
  });
  $("wwAll").onclick = spinAll;
  G.on("pictures", paint);
  setInterval(() => { if (!$("gamesView").hidden) paint(); }, 30e3);
  window.CardGames = { paint };
}
