// =====================================================================
//  advent.js — The advent calendar.
//  24 doors, one unlocks each day from December 1 to 24. Missed a day?
//  You can still open it later in December. Door 24 is a God Pack!
//  To change a prize, edit PRIZES below. Kinds:
//    coins · card (a rarity) · shiny (a rarity) · packs (free packs)
//    box (free boxes of 10) · spin (a free prize wheel spin) · god
// =====================================================================
{
  const G = window.CardGame;
  const $ = (id) => document.getElementById(id);
  const esc = G.esc, fmt = G.fmt;
  const S = () => G.save;

  const PRIZES = {
    1: { kind: "coins", n: 500 },          2: { kind: "card", r: "rare" },
    3: { kind: "packs", n: 1 },            4: { kind: "coins", n: 1000 },
    5: { kind: "card", r: "epic" },        6: { kind: "spin" },
    7: { kind: "shiny", r: "rare" },       8: { kind: "coins", n: 2000 },
    9: { kind: "packs", n: 2 },            10: { kind: "card", r: "epic" },
    11: { kind: "box", n: 1 },             12: { kind: "coins", n: 5000 },
    13: { kind: "card", r: "legendary" },  14: { kind: "shiny", r: "epic" },
    15: { kind: "packs", n: 3 },           16: { kind: "coins", n: 7500 },
    17: { kind: "card", r: "legendary" },  18: { kind: "spin" },
    19: { kind: "coins", n: 10000 },       20: { kind: "card", r: "exotic" },
    21: { kind: "box", n: 1 },             22: { kind: "coins", n: 20000 },
    23: { kind: "shiny", r: "legendary" }, 24: { kind: "god", n: 25000 },
  };
  const ICON = { coins: "🪙", card: "🃏", shiny: "✨", packs: "🎁", box: "📦", spin: "🎡", god: "🌟" };

  // ---------- Dates ----------
  const now = () => (window.__adventDate ? new Date(window.__adventDate) : new Date());
  const isDec = () => now().getMonth() === 11;
  const todayNo = () => (isDec() ? Math.min(31, now().getDate()) : 0);   // 0 = not December
  const A = () => {
    const s = S(); s.advent = s.advent || {};
    const y = now().getFullYear();
    if (isDec() && s.advent.year !== y) { s.advent.year = y; s.advent.opened = {}; }
    s.advent.opened = s.advent.opened || {};
    return s.advent;
  };
  const daysToXmas = () => { const n = now(), x = new Date(n.getFullYear(), 11, 25); if (n > x) x.setFullYear(x.getFullYear() + 1); return Math.ceil((x - n) / 864e5); };
  // Doors are mixed up like a real calendar (the same order all year)
  const ORDER = (() => { const r = G.seeded(2026 * 31 + 7), a = Array.from({ length: 24 }, (_, i) => i + 1); for (let i = 23; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; })();

  // ---------- Prizes ----------
  function pickCard(rarity) {
    const cards = G.packCards; if (!cards.length) return null;
    const has = new Set(cards.map((c) => G.rank(c.rarity)));
    const r = G.resolveRank(G.rank(rarity), "common", has);
    const pool = cards.filter((c) => G.rank(c.rarity) === r);
    return pool[Math.floor(Math.random() * pool.length)] || null;
  }
  const label = (p) => ({
    coins: () => `${fmt(p.n)} coins`, card: () => `A ${G.RARITIES[p.r].label} card`, shiny: () => `A shiny ${G.RARITIES[p.r].label} card`,
    packs: () => `${p.n} free pack${p.n > 1 ? "s" : ""}`, box: () => "A free box of 10 packs", spin: () => "A free prize wheel spin",
    god: () => `A Christmas God Pack + ${fmt(p.n)} coins`,
  })[p.kind]();
  function givePrize(day) {
    const p = PRIZES[day], s = S(), a = A();
    let card = null;
    if (p.kind === "coins") G.earn(p.n);
    else if (p.kind === "card" || p.kind === "shiny") {
      card = pickCard(p.r);
      if (card) {
        s.owned[card.id] = (s.owned[card.id] || 0) + 1;
        s.best = Math.max(s.best, G.rank(card.rarity));
        if (p.kind === "shiny") { s.shiny = s.shiny || {}; s.shiny[card.id] = (s.shiny[card.id] || 0) + 1; card = { ...card, shiny: true }; }
      } else G.earn(500);
    }
    else if (p.kind === "packs") a.packs = (a.packs || 0) + p.n;
    else if (p.kind === "box") a.boxes = (a.boxes || 0) + p.n;
    else if (p.kind === "spin") s.lastFree = 0;
    else if (p.kind === "god") { a.god = (a.god || 0) + 1; G.earn(p.n); }
    a.opened[day] = card ? { t: Date.now(), id: card.id, shiny: !!card.shiny } : { t: Date.now() };
    G.store(); G.renderBinder(); G.emit("advent", { day });
    return card;
  }

  // ---------- Painting ----------
  function paint() {
    if ($("adventView").hidden) return;
    const a = A(), today = todayNo(), opened = Object.keys(a.opened).length;
    const toOpen = today ? Array.from({ length: Math.min(24, today) }, (_, i) => i + 1).filter((d) => !a.opened[d]).length : 0;
    $("advTop").innerHTML = `<div><h2>Advent calendar 🎄</h2>
        <p>${isDec() ? (today <= 24 ? `A new door every day until Christmas Eve. <b>${daysToXmas()} day${daysToXmas() === 1 ? "" : "s"} until Christmas!</b>` : "Merry Christmas! Open any doors you missed before the year ends.")
          : `The calendar opens on <b>December 1</b>. ${daysToXmas()} days until Christmas.`} Missed a day? You can still open it later.</p></div>
      <div class="adv-stats"><span>Opened <b>${opened}/24</b></span>${toOpen ? `<span class="adv-ready">${toOpen} door${toOpen === 1 ? "" : "s"} ready!</span>` : ""}
        ${a.packs ? `<span>🎁 ${a.packs} free pack${a.packs === 1 ? "" : "s"}</span>` : ""}${a.boxes ? `<span>📦 ${a.boxes} free box${a.boxes === 1 ? "" : "es"}</span>` : ""}${a.god ? `<span class="adv-god">🌟 God Pack ready!</span>` : ""}</div>`;
    $("advGrid").innerHTML = ORDER.map((d) => {
      const o = a.opened[d], locked = !today || d > today, p = PRIZES[d], c = o && o.id != null ? G.byId(o.id) : null;
      const inside = c ? `<span class="ph-card${o.shiny ? " is-sh" : ""}" style="--glow:${esc(G.rarityOf(c).glow || "#fff")}">${c.image ? `<img src="${esc(c.image)}" alt="">` : `<b>${esc(c.name.slice(0, 2))}</b>`}<i>${esc(G.rarityOf(c).symbol)}</i></span><small>${o.shiny ? "✦ " : ""}${esc(c.name)}</small>`
        : `<span class="adv-ic">${ICON[p.kind]}</span><small>${esc(label(p))}</small>`;
      return `<button type="button" class="door${d === 24 ? " big" : ""}${o ? " open" : ""}${locked ? " locked" : ""}${!o && !locked && d === today ? " today" : ""}${!o && !locked && d !== today ? " ready" : ""}" data-day="${d}"
          aria-label="Day ${d}${o ? ", opened: " + esc(label(p)) : locked ? ", opens December " + d : ", ready to open"}" ${locked && !o ? "aria-disabled=\"true\"" : ""}>
        <span class="door-in">${o ? inside : ""}</span>
        <span class="door-leaf"><span class="door-no">${d}</span>${locked ? '<span class="door-lock">🔒</span>' : d === 24 ? '<span class="door-tag">God Pack!</span>' : ""}<span class="door-knob"></span></span>
      </button>`;
    }).join("");
  }

  async function openDoor(day) {
    const a = A(), today = todayNo(), el = $("advGrid").querySelector(`[data-day="${day}"]`);
    if (a.opened[day]) { const o = a.opened[day]; if (o.id != null && G.byId(o.id)) G.inspect(o.id); return; }
    if (!today || day > today) { G.toast(isDec() ? `Door ${day} opens on December ${day}. No peeking! 🎄` : "The advent calendar opens on December 1! 🎄"); el.classList.remove("nope"); void el.offsetWidth; el.classList.add("nope"); return; }
    const card = givePrize(day), p = PRIZES[day];
    el.classList.add("opening");
    [0, 4, 7, 12].forEach((n, i) => G.tone(660 * Math.pow(2, n / 12), i * .08, .25, "triangle", .05));
    await new Promise((r) => setTimeout(r, G.calm ? 0 : 750));
    if (card && card.shiny) await G.shinyFx(card);
    showPrize(day, p, card);
    paint();
  }

  function showPrize(day, p, card) {
    const box = document.createElement("div");
    box.className = "adv-prize"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Your advent prize");
    const big = card ? `<div class="adv-card mini${card.shiny || G.rarityOf(card).shine ? " shine" : ""}">${G.cardHTML(card)}</div>`
      : `<div class="adv-big-ic">${ICON[p.kind]}</div>`;
    box.innerHTML = `<div class="adv-pop${p.kind === "god" ? " god" : ""}"><small>Day ${day}</small>${big}<b>${card ? `${card.shiny ? "✦ Shiny " : ""}${esc(card.name)}` : esc(label(p))}</b>
      <span>${card ? esc(G.rarityOf(card).label) : p.kind === "packs" || p.kind === "box" ? "Use it on the Open packs page" : p.kind === "spin" ? "Your prize wheel is ready to spin" : p.kind === "god" ? "Every card in it is epic or better!" : ""}</span>
      <div class="actions">${p.kind === "god" ? '<button type="button" class="btn god-btn" data-go="god">🌟 Open it now!</button>' : p.kind === "packs" ? '<button type="button" class="btn" data-go="pack">Open a free pack</button>'
        : p.kind === "box" ? '<button type="button" class="btn" data-go="box">Open the box</button>' : p.kind === "spin" ? '<button type="button" class="btn" data-go="spin">Spin now</button>' : ""}<button type="button" class="btn alt" data-go="close">${p.kind === "coins" || card ? "Yay!" : "Later"}</button></div></div>`;
    document.body.appendChild(box);
    G.celebrate({ hype: p.kind === "god" ? 4 : day >= 20 ? 3 : 2, glow: p.kind === "god" ? "#ffd84a" : "#5fe0a5" });
    const close = () => { box.classList.add("bye"); setTimeout(() => box.remove(), 250); };
    box.onclick = (e) => {
      const b = e.target.closest("[data-go]"); if (!b && e.target !== box) return;
      close();
      const go = b && b.dataset.go, i = Math.max(0, G.allPacks.indexOf(G.lastPack));
      if (!go || go === "close") return;
      if (go === "spin") { const w = $("freeCoins") || document.querySelector("[data-spin-open]"); if (w) w.click(); return; }
      if (!G.allPacks.length) { G.toast("Build a pack first, then use your prize on the Open packs page."); return; }
      G.go("play");
      G.showPackPage(i, true, go === "god" ? "god" : go === "box" ? "box" : true);
    };
    setTimeout(() => box.querySelector(".btn").focus(), 50);
  }

  $("advGrid").addEventListener("click", (e) => { const d = e.target.closest("[data-day]"); if (d) openDoor(+d.dataset.day); });
  new MutationObserver(() => { if (!$("adventView").hidden) paint(); }).observe($("adventView"), { attributes: true, attributeFilter: ["hidden"] });
  G.on("pictures", paint);

  // A badge on the tab when a door is waiting
  function badge() {
    const a = A(), today = todayNo(), n = today ? Array.from({ length: Math.min(24, today) }, (_, i) => i + 1).filter((d) => !a.opened[d]).length : 0;
    const b = $("adventBadge"); if (!b) return;
    b.hidden = !n; b.textContent = n;
  }
  badge(); setInterval(badge, 60e3);
  G.on("advent", badge);

  window.CardAdvent = { paint, openDoor, PRIZES };
}
