// =====================================================================
//  mart.js — the Trading mart.
//  1. Trader stalls: computer traders with deals that change every few hours.
//  2. Trade-up machine: 5 spare cards of one rarity → 1 random card of the next.
//  3. Trade with a friend: offers and replies are passed around as codes.
//     (The site has no server, so codes are how two browsers trade.)
// =====================================================================
{
  const G = window.CardGame;
  const $ = (id) => document.getElementById(id);
  const { esc, RARITIES, RARITY_KEYS } = G;
  const coinsOn = G.coinsOn;
  const HOURS = 4;                       // trader deals change every 4 hours
  const REFRESH_COST = 50;               // coins to restock the traders early
  const TRADE_UP = 5;                    // spare cards needed for one trade-up

  const M = () => {
    const s = G.save;
    s.mart = s.mart || {};
    s.mart.pending = s.mart.pending || {};      // my friend offers waiting for a reply: id → { give, want, t }
    s.mart.done = s.mart.done || {};            // offer ids I have already accepted or completed
    return s.mart;
  };
  const owned = (id) => G.save.owned[id] || 0;
  const spare = (c) => Math.max(0, owned(c.id) - 1);
  const tradeable = () => G.cards;
  const take = (id, n = 1) => { G.save.owned[id] = owned(id) - n; if (G.save.owned[id] <= 0) delete G.save.owned[id]; };
  // A card made in someone else's browser arrives with its details; save it here first
  function ensureCard(card) {
    if (!card || G.byId(card.id)) return;
    G.saveMyCards(G.myCards.concat({ ...card, custom: true }));
  }
  const give = (id, n = 1) => {
    const c = G.byId(id);
    G.save.owned[id] = owned(id) + n;
    if (c) G.save.best = Math.max(G.save.best, G.rank(c.rarity));
  };
  const done = (msg) => { G.store(); G.renderBinder(); G.emit("trade", {}); G.toast(msg, 4000); paint(); };
  const miniCard = (c, extra = "") => `<div class="mini${G.rarityOf(c).shine ? " shine" : ""}" data-id="${esc(c.id)}">${extra}${G.cardHTML(c)}</div>`;

  // ---------- Random numbers that stay the same for a whole trading window ----------
  const rng = (seed) => () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
  const windowNow = () => Math.floor(Date.now() / (HOURS * 3600e3));

  // =================== 1. Trader stalls ===================
  const TRADERS = [
    { name: "Old Bram",      line: "Fair deals, mostly.",                   color: "#ff8a3d" },
    { name: "Captain Ysa",   line: "Fresh off the boat.",                   color: "#2f8fd1" },
    { name: "Moss & Moth",   line: "We collect the commons nobody wants.",  color: "#14a06b" },
    { name: "The Collector", line: "Only the shiny ones interest me.",      color: "#b35cff" },
    { name: "Pip",           line: "I'll buy that off you! Please?",        color: "#ffcf33", buyer: true },
    { name: "Lady Vex",      line: "I pay well for rare things.",           color: "#ff4f8b", buyer: true },
  ];
  // What a card is worth, in coins (its sell value; a fixed scale when coins are off)
  const val = (c) => (coinsOn ? Math.max(1, G.sellValue(c)) : [1, 3, 12, 50, 200, 5000][G.rank(c.rarity)] || 1);
  const listVal = (list) => list.reduce((t, x) => t + val(x.c) * x.n, 0);
  // Fairness meter: how what you get compares with what you give
  function meter(give, get) {
    if (!give && !get) return "";
    const ratio = give ? get / give : 9, pct = Math.max(4, Math.min(96, (get / Math.max(1, give + get)) * 100));
    const [cls, word] = ratio >= 1.25 ? ["great", "Great deal"] : ratio >= 0.85 ? ["fair", "Fair trade"] : ["bad", "Bad deal for you"];
    return `<div class="meter ${cls}" title="What you give compared with what you get, in coin value">
      <div class="meter-bar"><i style="width:${pct}%"></i></div>
      <div class="meter-txt"><span>You give ~${G.fmt(give)}</span><b>${word}</b><span>You get ~${G.fmt(get)}</span></div></div>`;
  }
  function log(text) { const m2 = M(); m2.log = [{ t: Date.now(), text }, ...(m2.log || [])].slice(0, 25); }

  function makeOffers(seedExtra = 0) {
    const r = rng(windowNow() * 7919 + seedExtra * 104729 + 17), cards = G.cards;
    if (!cards.length) return [];
    const missing = cards.filter((c) => !owned(c.id));
    return TRADERS.map((t, i) => {
      if (t.buyer) {
        if (!coinsOn) return null;
        // buyers want a card you own (spares first) and pay 2-3x its sell value
        const mine = cards.filter((c) => owned(c.id) && (i === 5 ? G.rank(c.rarity) >= 1 : G.rank(c.rarity) <= 1));
        const pool = mine.filter((c) => spare(c) > 0).length ? mine.filter((c) => spare(c) > 0) : mine.length ? mine : cards;
        const want = pool[Math.floor(r() * pool.length)];
        return { trader: i, buy: want.id, pay: Math.max(5, Math.round((val(want) * (2 + r())) / 5) * 5), taken: false };
      }
      // sellers: often something you're missing; The Collector deals in rarer cards
      const pool = i === 3 ? cards.filter((c) => G.rank(c.rarity) >= 2) : (missing.length && r() < 0.7 ? missing : cards);
      const list = (pool.length ? pool : cards).filter((c) => G.rank(c.rarity) <= 4 || r() < 0.05);
      const gift = list[Math.floor(r() * list.length)] || cards[0];
      const worth = Math.max(2, val(gift) * (0.7 + r() * 0.45));     // fair: about 0.7-1.15x what the card is worth
      const spares = cards.filter((c) => spare(c) > 0 && c.id !== gift.id).sort(() => r() - 0.5);
      const want = [];
      let total = 0;
      for (const c of spares) {
        if (total >= worth || want.length >= 4) break;
        if (val(c) > Math.max(2, (worth - total) * 1.5)) continue;   // don't ask for something worth far more than what's left
        const n = Math.min(spare(c), Math.ceil((worth - total) / val(c)), 3);
        if (n > 0) { want.push({ id: c.id, n }); total += n * val(c); }
      }
      const useCoins = !want.length || total < worth * 0.8 || (i === 1 && r() < 0.5);
      return useCoins && coinsOn
        ? { trader: i, gift: gift.id, coins: Math.max(5, Math.round((G.buyPrice(gift) * (0.4 + r() * 0.2)) / 5) * 5), taken: false }
        : { trader: i, gift: gift.id, want: want.length ? want : [{ id: (spares[0] || cards[0]).id, n: 1 }], taken: false };
    }).filter(Boolean);
  }
  function offers() {
    const m = M();
    if (m.window !== windowNow() || !Array.isArray(m.offers) || m.v !== 2) { m.window = windowNow(); m.extra = 0; m.v = 2; m.offers = makeOffers(); G.store(); }
    return m.offers;
  }
  const canAfford = (o) => (o.buy != null ? owned(o.buy) > 0 : o.coins != null ? (G.save.coins || 0) >= o.coins : o.want.every((w) => owned(w.id) >= w.n));
  function acceptOffer(i) {
    const o = offers()[i]; if (!o || o.taken) return;
    const t = TRADERS[o.trader];
    if (o.buy != null) {                                     // selling to a buyer
      const c = G.byId(o.buy);
      if (!c || !owned(c.id)) { G.toast("You don't have that card any more."); return; }
      take(c.id); G.earn(o.pay); o.taken = true;
      log(`Sold ${c.name} to ${t.name} for ${G.fmt(o.pay)} coins`);
      done(`Sold <b>${esc(c.name)}</b> to ${esc(t.name)} for ${G.fmt(o.pay)} coins`);
      return;
    }
    const gift = G.byId(o.gift); if (!gift) return;
    if (o.coins != null) { if (!G.spend(o.coins)) return; }
    else {
      if (!o.want.every((w) => owned(w.id) >= w.n)) { G.toast("You don't have the cards this trader wants."); return; }
      o.want.forEach((w) => take(w.id, w.n));
    }
    const isNew = !owned(gift.id);
    give(gift.id); o.taken = true;
    log(`Got ${gift.name} from ${t.name}` + (o.coins != null ? ` for ${G.fmt(o.coins)} coins` : ` for ${o.want.map((w) => `${w.n}× ${G.byId(w.id)?.name || "?"}`).join(", ")}`));
    done(`Traded with ${esc(t.name)}: you got <b>${esc(gift.name)}</b>${isNew ? " · New!" : ""}`);
  }
  // Haggle once per deal: they might give a better price, or refuse to budge
  function haggle(i) {
    const o = offers()[i]; if (!o || o.taken || o.haggled) return;
    const t = TRADERS[o.trader];
    o.haggled = true;
    const canCut = o.buy != null || o.coins != null || o.want.length > 1 || o.want[0].n > 1;
    if (canCut && Math.random() < 0.55) {
      const cut = 0.75 + Math.random() * 0.15;
      if (o.buy != null) o.pay = Math.round((o.pay * (2 - cut)) / 5) * 5;
      else if (o.coins != null) o.coins = Math.max(5, Math.round((o.coins * cut) / 5) * 5);
      else if (o.want.length > 1) o.want.pop();
      else o.want[0].n--;
      G.toast(`<b>${esc(t.name)}:</b> "${["Fine, fine. You drive a hard bargain.", "Alright, just for you.", "Hmph. Deal."][Math.floor(Math.random() * 3)]}"`);
      tone(660, 0, .08); tone(990, .08, .12);
    } else {
      G.toast(`<b>${esc(t.name)}:</b> "${["That's my final offer.", "Take it or leave it.", "Nice try, friend."][Math.floor(Math.random() * 3)]}"`);
    }
    G.store(); paintStalls();
  }
  const tone = (f, s, d) => { try { const a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain();
    o.frequency.value = f; g.gain.setValueAtTime(.08, a.currentTime + s); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + s + d);
    o.connect(g).connect(a.destination); o.start(a.currentTime + s); o.stop(a.currentTime + s + d + .02); } catch (e) {} };
  function restock() {
    if (!G.spend(REFRESH_COST)) return;
    const m = M(); m.extra = (m.extra || 0) + 1; m.offers = makeOffers(m.extra); G.store(); paint();
  }

  // =================== 2. Trade-up machine ===================
  let upRarity = RARITY_KEYS[0];
  // times = how many trade-ups to do; "all" uses every spare card of this rarity
  function tradeUp(times = 1) {
    const ri = G.rank(upRarity), next = RARITY_KEYS[ri + 1];
    const targets = G.cards.filter((c) => c.rarity === next);
    if (!next || !targets.length) { G.toast("There's nothing to trade up into from here."); return; }
    const spares = G.cards.filter((c) => c.rarity === upRarity && spare(c) > 0);
    const have = spares.reduce((t, c) => t + spare(c), 0);
    const n = times === "all" ? Math.floor(have / TRADE_UP) : Math.min(times, Math.floor(have / TRADE_UP));
    if (n < 1) { G.toast(`You need ${TRADE_UP} spare ${esc(RARITIES[upRarity].label)} cards.`); return; }
    const got = [], fresh = new Set();
    for (let k = 0; k < n; k++) {
      for (let left = TRADE_UP; left > 0; left--) {
        spares.sort((a, b) => spare(b) - spare(a));
        take(spares[0].id);
      }
      const c = targets[Math.floor(Math.random() * targets.length)];
      if (!owned(c.id)) fresh.add(c.id);
      give(c.id); got.push(c);
    }
    log(n === 1 ? `Traded up ${TRADE_UP} ${RARITIES[upRarity].label} cards for ${got[0].name}`
      : `Traded up ${n * TRADE_UP} ${RARITIES[upRarity].label} cards for ${n} ${RARITIES[next].label} cards`);
    G.celebrate(G.rarityOf(got[0]));
    if (n === 1) {
      done(`Trade-up complete: <b>${esc(got[0].name)}</b> (${esc(G.rarityOf(got[0]).label)})${fresh.size ? " · New!" : ""}`);
      G.inspect(got[0].id);
      return;
    }
    done(`Traded up ${n} times · ${n} ${esc(RARITIES[next].label)} cards`);
    // Show every card you got
    const tally = {};
    got.forEach((c) => { tally[c.id] = (tally[c.id] || 0) + 1; });
    $("boxTitle").textContent = "Trade-up results";
    $("boxBody").innerHTML = `
      <p class="box-sum"><b>${n} trade-ups</b> · used ${n * TRADE_UP} spare ${esc(RARITIES[upRarity].label)} cards · got ${n} ${esc(RARITIES[next].label)} cards · ${fresh.size} new to your collection</p>
      <div class="grid up-results">${Object.keys(tally).map((id) => {
        const c = G.byId(id);
        return miniCard(c, `${tally[id] > 1 ? `<span class="count">×${tally[id]}</span>` : ""}${fresh.has(id) ? '<span class="new-tag">New!</span>' : ""}`);
      }).join("")}</div>
      <div class="actions"><button class="btn alt" data-close>Done</button></div>`;
    const d = $("boxDlg");
    if (!d.open) d.showModal();
    d.addEventListener("close", () => { $("boxTitle").textContent = "Booster box"; }, { once: true });
  }

  // =================== 3. Trade with a friend (codes) ===================
  const PREFIX = "TRADE-";
  const enc = (o) => PREFIX + btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  function dec(code) {
    try {
      const s = code.trim().replace(/\s+/g, "");
      if (!s.startsWith(PREFIX)) return null;
      let b = s.slice(PREFIX.length).replace(/-/g, "+").replace(/_/g, "/"); while (b.length % 4) b += "=";
      return JSON.parse(decodeURIComponent(escape(atob(b))));
    } catch (e) { return null; }
  }
  // Cards are sent by their number in the set plus their name, so both sides agree
  // Built-in cards travel as their number; cards people made travel with their details and a small picture
  const ref = (c, n, card) => (card ? { i: c.id, name: c.name, n, card } : { i: c.id, name: c.name, n });
  const resolve = (list) => (list || []).map((x) => {
    const c = G.byId(x.i) || (x.card ? { ...x.card, id: x.i, custom: true } : null);
    return { c, n: x.n, name: x.name, card: x.card };
  }).filter((x) => x.c && x.c.name === x.name);
  // Shrink a made card's picture so the trade code stays a sensible size
  const packCard = (c) => new Promise((done) => {
    const base = { id: c.id, name: c.name, type: c.type, rarity: c.rarity, hp: c.hp, move: c.move, damage: c.damage, art: c.art || "" };
    if (!c.image) return done(base);
    const im = new Image();
    im.onload = () => {
      const k = Math.min(1, 300 / Math.max(im.width, im.height)), cv = document.createElement("canvas");
      cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k);
      cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height);
      done({ ...base, image: cv.toDataURL("image/jpeg", 0.6) });
    };
    im.onerror = () => done(base);
    im.src = c.image;
  });
  const sameSet = (o) => o && o.set === SET.name;

  let draft = { give: {}, want: {}, gc: 0, wc: 0 }, side = "give", q = "";
  const linkFor = (code) => location.href.split("#")[0].split("?")[0] + "#trade=" + code;
  async function makeCode() {
    const giveL = Object.entries(draft.give).filter(([, n]) => n > 0), wantL = Object.entries(draft.want).filter(([, n]) => n > 0);
    const gc = coinsOn ? Math.max(0, Math.round(+draft.gc || 0)) : 0, wc = coinsOn ? Math.max(0, Math.round(+draft.wc || 0)) : 0;
    if (!giveL.length && !wantL.length && !gc && !wc) { G.toast("Pick at least one card or some coins to trade."); return; }
    if (gc && (G.save.coins || 0) < gc) { G.toast("You don't have that many coins to offer."); return; }
    for (const [id, n] of giveL) if (owned(id) < n) { G.toast("You don't have enough of a card you're giving."); return; }
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const refs = async (list, withData) => Promise.all(list.map(async ([i, n]) => {
      const c = G.byId(i);
      return ref(c, n, withData && c.custom ? await packCard(c) : null);
    }));
    // cards you give carry their details (your friend may not have them); cards you want are ones your friend has
    const offer = { t: "offer", v: 1, set: SET.name, id, give: await refs(giveL, true), want: await refs(wantL, true), gc, wc };
    giveL.forEach(([i, n]) => take(i, n));           // held until the trade finishes or you cancel
    if (gc) G.spend(gc);
    M().pending[id] = { give: offer.give, want: offer.want, gc, wc, t: Date.now() };
    G.store(); G.renderBinder();
    draft = { give: {}, want: {}, gc: 0, wc: 0 };
    const code = enc(offer);
    showCode(code, `Send this to your friend. Your cards${gc ? " and coins" : ""} are held until they reply or you cancel.`);
    paint();
  }
  function showCode(code, note) {
    const link = linkFor(code), long = link.length > 8000;
    $("tradeOut").hidden = false;
    $("tradeOut").innerHTML = `<p>${note}</p>
      <div class="actions share-acts">
        <button type="button" class="btn small" id="shareLink">${navigator.share ? "Share link" : "Copy link"}</button>
        <button type="button" class="btn small alt" id="copyCode">Copy code</button></div>
      ${long ? `<p class="muted small-note">This one carries card pictures, so the link is long. If it gets cut off in a message, send the code instead.</p>` : ""}
      <details><summary>Show the code</summary><textarea readonly rows="3" id="codeBox">${esc(code)}</textarea></details>`;
    const copy = async (text, ok) => {
      try { await navigator.clipboard.writeText(text); G.toast(ok); }
      catch (e) { $("tradeOut").querySelector("details").open = true; $("codeBox").select(); G.toast("Select the code and copy it."); }
    };
    $("copyCode").onclick = () => copy(code, "Code copied! Your friend pastes it in the Trading mart.");
    $("shareLink").onclick = async () => {
      if (navigator.share) { try { await navigator.share({ title: `${SET.name} trade`, text: "Here's a card trade for you:", url: link }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
      copy(link, "Link copied! When your friend opens it, the trade shows up.");
    };
  }
  function readCode() {
    const o = dec($("codeIn").value), box = $("codeResult");
    if (!o) { box.innerHTML = `<p class="bad">That doesn't look like a trade code.</p>`; return; }
    if (!sameSet(o)) { box.innerHTML = `<p class="bad">That code is for a different card set (${esc(o.set || "?")}).</p>`; return; }
    const m = M();
    if (o.t === "offer") {
      if (m.pending[o.id]) { box.innerHTML = `<p class="bad">That's your own offer. Send it to a friend instead.</p>`; return; }
      if (m.done[o.id]) { box.innerHTML = `<p class="bad">You've already accepted this offer.</p>`; return; }
      const theyGive = resolve(o.give), theyWant = resolve(o.want), gc = +o.gc || 0, wc = +o.wc || 0;
      const haveCards = theyWant.every((x) => owned(x.c.id) >= x.n), haveCoins = (G.save.coins || 0) >= wc, ok = haveCards && haveCoins;
      const coinLine = (n) => (n ? `<div class="trade-coins">${G.coinTag(n)}<span>&nbsp;coins</span></div>` : "");
      box.innerHTML = `<div class="trade-view">
          <div><h4>You get</h4><div class="trade-cards">${theyGive.map((x) => miniCard(x.c, `<span class="count">×${x.n}</span>`)).join("")}</div>${coinLine(gc)}${!theyGive.length && !gc ? "<p class='muted'>Nothing</p>" : ""}</div>
          <div><h4>You give</h4><div class="trade-cards">${theyWant.map((x) => miniCard(x.c, `<span class="count${owned(x.c.id) < x.n ? " lack" : ""}">×${x.n}</span>`)).join("")}</div>${coinLine(wc)}${!theyWant.length && !wc ? "<p class='muted'>Nothing</p>" : ""}</div>
        </div>
        ${meter(listVal(theyWant) + wc, listVal(theyGive) + gc)}
        ${ok ? `<div class="actions"><button type="button" class="btn" id="acceptTrade">Accept trade</button></div>`
          : `<p class="bad">${haveCards ? `You need ${G.fmt(wc)} coins for this trade.` : "You don't have all the cards they want."}</p>`}`;
      if (ok) $("acceptTrade").onclick = () => {
        if (wc && !G.spend(wc)) return;
        if (gc) G.earn(gc);
        theyWant.forEach((x) => take(x.c.id, x.n));
        theyGive.forEach((x) => { ensureCard(x.card ? { ...x.card, id: x.c.id } : null); give(x.c.id, x.n); });
        m.done[o.id] = Date.now();
        log(`Friend trade: got ${theyGive.map((x) => `${x.n}× ${x.c.name}`).join(", ") || "nothing"}${gc ? ` + ${G.fmt(gc)} coins` : ""}`);
        box.innerHTML = "";
        $("codeIn").value = "";
        showCode(enc({ t: "reply", v: 1, set: SET.name, id: o.id }), "Trade accepted! Send this reply code back so your friend gets their cards.");
        done("Trade complete! Check your collection.");
      };
    } else if (o.t === "reply") {
      const p = m.pending[o.id];
      if (!p) { box.innerHTML = `<p class="bad">${m.done[o.id] ? "This trade is already finished." : "That reply isn't for an offer from this browser."}</p>`; return; }
      resolve(p.want).forEach((x) => { ensureCard(x.card ? { ...x.card, id: x.c.id } : null); give(x.c.id, x.n); });
      if (p.wc) G.earn(p.wc);
      log(`Friend trade finished: got ${resolve(p.want).map((x) => `${x.n}× ${x.c.name}`).join(", ") || "nothing"}${p.wc ? ` + ${G.fmt(p.wc)} coins` : ""}`);
      delete m.pending[o.id]; m.done[o.id] = Date.now();
      $("codeIn").value = ""; box.innerHTML = "";
      done("Your friend accepted! Their cards are in your collection.");
    } else box.innerHTML = `<p class="bad">Unknown code.</p>`;
  }
  function cancelOffer(id) {
    const p = M().pending[id]; if (!p) return;
    resolve(p.give).forEach((x) => give(x.c.id, x.n));
    if (p.gc) G.earn(p.gc);
    delete M().pending[id];
    G.store(); G.renderBinder(); G.toast("Offer cancelled. Your cards are back."); paint();
  }

  // =================== Drawing the page ===================
  function paint() {
    if ($("martView").hidden) return;
    paintStalls(); paintTradeUp(); paintFriend();
  }
  function paintStalls() {
    const list = offers(), left = (windowNow() + 1) * HOURS * 3600e3 - Date.now();
    const mins = Math.ceil(left / 60e3);
    $("stallTimer").textContent = `New deals in ${Math.floor(mins / 60)}h ${mins % 60}m`;
    $("restock").innerHTML = coinsOn ? `Restock now · ${G.coinTag(REFRESH_COST)}` : "Restock now";
    $("stalls").innerHTML = list.map((o, i) => {
      const t = TRADERS[o.trader];
      const head = `<header><span class="avatar" aria-hidden="true">${esc(t.name.replace(/^The |^Lady /, "")[0])}</span><div><b>${esc(t.name)}</b><small>${esc(t.line)}</small></div>${o.buy != null ? '<em class="buyer-tag">Buying</em>' : ""}</header>`;
      const haggleBtn = o.taken ? "" : `<button type="button" class="btn small alt haggle" data-haggle="${i}"${o.haggled ? " disabled" : ""}>${o.haggled ? "Already haggled" : "Haggle"}</button>`;
      if (o.buy != null) {                                   // a buyer
        const c = G.byId(o.buy); if (!c) return "";
        const have = owned(c.id), ok = !o.taken && have > 0;
        return `<article class="stall buyer${o.taken ? " taken" : ""}" style="--tc:${t.color}">${head}
          <div class="deal"><div class="deal-side"><span class="lbl">They want</span>${miniCard(c)}<small class="have${have ? "" : " lack"}">you have ${have}</small></div>
            <span class="arrow" aria-hidden="true">⇄</span>
            <div class="deal-side"><span class="lbl">They pay</span><div class="price-big">${G.coinTag(o.pay)}<small>sells for ${G.fmt(G.sellValue(c))} normally</small></div></div></div>
          ${o.taken ? "" : meter(val(c), o.pay)}
          <div class="stall-acts"><button type="button" class="btn${ok ? "" : " alt"}" data-deal="${i}"${ok ? "" : " disabled"}>${o.taken ? "Sold ✓" : have ? (have === 1 ? "Sell my last one" : "Sell one") : "You don't have this card"}</button>${haggleBtn}</div>
        </article>`;
      }
      const gift = G.byId(o.gift);
      if (!gift) return "";
      const ok = !o.taken && canAfford(o);
      const wantList = o.coins != null ? [] : o.want.map((w) => ({ c: G.byId(w.id), n: w.n })).filter((x) => x.c);
      const want = o.coins != null ? `<div class="price-big">${G.coinTag(o.coins)}<small>shop price ${G.fmt(G.buyPrice(gift))}</small></div>`
        : `<div class="want-cards">${wantList.map((x) => `<div class="want${owned(x.c.id) < x.n ? " lack" : ""}">${miniCard(x.c, `<span class="count">×${x.n}</span>`)}<small>you have ${owned(x.c.id)}</small></div>`).join("")}</div>`;
      return `<article class="stall${o.taken ? " taken" : ""}" style="--tc:${t.color}">${head}
        <div class="deal"><div class="deal-side"><span class="lbl">They give</span>${miniCard(gift, owned(gift.id) ? "" : '<span class="newpill">You need this</span>')}</div>
          <span class="arrow" aria-hidden="true">⇄</span>
          <div class="deal-side"><span class="lbl">They want</span>${want}</div></div>
        ${o.taken ? "" : meter(o.coins != null ? o.coins : listVal(wantList), o.coins != null ? G.buyPrice(gift) : val(gift))}
        <div class="stall-acts"><button type="button" class="btn${ok ? "" : " alt"}" data-deal="${i}"${o.taken || !ok ? " disabled" : ""}>${o.taken ? "Traded ✓" : ok ? "Make the trade" : "You can't afford this yet"}</button>${haggleBtn}</div>
      </article>`;
    }).join("");
  }
  function paintTradeUp() {
    $("upTabs").innerHTML = RARITY_KEYS.slice(0, -1).map((k) =>
      `<button type="button" role="radio" data-up="${k}" aria-checked="${upRarity === k}">${esc(RARITIES[k].label)}</button>`).join("");
    const next = RARITY_KEYS[G.rank(upRarity) + 1];
    const spares = G.cards.filter((c) => c.rarity === upRarity && spare(c) > 0);
    const have = spares.reduce((t, c) => t + spare(c), 0);
    $("upInfo").innerHTML = `<p>Put in <b>${TRADE_UP} spare ${esc(RARITIES[upRarity].label)}</b> cards and get <b>1 random ${esc(RARITIES[next].label)}</b>. Only extra copies are used, so you never lose your last one.</p>
      <div class="up-meter"><span style="width:${Math.min(100, (have / TRADE_UP) * 100)}%"></span></div>
      <p class="muted">You have ${have} spare ${esc(RARITIES[upRarity].label)} card${have === 1 ? "" : "s"}${have >= TRADE_UP ? ` · enough for ${Math.floor(have / TRADE_UP)} trade-up${have >= TRADE_UP * 2 ? "s" : ""}` : ""}.</p>`;
    const can = have >= TRADE_UP && G.cards.some((c) => c.rarity === next), times = Math.floor(have / TRADE_UP);
    $("tradeUpBtn").disabled = !can;
    $("tradeUpBtn").textContent = `Trade up to ${RARITIES[next].label}`;
    $("tradeUpAll").disabled = !can || times < 2;
    $("tradeUpAll").textContent = times >= 2 ? `Trade up all (${times}×)` : "Trade up all";
    const pool = G.cards.filter((c) => c.rarity === next);
    $("upPool").innerHTML = pool.length ? `<p class="muted">You could get any of these ${pool.length} ${esc(RARITIES[next].label)} cards:</p>
      <div class="up-pool">${pool.map((c) => miniCard(c, owned(c.id) ? "" : '<span class="new-tag">Need</span>')).join("")}</div>` : "";
  }
  function paintFriend() {
    const m = M();
    const cards = tradeable().filter((c) => (side === "give" ? owned(c.id) > 0 : true)
      && (!q || `${c.name} ${c.type} ${G.rarityOf(c).label}`.toLowerCase().includes(q.toLowerCase())));
    document.querySelectorAll("[data-side]").forEach((b) => b.setAttribute("aria-checked", b.dataset.side === side));
    const pick = draft[side];
    $("tradePick").innerHTML = cards.length ? cards.map((c) => {
      const n = pick[c.id] || 0, max = side === "give" ? owned(c.id) : 9;
      return `<div class="tp${n ? " on" : ""}">${miniCard(c, side === "give" ? `<span class="count">×${owned(c.id)}</span>` : "")}
        <div class="stepper"><button type="button" data-step="-1" data-c="${esc(c.id)}" aria-label="Less"${n ? "" : " disabled"}>−</button><b>${n}</b>
        <button type="button" data-step="1" data-c="${esc(c.id)}" aria-label="More"${n >= max ? " disabled" : ""}>+</button></div></div>`;
    }).join("") : `<p class="muted">${side === "give" ? "You don't own any cards to trade yet. Open some packs first." : "No cards match."}</p>`;
    const sum = (o, coins) => [Object.entries(o).filter(([, n]) => n > 0).map(([id, n]) => `${n}× ${esc(G.byId(id)?.name || "?")}`).join(", "), coins ? `${G.fmt(coins)} coins` : ""].filter(Boolean).join(" + ") || "nothing yet";
    const vOf = (o) => Object.entries(o).reduce((t, [id, n]) => t + (G.byId(id) ? val(G.byId(id)) * n : 0), 0);
    $("tradeSum").innerHTML = `<div><span class="lbl">You give</span> ${sum(draft.give, +draft.gc || 0)}</div><div><span class="lbl">You want</span> ${sum(draft.want, +draft.wc || 0)}</div>
      ${meter(vOf(draft.give) + (+draft.gc || 0), vOf(draft.want) + (+draft.wc || 0))}`;
    $("tradeCoins").hidden = !coinsOn;
    if (document.activeElement !== $("tradeGc")) $("tradeGc").value = draft.gc || "";
    if (document.activeElement !== $("tradeWc")) $("tradeWc").value = draft.wc || "";
    const lg = M().log || [];
    $("tradeLog").innerHTML = lg.length ? lg.map((e) => `<li><span>${esc(e.text)}</span><time>${new Date(e.t).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</time></li>`).join("")
      : `<li class="muted">No trades yet.</li>`;
    const pend = Object.entries(m.pending);
    $("pending").innerHTML = pend.length ? `<h4>Waiting for a reply</h4>` + pend.map(([id, p]) =>
      `<div class="pend"><div>Giving ${resolve(p.give).map((x) => `${x.n}× ${esc(x.c.name)}`).join(", ") || "nothing"} · wanting ${resolve(p.want).map((x) => `${x.n}× ${esc(x.c.name)}`).join(", ") || "nothing"}</div>
        <button type="button" class="btn small alt" data-cancel="${esc(id)}">Cancel</button></div>`).join("") : "";
  }

  // ---------- Events ----------
  $("stalls").addEventListener("click", (e) => { const b = e.target.closest("[data-deal]"); if (b) acceptOffer(+b.dataset.deal); });
  $("restock").onclick = restock;
  $("upTabs").addEventListener("click", (e) => { const b = e.target.closest("[data-up]"); if (b) { upRarity = b.dataset.up; paintTradeUp(); } });
  $("tradeUpBtn").onclick = () => tradeUp(1);
  $("tradeUpAll").onclick = () => tradeUp("all");
  document.querySelectorAll("[data-side]").forEach((b) => (b.onclick = () => { side = b.dataset.side; paintFriend(); }));
  $("tradeQ").addEventListener("input", (e) => { q = e.target.value.trim(); paintFriend(); });
  $("tradeGc").addEventListener("input", (e) => { draft.gc = Math.max(0, Math.round(+e.target.value || 0)); paintFriend(); });
  $("tradeWc").addEventListener("input", (e) => { draft.wc = Math.max(0, Math.round(+e.target.value || 0)); paintFriend(); });
  $("stalls").addEventListener("click", (e) => { const b = e.target.closest("[data-haggle]"); if (b) haggle(+b.dataset.haggle); });
  $("tradePick").addEventListener("click", (e) => {
    const b = e.target.closest("[data-step]"); if (!b) return;
    const id = b.dataset.c, pick = draft[side], max = side === "give" ? owned(id) : 9;
    pick[id] = Math.max(0, Math.min(max, (pick[id] || 0) + +b.dataset.step));
    paintFriend();
  });
  $("makeCode").onclick = makeCode;
  $("readCode").onclick = readCode;
  $("pending").addEventListener("click", (e) => { const b = e.target.closest("[data-cancel]"); if (b) cancelOffer(b.dataset.cancel); });
  setInterval(() => { if (!$("martView").hidden) paintStalls(); }, 60e3);

  G.on("pictures", paint);
  function openCode(code) {
    $("codeIn").value = code;
    readCode();
    setTimeout(() => $("codeIn").closest("section").scrollIntoView({ behavior: "smooth", block: "start" }), 300);
  }
  window.CardMart = { paint, openCode, packCard, ensureCard };
}
