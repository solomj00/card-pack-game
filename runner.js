// =====================================================================
//  runner.js — Card Dash: an endless runner mini game.
//  Run through a sunset city, jump and duck past obstacles, grab coins,
//  sleeves (a shield) and the odd glowing card. Tap, Space or ↑ to jump
//  (twice for a double jump); swipe down, S or ↓ to duck.
//  Tune the numbers in RUN below.
// =====================================================================
{
  const G = window.CardGame;
  const $ = (id) => document.getElementById(id);
  const esc = G.esc, fmt = G.fmt;
  const RUN = {
    gravity: 2300, jump: 800, jump2: 700,       // physics (pixels per second)
    speed: 340, speedUp: 9, maxSpeed: 920,       // run speed and how fast it ramps up
    metersPerCoin: 20,                           // bonus coins: 1 for every 20 m
    cardsPerDay: 5,                              // glowing card pickups a day
    cardEvery: [22, 38],                         // seconds between card pickups
  };
  const MG = () => { const s = G.save; s.mg = s.mg || {}; if (s.runDay !== G.dayKey()) { s.runDay = G.dayKey(); s.mg.runCards = 0; } return s.mg; };

  let cv, ctx, W = 800, H = 360, DPR = 1, raf = 0, last = 0;
  let st = null;        // the current run
  let mode = "ready";   // ready | run | dead | paused
  const GROUND = () => H - 62;
  const rnd = (a, b) => a + Math.random() * (b - a);

  // ---------- Panel ----------
  function paint() {
    const mg = MG(), pane = $("runPane");
    pane.innerHTML = `<div class="panel-head"><div><h2>Card Dash</h2><p>Run as far as you can through the sunset city. <b>Tap, Space or ↑</b> to jump (tap again in the air for a double jump). <b>Swipe down, S or ↓</b> to duck under bats. Grab coins, 🛡️ sleeves to block one hit, and glowing cards to keep them.</p></div>
        <div class="ww-stats"><span>Best run <b>${fmt(mg.runBest || 0)} m</b></span><span>Most coins <b>${fmt(mg.runTop || 0)}</b></span><span>Cards today <b>${mg.runCards || 0} / ${RUN.cardsPerDay}</b></span></div></div>
      <div class="run-wrap" id="runWrap">
        <canvas id="runCv" tabindex="0" aria-label="Card Dash game. Press Space to jump, down arrow to duck."></canvas>
        <div class="run-hud" id="runHud" hidden><span id="runM">0 m</span><span id="runC">🪙 0</span><span id="runS" hidden>🛡️</span></div>
        <div class="run-over" id="runOver"></div>
        <div class="run-pad" aria-hidden="true"><button type="button" id="runDuck">▼ Duck</button><button type="button" id="runJump">▲ Jump</button></div>
      </div>`;
    cv = $("runCv"); ctx = cv.getContext("2d");
    size(); wire(); overlay();
    if (!st) { st = fresh(); }
    draw();
  }
  function size() {
    const w = $("runWrap").clientWidth || 800;
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = w; H = Math.max(280, Math.min(380, Math.round(w * 0.45)));
    cv.width = W * DPR; cv.height = H * DPR; cv.style.height = H + "px";
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    makeSkyline();
  }

  // ---------- A fresh run ----------
  function fresh() {
    return { t: 0, dist: 0, speed: RUN.speed, coins: 0, cardsGot: [], shield: false,
      p: { x: 92, y: GROUND(), vy: 0, air: false, jumps: 0, duck: 0, run: 0, hurt: 0 },
      things: [], fx: [], nextOb: 1.2, nextCoin: 0.6, nextCard: rnd(...RUN.cardEvery), nextShield: rnd(14, 24), shake: 0 };
  }

  // ---------- Controls ----------
  let wired = false;
  function wire() {
    const press = (e) => { e.preventDefault(); cv.focus({ preventScroll: true }); act("jump"); };
    cv.onpointerdown = (e) => { press(e); sy = e.clientY; };
    let sy = null;
    cv.onpointermove = (e) => { if (sy != null && e.clientY - sy > 28) { act("duck"); sy = null; } };
    cv.onpointerup = () => { sy = null; };
    $("runJump").onpointerdown = press;
    $("runDuck").onpointerdown = (e) => { e.preventDefault(); act("duck"); };
    if (wired) return; wired = true;
    addEventListener("keydown", (e) => {
      if (!visible() || e.target.closest("input,textarea,select")) return;
      // Between runs, the arrow keys and Space scroll the page as normal unless you've clicked the game
      if ((mode === "ready" || mode === "dead") && !$("runWrap").contains(document.activeElement)) return;
      if ([" ", "ArrowUp", "w", "W"].includes(e.key)) { e.preventDefault(); act("jump"); }
      else if (["ArrowDown", "s", "S"].includes(e.key)) { e.preventDefault(); act("duck"); }
      else if (e.key === "p" || e.key === "P" || e.key === "Escape") { if (mode === "run") pause(); else if (mode === "paused") resume(); }
    }, true);
    addEventListener("resize", () => { if (visible() && cv) { size(); draw(); } });
    document.addEventListener("visibilitychange", () => { if (document.hidden && mode === "run") pause(); });
  }
  const visible = () => { const p = $("runPane"); return p && !p.hidden && !$("gamesView").hidden; };
  function act(a) {
    if (mode === "ready" || mode === "dead") { if (a === "jump") begin(); return; }
    if (mode === "paused") { resume(); return; }
    const p = st.p;
    if (a === "jump") {
      if (!p.air) { p.vy = -RUN.jump; p.air = true; p.jumps = 1; p.duck = 0; G.tone(520, 0, .09, "square", .04); dust(p.x, GROUND(), 6); }
      else if (p.jumps < 2) { p.vy = -RUN.jump2; p.jumps = 2; G.tone(700, 0, .1, "square", .04); ring(p.x + 17, p.y - 20); }
    } else if (a === "duck") {
      if (p.air) p.vy = Math.max(p.vy, 900);   // drop fast
      p.duck = 0.55; G.tone(240, 0, .06, "sine", .04);
    }
  }
  function begin() { st = fresh(); mode = "run"; $("runHud").hidden = false; overlay(); last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); G.tone(392, 0, .1, "triangle", .05); G.tone(587, .1, .14, "triangle", .05); }
  function pause() { mode = "paused"; overlay(); }
  function resume() { mode = "run"; overlay(); last = performance.now(); raf = requestAnimationFrame(loop); }

  // ---------- The loop ----------
  function loop(now) {
    if (mode !== "run") return;
    if (!visible()) { pause(); return; }
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    step(dt); draw();
    raf = requestAnimationFrame(loop);
  }
  function step(dt) {
    const s = st, p = s.p, g = GROUND();
    s.t += dt; s.speed = Math.min(RUN.maxSpeed, s.speed + RUN.speedUp * dt);
    const dx = s.speed * dt; s.dist += dx / 10;
    // player
    p.run += dt * s.speed / 40;
    p.duck = Math.max(0, p.duck - dt);
    p.vy += RUN.gravity * dt; p.y += p.vy * dt;
    if (p.y >= g) { if (p.air && p.vy > 300) dust(p.x + 10, g, 5); p.y = g; p.vy = 0; p.air = false; p.jumps = 0; }
    p.hurt = Math.max(0, p.hurt - dt);
    // spawning
    s.nextOb -= dt; s.nextCoin -= dt; s.nextCard -= dt; s.nextShield -= dt;
    const far = W + 40;
    if (s.nextOb <= 0) { spawnObstacle(far); s.nextOb = rnd(0.75, 1.5) * (RUN.speed / s.speed) ** 0.35 + 220 / s.speed; }
    if (s.nextCoin <= 0) { spawnCoins(far + rnd(80, 260)); s.nextCoin = rnd(1.4, 2.6); }
    if (s.nextCard <= 0) { if ((MG().runCards || 0) + s.cardsGot.length < RUN.cardsPerDay && G.packCards.length) s.things.push({ k: "card", x: far, y: g - rnd(110, 150), w: 30, h: 42, bob: Math.random() * 6 }); s.nextCard = rnd(...RUN.cardEvery); }
    if (s.nextShield <= 0) { if (!s.shield) s.things.push({ k: "shield", x: far, y: g - rnd(80, 130), w: 28, h: 30, bob: 0 }); s.nextShield = rnd(18, 30); }
    // move + collide
    const box = hitbox(p);
    for (const o of s.things) {
      o.x -= dx * (o.k === "bat" ? 1.18 : 1);
      if (o.k === "bat") o.flap = (o.flap || 0) + dt * 14;
      if (o.k === "card" || o.k === "shield") o.bob += dt * 3;
      if (o.gone) continue;
      const ob = o.k === "coin" ? { x: o.x - 9, y: o.y - 9, w: 18, h: 18 } : { x: o.x + 4, y: o.y + 4, w: o.w - 8, h: o.h - 6 };
      if (!(box.x < ob.x + ob.w && box.x + box.w > ob.x && box.y < ob.y + ob.h && box.y + box.h > ob.y)) continue;
      if (o.k === "coin") { o.gone = true; s.coins++; sparkle(o.x, o.y, "#ffd84a", 5); G.tone(1320 + (s.coins % 5) * 80, 0, .06, "triangle", .035); }
      else if (o.k === "card") { o.gone = true; grabCard(o); }
      else if (o.k === "shield") { o.gone = true; s.shield = true; ring(o.x, o.y); G.tone(660, 0, .12, "sine", .06); G.tone(990, .08, .16, "sine", .05); }
      else if (p.hurt <= 0) {
        if (s.shield) { s.shield = false; p.hurt = 1.1; o.gone = true; sparkle(o.x + o.w / 2, o.y + o.h / 2, "#7af6ff", 16); s.shake = .25; G.tone(200, 0, .2, "sawtooth", .06); }
        else { crash(); return; }
      }
    }
    s.things = s.things.filter((o) => o.x > -120 && !o.gone);
    for (const f of s.fx) { f.t += dt; f.x += (f.vx - (f.stick ? 0 : s.speed * .3)) * dt; f.y += f.vy * dt; f.vy += (f.g || 0) * dt; }
    s.fx = s.fx.filter((f) => f.t < f.life);
    s.shake = Math.max(0, s.shake - dt);
    $("runM").textContent = fmt(s.dist) + " m"; $("runC").textContent = "🪙 " + s.coins; $("runS").hidden = !s.shield;
  }
  function hitbox(p) {
    const h = p.duck > 0 && !p.air ? 26 : 46;
    return { x: p.x + 6, y: p.y - h + 3, w: 22, h: h - 4 };
  }
  function spawnObstacle(x) {
    const g = GROUND(), s = st, hard = Math.min(1, s.t / 60);
    const r = Math.random();
    if (r < 0.34) { const n = 1 + Math.floor(Math.random() * (1 + hard * 2.2)); s.things.push({ k: "spike", x, y: g - 26, w: 24 * n, h: 26 }); }
    else if (r < 0.62) { const tall = Math.random() < .3 + hard * .3; s.things.push({ k: "crate", x, y: g - (tall ? 66 : 36), w: 36, h: tall ? 66 : 36 }); }
    else if (r < 0.84 || s.t < 8) { s.things.push({ k: "bat", x, y: g - 66, w: 38, h: 22 }); }
    else { // a crate with a bat above it: jump the crate low, or duck the bat… choose!
      s.things.push({ k: "crate", x, y: g - 36, w: 36, h: 36 });
      s.things.push({ k: "bat", x: x + 170, y: g - rnd(66, 118), w: 38, h: 22 });
    }
  }
  function spawnCoins(x) {
    const g = GROUND(), n = 5 + Math.floor(Math.random() * 4), arc = Math.random() < .5;
    for (let i = 0; i < n; i++) st.things.push({ k: "coin", x: x + i * 30, y: arc ? g - 40 - Math.sin((i / (n - 1)) * Math.PI) * 110 : g - 30 - (Math.random() < .4 ? 70 : 0) * (i === 0 ? 1 : 0) });
  }
  // a glowing card: rarer ones are rarer
  function grabCard(o) {
    const cards = G.packCards; if (!cards.length) return;
    const R = Object.keys(G.RARITIES), w = [55, 28, 12, 4, 1, .4, .2];
    let roll = Math.random() * w.slice(0, R.length).reduce((a, b) => a + b, 0), want = 0;
    for (let i = 0; i < R.length; i++) { roll -= w[i] || 0; if (roll <= 0) { want = i; break; } }
    const has = new Set(cards.map((c) => G.rank(c.rarity))), rk = G.resolveRank(want, R[want], has);
    const pool = cards.filter((c) => G.rank(c.rarity) === rk), c = pool[Math.floor(Math.random() * pool.length)];
    if (!c) return;
    st.cardsGot.push(c);
    sparkle(o.x + 15, o.y + 20, G.rarityOf(c).glow || "#fff", 22); ring(o.x + 15, o.y + 20);
    [0, 4, 7, 12].forEach((n, i) => G.tone(880 * Math.pow(2, n / 12), i * .06, .18, "triangle", .05));
    st.fx.push({ k: "text", txt: "+ " + c.name, color: G.rarityOf(c).glow || "#fff", x: o.x, y: o.y - 10, vx: 0, vy: -40, t: 0, life: 1.4 });
  }
  function crash() {
    const s = st, mg = MG();
    mode = "dead"; s.shake = .4; sparkle(s.p.x + 17, s.p.y - 20, "#ff4f6d", 26);
    G.tone(160, 0, .35, "sawtooth", .08); G.tone(90, .1, .5, "sine", .1);
    draw();
    const meters = Math.floor(s.dist), bonus = Math.floor(meters / RUN.metersPerCoin), total = s.coins + bonus;
    const best = meters > (mg.runBest || 0);
    mg.runBest = Math.max(mg.runBest || 0, meters); mg.runTop = Math.max(mg.runTop || 0, total); mg.runs = (mg.runs || 0) + 1;
    mg.runCards = (mg.runCards || 0) + s.cardsGot.length;
    const sv = G.save;
    s.cardsGot.forEach((c) => { s.newIds = s.newIds || new Set(); if (!sv.owned[c.id]) s.newIds.add(c.id); sv.owned[c.id] = (sv.owned[c.id] || 0) + 1; sv.best = Math.max(sv.best, G.rank(c.rarity)); });
    if (total) G.earn(total);
    G.store(); G.renderBinder(); G.emit("game", { coins: total });
    s.result = { meters, bonus, total, best };
    $("runHud").hidden = true;
    setTimeout(() => { if (mode === "dead") overlay(); }, 450);
  }

  // ---------- Overlay (start, pause, results) ----------
  function overlay() {
    const o = $("runOver"); if (!o) return;
    if (mode === "run") { o.hidden = true; o.innerHTML = ""; return; }
    o.hidden = false;
    if (mode === "paused") { o.innerHTML = `<div class="run-card"><h3>Paused</h3><button type="button" class="btn" data-run="go">Keep running</button></div>`; }
    else if (mode === "ready") {
      o.innerHTML = `<div class="run-card"><h3>Card Dash</h3><p>Jump the spikes and crates, duck the bats.<br>Coins, sleeves and cards are yours to grab.</p>
        <button type="button" class="btn" data-run="go">▶ Run!</button><small class="muted">Free to play · Space / tap to start</small></div>`;
    } else if (st && st.result) {
      const r = st.result;
      o.innerHTML = `<div class="run-card">${r.best ? '<p class="run-best">🏆 New best!</p>' : ""}<h3>${fmt(r.meters)} m</h3>
        <div class="run-sum"><span>🪙 Coins grabbed <b>${fmt(st.coins)}</b></span><span>📏 Distance bonus <b>${fmt(r.bonus)}</b></span><span class="tot">You earned ${G.coinTag(r.total)}</span></div>
        ${st.cardsGot.length ? `<p class="muted">Cards you grabbed:</p><div class="run-cards">${st.cardsGot.map((c) => `<div class="mini${G.rarityOf(c).shine ? " shine" : ""}">${G.cardHTML(c)}${st.newIds && st.newIds.has(c.id) ? '<em class="bx-new">New!</em>' : ""}</div>`).join("")}</div>` : ""}
        <button type="button" class="btn" data-run="go">↻ Run again</button></div>`;
    }
    o.querySelectorAll("[data-run]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); mode === "paused" ? resume() : begin(); }));
  }

  // ---------- Effects ----------
  function sparkle(x, y, color, n) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = rnd(60, 260); st.fx.push({ k: "dot", color, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 300, t: 0, life: rnd(.4, .8), r: rnd(1.5, 3.5) }); } }
  function dust(x, y, n) { for (let i = 0; i < n; i++) st.fx.push({ k: "dot", color: "rgba(255,220,200,.55)", x: x + rnd(-6, 6), y, vx: rnd(-80, 20), vy: rnd(-90, -20), g: 200, t: 0, life: rnd(.3, .5), r: rnd(2, 4) }); }
  function ring(x, y) { st.fx.push({ k: "ring", x, y, vx: 0, vy: 0, t: 0, life: .45 }); }

  // ---------- Drawing ----------
  let sky = null;
  function makeSkyline() {
    const layer = (n, minH, maxH, wMin, wMax) => { const out = []; let x = 0; while (x < W * 2 + 200) { const w = rnd(wMin, wMax); out.push({ x, w, h: rnd(minH, maxH), win: Math.random() }); x += w + rnd(0, 14); } return { list: out, len: x }; };
    sky = { far: layer(0, 50, 140, 40, 90), near: layer(0, 40, 110, 50, 120),
      stars: Array.from({ length: 60 }, () => ({ x: Math.random() * W, y: Math.random() * H * .45, r: Math.random() * 1.3 + .3, tw: Math.random() * 6 })) };
  }
  function draw() {
    if (!ctx) return;
    const s = st, g = GROUND(), t = s ? s.t : 0, scroll = s ? s.dist * 10 : 0;
    ctx.save();
    if (s && s.shake > 0) ctx.translate(rnd(-6, 6) * s.shake * 3, rnd(-6, 6) * s.shake * 3);
    // sunset sky
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, "#0f0b24"); grad.addColorStop(.5, "#26173f"); grad.addColorStop(.8, "#4a2648"); grad.addColorStop(1, "#6b3448");
    ctx.fillStyle = grad; ctx.fillRect(-10, -10, W + 20, H + 20);
    for (const st2 of sky.stars) { ctx.globalAlpha = .35 + .35 * Math.sin(t * 2 + st2.tw); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(st2.x, st2.y, st2.r, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1;
    // the sun
    const sx = W * .8, sy = g - 70, sg = ctx.createRadialGradient(sx, sy, 6, sx, sy, 80);
    sg.addColorStop(0, "rgba(255,190,140,.35)"); sg.addColorStop(1, "rgba(255,140,110,0)");
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sx, sy, 80, 0, 7); ctx.fill();
    ctx.fillStyle = "rgba(240,160,120,.55)"; ctx.beginPath(); ctx.arc(sx, sy, 26, 0, 7); ctx.fill();
    // skyline layers
    const city = (L, speed, base, color, lit) => {
      const off = (scroll * speed) % L.len;
      ctx.fillStyle = color;
      for (const b of L.list) for (const k of [0, L.len]) {
        const x = b.x - off + k; if (x > W || x + b.w < 0) continue;
        ctx.fillRect(x, base - b.h, b.w, b.h + 80);
        if (lit) { ctx.fillStyle = "rgba(255,214,120,.22)"; for (let wy = base - b.h + 10; wy < base - 8; wy += 14) for (let wx = x + 7; wx < x + b.w - 8; wx += 12) if (((wx * 7 + wy * 3 + b.win * 99) | 0) % 5 === 0) ctx.fillRect(wx, wy, 4, 6); ctx.fillStyle = color; }
      }
    };
    city(sky.far, .15, g - 18, "rgba(52,30,70,.7)", false);
    city(sky.near, .4, g, "#1a0f2a", true);
    // ground
    ctx.fillStyle = "#170c22"; ctx.fillRect(-10, g, W + 20, H - g + 10);
    ctx.fillStyle = "#b8566a"; ctx.fillRect(-10, g, W + 20, 3);
    ctx.fillStyle = "rgba(184,86,106,.25)";
    const dashOff = (scroll * 1) % 40; for (let x = -dashOff; x < W; x += 40) ctx.fillRect(x, g + 16, 20, 3);
    if (s) {
      for (const o of s.things) drawThing(o, t);
      drawPlayer(s.p, t);
      for (const f of s.fx) drawFx(f);
    }
    ctx.restore();
  }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
  function drawThing(o, t) {
    if (o.gone) return;
    if (o.k === "coin") {
      const sq = Math.abs(Math.cos(t * 5 + o.x * .02));
      ctx.fillStyle = "#ffcf33"; ctx.strokeStyle = "#b8860b"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(o.x, o.y, 9 * Math.max(.25, sq), 9, 0, 0, 7); ctx.fill(); ctx.stroke();
    } else if (o.k === "spike") {
      ctx.fillStyle = "#e9e3f5"; const n = Math.round(o.w / 24);
      for (let i = 0; i < n; i++) { ctx.beginPath(); ctx.moveTo(o.x + i * 24, o.y + o.h); ctx.lineTo(o.x + i * 24 + 12, o.y); ctx.lineTo(o.x + i * 24 + 24, o.y + o.h); ctx.fill(); }
      ctx.fillStyle = "rgba(255,79,109,.8)"; ctx.fillRect(o.x, o.y + o.h - 4, o.w, 4);
    } else if (o.k === "crate") {
      ctx.fillStyle = "#8a5a2b"; rr(o.x, o.y, o.w, o.h, 4); ctx.fill();
      ctx.strokeStyle = "#5c3a17"; ctx.lineWidth = 3; ctx.strokeRect(o.x + 3, o.y + 3, o.w - 6, o.h - 6);
      ctx.beginPath(); ctx.moveTo(o.x + 4, o.y + 4); ctx.lineTo(o.x + o.w - 4, o.y + o.h - 4); ctx.stroke();
    } else if (o.k === "bat") {
      const f = Math.sin(o.flap || 0) * 9, cx = o.x + o.w / 2, cy = o.y + 11;
      const shape = () => {
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.quadraticCurveTo(cx - 14, cy - 10 - f, cx - 22, cy + 2 - f); ctx.quadraticCurveTo(cx - 12, cy + 2, cx, cy + 6);
        ctx.moveTo(cx, cy); ctx.quadraticCurveTo(cx + 14, cy - 10 - f, cx + 22, cy + 2 - f); ctx.quadraticCurveTo(cx + 12, cy + 2, cx, cy + 6);
        ctx.moveTo(cx + 7, cy + 2); ctx.arc(cx, cy + 2, 7, 0, 7);
      };
      ctx.save(); ctx.shadowColor = "#ff4f6d"; ctx.shadowBlur = 14;
      ctx.fillStyle = "#ff3d6e"; shape(); ctx.fill();
      ctx.shadowBlur = 0; ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.lineJoin = "round"; shape(); ctx.stroke(); ctx.restore();
      ctx.fillStyle = "#ffe14a"; ctx.fillRect(cx - 4, cy, 3, 3); ctx.fillRect(cx + 1, cy, 3, 3);
    } else if (o.k === "card" || o.k === "shield") {
      const y = o.y + Math.sin(o.bob) * 6, cx = o.x + o.w / 2, cy = y + o.h / 2;
      const gl = ctx.createRadialGradient(cx, cy, 4, cx, cy, 40); gl.addColorStop(0, o.k === "card" ? "rgba(255,240,160,.9)" : "rgba(122,246,255,.85)"); gl.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(cx, cy, 40, 0, 7); ctx.fill();
      if (o.k === "card") {
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.sin(o.bob * .7) * .15);
        ctx.fillStyle = "#fff"; rr(-15, -21, 30, 42, 4); ctx.fill();
        const cg = ctx.createLinearGradient(-12, -18, 12, 18); cg.addColorStop(0, "#ff2e7e"); cg.addColorStop(1, "#ffc929");
        ctx.fillStyle = cg; rr(-12, -18, 24, 36, 3); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.font = "bold 16px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("?", 0, 1);
        ctx.restore();
      } else { ctx.font = "26px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("🛡️", cx, cy); }
    }
  }
  function drawPlayer(p, t) {
    const me = (G.save.me || {}), col = me.color || "#ff2e7e";
    const duck = p.duck > 0 && !p.air, h = duck ? 28 : 46, w = duck ? 40 : 34, x = p.x, y = p.y - h;
    if (p.hurt > 0 && Math.floor(p.hurt * 12) % 2) return;   // blink after a shield hit
    const legA = p.air ? .6 : Math.sin(p.run) * .8, legB = p.air ? -.4 : -Math.sin(p.run) * .8;
    // legs
    ctx.strokeStyle = "#1b1214"; ctx.lineWidth = 5; ctx.lineCap = "round";
    if (!duck) { const hx = x + w / 2, hy = p.y - 8; [legA, legB].forEach((a) => { ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + Math.sin(a) * 11, p.y); ctx.stroke(); }); }
    // shield bubble
    if (st.shield) { ctx.strokeStyle = "rgba(122,246,255,.8)"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, 34 + Math.sin(t * 6) * 2, 0, 7); ctx.stroke(); }
    // body: a card
    ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.rotate(p.air ? Math.min(.35, p.vy / 2400) + (p.jumps === 2 ? (t * 14) % 6.28 : 0) : duck ? 0 : Math.sin(p.run * 2) * .04);
    ctx.fillStyle = "#fff"; rr(-w / 2, -h / 2, w, h, 6); ctx.fill();
    const bg = ctx.createLinearGradient(0, -h / 2, 0, h / 2); bg.addColorStop(0, col); bg.addColorStop(1, "#ffc929");
    ctx.fillStyle = bg; rr(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6, 4); ctx.fill();
    // face
    ctx.fillStyle = "#1b1214"; const ey = duck ? -2 : -h / 2 + 15;
    ctx.beginPath(); ctx.arc(5, ey, 3, 0, 7); ctx.arc(12, ey, 3, 0, 7); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.fillRect(5, ey - 2, 1.5, 1.5); ctx.fillRect(12, ey - 2, 1.5, 1.5);
    ctx.strokeStyle = "#1b1214"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(9, ey + 6, 4, .2, Math.PI - .2); ctx.stroke();
    if (me.icon) { ctx.font = (duck ? 11 : 14) + "px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(me.icon, -6, duck ? 4 : 8); }
    ctx.restore();
  }
  function drawFx(f) {
    const a = 1 - f.t / f.life;
    if (f.k === "dot") { ctx.globalAlpha = a; ctx.fillStyle = f.color; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 7); ctx.fill(); }
    else if (f.k === "ring") { ctx.globalAlpha = a; ctx.strokeStyle = "#fff"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(f.x, f.y, 10 + f.t * 120, 0, 7); ctx.stroke(); }
    else if (f.k === "text") { ctx.globalAlpha = a; ctx.fillStyle = f.color; ctx.font = "bold 15px sans-serif"; ctx.textAlign = "left"; ctx.strokeStyle = "rgba(0,0,0,.6)"; ctx.lineWidth = 3; ctx.strokeText(f.txt, f.x, f.y); ctx.fillText(f.txt, f.x, f.y); }
    ctx.globalAlpha = 1;
  }

  function start() { if (mode === "run") return; paint(); }
  window.CardRunner = { start, RUN, get run() { return st; } };
}
