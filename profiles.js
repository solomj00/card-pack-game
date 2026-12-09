// =====================================================================
//  profiles.js — Several players on one computer.
//  Everyone shares the cards and packs; each player has their own coins,
//  collection and rewards. "Who's playing?" lets you pick or add a player.
// =====================================================================
{
  const G = window.CardGame;
  const $ = (id) => document.getElementById(id);
  const esc = G.esc, fmt = G.fmt;
  const COLORS = ["#ff2e7e", "#3a7bff", "#22b07d", "#ff8a3d", "#8b5cf6", "#ffcf33", "#1ec8ff", "#e0446a"];
  const ICONS = ["★", "◆", "●", "▲", "♥", "✦", "☾", "⚡", "✿", "♣", "♠", "☀"];

  const P = () => G.profiles;
  const saveOf = (id) => { if (id === P().current) return G.save; try { return JSON.parse(localStorage.getItem(G.saveKeyFor(id))) || {}; } catch (e) { return {}; } };
  const info = (id, i) => {
    const s = saveOf(id), me = s.me || {};
    return { id, name: me.name || (i === 0 ? "Player 1" : "Player " + (i + 1)), color: me.color || COLORS[i % COLORS.length], icon: me.icon || ICONS[i % ICONS.length],
      coins: s.coins || 0, found: Object.keys(s.owned || {}).filter((k) => s.owned[k] > 0).length, card: me.card && G.byId(me.card) && (s.owned || {})[me.card] ? G.byId(me.card) : null };
  };
  const avatar = (p, size) => `<span class="av" style="--s:${size}px;--avc:${p.color}">${p.card && p.card.image ? `<img src="${esc(p.card.image)}" alt="">` : esc(p.icon)}</span>`;
  const writeProfiles = () => { try { localStorage.setItem(G.PROFILES_KEY, JSON.stringify(P())); } catch (e) {} };

  function switchTo(id) {
    if (id === P().current) { close(); return; }
    G.store();
    P().current = id; writeProfiles();
    sessionStorage.setItem(SET.saveKey + "-picked", "1");
    location.reload();
  }
  function addPlayer(name) {
    const id = "p" + Date.now().toString(36), n = P().list.length;
    const me = { name: name.slice(0, 20), color: COLORS[n % COLORS.length], icon: ICONS[n % ICONS.length], card: "", theme: "midnight" };
    try { localStorage.setItem(G.saveKeyFor(id), JSON.stringify({ packs: 0, owned: {}, best: -1, me })); } catch (e) { G.toast("Couldn't add a player: storage is full."); return; }
    P().list.push({ id }); writeProfiles();
    switchTo(id);
  }
  function removePlayer(id) {
    if (P().list.length <= 1 || id === P().current) return;
    P().list = P().list.filter((p) => p.id !== id); writeProfiles();
    try { localStorage.removeItem(G.saveKeyFor(id)); } catch (e) {}
    paintDialog();
  }

  // ---------- "Who's playing?" ----------
  let editing = false, confirmId = null;
  const dlg = document.createElement("dialog");
  dlg.className = "dlg who-dlg"; dlg.setAttribute("aria-labelledby", "whoTitle");
  document.body.appendChild(dlg);
  function paintDialog() {
    const list = P().list.map((p, i) => info(p.id, i));
    dlg.innerHTML = `<div class="dlg-head"><h2 id="whoTitle">Who's playing?</h2><button type="button" class="x" data-close aria-label="Close">×</button></div>
      <p class="muted who-sub">Everyone opens the same packs. Each player has their own coins and collection.</p>
      <div class="who-grid">${list.map((p) => `<div class="who${p.id === P().current ? " me" : ""}">
          <button type="button" class="who-pick" data-pick="${p.id}" aria-label="Play as ${esc(p.name)}">${avatar(p, 72)}<b>${esc(p.name)}</b>
            <small>${fmt(p.coins)} coins · ${fmt(p.found)} card${p.found === 1 ? "" : "s"}</small>${p.id === P().current ? '<em>Playing now</em>' : ""}</button>
          ${editing && p.id !== P().current ? (confirmId === p.id ? `<button type="button" class="btn small danger" data-del="${p.id}">Delete ${esc(p.name)}'s save?</button>`
            : `<button type="button" class="btn small alt" data-ask="${p.id}">Delete</button>`) : ""}</div>`).join("")}
        ${P().list.length < 8 ? `<form class="who add" id="whoAdd"><span class="av add-av" style="--s:72px">+</span>
          <input id="whoName" maxlength="20" placeholder="New player's name" aria-label="New player's name" autocomplete="off">
          <button type="submit" class="btn small">Add player</button></form>` : ""}</div>
      <div class="actions who-acts">${P().list.length > 1 ? `<button type="button" class="btn alt small" id="whoEdit">${editing ? "Done" : "Delete a player"}</button>` : ""}
        <span class="muted small">Change your name, color and picture on the Rewards page.</span></div>`;
    dlg.querySelectorAll("[data-pick]").forEach((b) => (b.onclick = () => switchTo(b.dataset.pick)));
    dlg.querySelectorAll("[data-ask]").forEach((b) => (b.onclick = () => { confirmId = b.dataset.ask; paintDialog(); }));
    dlg.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => { confirmId = null; removePlayer(b.dataset.del); }));
    if ($("whoEdit")) $("whoEdit").onclick = () => { editing = !editing; confirmId = null; paintDialog(); };
    if ($("whoAdd")) $("whoAdd").onsubmit = (e) => { e.preventDefault(); const n = $("whoName").value.trim(); if (!n) { $("whoName").focus(); return; } addPlayer(n); };
    dlg.querySelector("[data-close]").onclick = close;
  }
  function open() { editing = false; confirmId = null; paintDialog(); if (!dlg.open) dlg.showModal(); }
  function close() { if (dlg.open) dlg.close(); sessionStorage.setItem(SET.saveKey + "-picked", "1"); }
  dlg.addEventListener("cancel", () => sessionStorage.setItem(SET.saveKey + "-picked", "1"));

  // ---------- The switch button ----------
  const btn = document.createElement("button");
  btn.type = "button"; btn.id = "whoBtn"; btn.className = "who-btn";
  btn.onclick = open;
  const paintBtn = () => {
    const i = P().list.findIndex((p) => p.id === P().current), me = info(P().current, Math.max(0, i));
    btn.innerHTML = `${avatar(me, 30)}<span class="who-btn-txt"><b>${esc(me.name)}</b><small>Switch player</small></span>`;
    btn.setAttribute("aria-label", `Playing as ${me.name}. Switch player`);
  };
  const foot = document.querySelector(".side-foot"); if (foot) foot.prepend(btn);
  paintBtn();
  ["pack", "box", "sell", "buy", "trade", "spin", "game", "pictures", "advent"].forEach((ev) => G.on(ev, paintBtn));
  document.addEventListener("input", (e) => { if (e.target.id === "meName") setTimeout(paintBtn, 50); });
  document.addEventListener("click", (e) => { if (e.target.closest("#profile")) setTimeout(paintBtn, 50); });

  // With more than one player, ask who's playing when the game opens
  if (P().list.length > 1 && !sessionStorage.getItem(SET.saveKey + "-picked")) setTimeout(open, 400);

  window.CardProfiles = { open, switchTo, addPlayer };
}
