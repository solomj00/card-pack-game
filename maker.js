// =====================================================================
//  maker.js — the "Make cards" tab.
//  Players upload pictures and turn them into cards. Their cards are saved
//  in this browser and go straight into packs and the binder.
// =====================================================================
{
  const G = window.CardGame;
  const $ = (id) => document.getElementById(id);
  const { esc, RARITIES, RARITY_KEYS, TYPES } = G;
  const typeNames = Object.keys(TYPES);

  const blank = () => ({ id: null, name: "", type: typeNames[0] || "Normal", rarity: RARITY_KEYS[0], hp: 70, move: "Tackle", damage: 30, image: "", art: "", promo: false });
  // "" = follow the rarity (full picture for the top rarities), "framed" or "full"
  const artOf = (st) => st.art || (RARITIES[st.rarity]?.fullArt ? "full" : "framed");
  let s = blank();
  let batch = [];          // pictures waiting to become cards: [{ image, name }]

  // ---------- Pictures: shrink them so lots of cards fit in browser storage ----------
  const shrink = (file) => new Promise((done) => {
    if (!file.type.startsWith("image/")) return done(null);
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      // keep the picture's shape (so it works framed and full-card), longest side 640px
      const k = Math.min(1, 640 / Math.max(im.width, im.height));
      const W = Math.round(im.width * k), H = Math.round(im.height * k), cv = document.createElement("canvas"); cv.width = W; cv.height = H;
      const cx = cv.getContext("2d");
      cx.fillStyle = "#fff"; cx.fillRect(0, 0, W, H);
      cx.drawImage(im, 0, 0, W, H);
      URL.revokeObjectURL(url);
      done({ image: cv.toDataURL("image/jpeg", 0.8), cardShaped: Math.abs(im.width / im.height - 5 / 7) < 0.06, name: file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim().slice(0, 18) });
    };
    im.onerror = () => { URL.revokeObjectURL(url); done(null); };
    im.src = url;
  });

  async function takeFiles(files) {
    files = [...files].slice(0, 60);
    if (!files.length) return;
    say("Loading pictures…");
    batch = (await Promise.all(files.map(shrink))).filter(Boolean);
    if (!batch.length) { say("Those files aren't pictures."); return; }
    say("");
    // Pictures shaped like a card (about 5 by 7) are probably finished cards already
    if (batch.every((b) => b.cardShaped)) s.art = "card";
    if (batch.length === 1) {
      s.image = batch[0].image;
      if (!s.name) s.name = batch[0].name;
      batch = [];
      $("mkDropT").textContent = files[0].name;
    } else {
      $("mkDropT").textContent = `${batch.length} pictures ready`;
    }
    paint();
  }

  // ---------- Read the form ----------
  const num = (v, d, lo, hi) => Math.max(lo, Math.min(hi, Math.round(+v || d)));
  function read() {
    s.name = $("mkName").value.trim();
    s.type = $("mkType").value;
    s.hp = num($("mkHp").value, 70, 10, 999);
    s.move = $("mkMove").value.trim() || "Tackle";
    s.damage = num($("mkDmg").value, 0, 0, 999);
  }
  const asCard = (extra = {}) => ({ id: s.id || "c", custom: true, name: s.name || "Your card", type: s.type, rarity: s.rarity,
    hp: s.hp, move: s.move, damage: s.damage, image: s.image, art: artOf(s), ...(s.promo ? { promo: true } : {}), ...extra });

  // ---------- Draw ----------
  const say = (t) => { $("mkMsg").innerHTML = t; };

  function paintPreview() {
    const first = batch[0];
    const card = asCard(first ? { image: first.image, name: first.name } : {});
    const shine = RARITIES[card.rarity]?.shine;
    $("mkPreview").className = "mk-card" + (shine ? " shine" : "");
    $("mkPreview").innerHTML = card.image ? G.cardHTML(card)
      : G.cardHTML({ ...card, image: "" }).replace(/<div class="pic">[\s\S]*?<\/div>/, '<div class="pic" style="display:grid;place-items:center"><span class="ph">+ picture</span></div>');
    if (!card.image && card.art === "card")
      $("mkPreview").innerHTML = `<div class="card whole" style="display:grid;place-items:center;background:#1c2638;border:2px dashed #3a4864"><span class="ph" style="color:#8a96ad">+ finished card picture</span></div>`;
    $("mkBatch").textContent = batch.length > 1
      ? `Batch of ${batch.length}: each picture becomes a card with these details, named after its file.` : "";
  }

  function paintForm() {
    $("mkName").value = s.name;
    $("mkType").innerHTML = typeNames.map((t) => `<option${t === s.type ? " selected" : ""}>${esc(t)}</option>`).join("");
    $("mkHp").value = s.hp; $("mkMove").value = s.move; $("mkDmg").value = s.damage;
    $("mkRarity").innerHTML = RARITY_KEYS.map((k) =>
      `<button type="button" class="chip" role="radio" aria-checked="${s.rarity === k}" data-r="${k}">${esc(RARITIES[k].symbol)} ${esc(RARITIES[k].label)}</button>`).join("");
    $("mkArt").innerHTML = [["framed", "Framed picture"], ["full", "Picture fills the card"], ["card", "Finished card"]].map(([v, l]) =>
      `<button type="button" class="chip" role="radio" aria-checked="${artOf(s) === v}" data-art="${v}">${l}</button>`).join("");
    $("mkPromo").innerHTML = [[false, "Normal card"], [true, "★ Promo card"]].map(([v, l]) =>
      `<button type="button" class="chip" role="radio" aria-checked="${!!s.promo === v}" data-promo="${v}">${l}</button>`).join("");
    const whole = artOf(s) === "card";
    $("mkHpL").hidden = whole; $("mkMoveRow").hidden = whole;
    $("mkArtNote").textContent = whole ? "Your picture is used as the whole card, exactly as uploaded. Name, type and rarity are still used for packs and your collection."
      : "The top rarities fill the whole card automatically. You can switch either way.";
    $("mkTitle").textContent = s.id ? "Edit card" : "Make a card";
    $("mkAdd").textContent = s.id ? "Save changes" : batch.length > 1 ? `Add ${batch.length} cards` : "Add card";
    $("mkDelete").hidden = !s.id;
  }

  function paintMine() {
    const list = G.myCards;
    $("mkCount").textContent = list.length ? `(${list.length})` : "";
    $("mkSamples").checked = G.useSamples;
    $("mkSamples").closest(".switch").hidden = !G.builtInCount;   // no built-in cards: nothing to switch
    $("mkMine").innerHTML = list.length ? list.map((c) =>
      `<button type="button" class="mk-mini${RARITIES[c.rarity]?.shine ? " shine" : ""}" data-id="${esc(c.id)}" aria-current="${c.id === s.id}" aria-label="Edit ${esc(c.name)}">${G.cardHTML(c)}</button>`).join("")
      : `<p class="mk-empty">No cards yet. Your first card will show up here.</p>`;
  }

  function paint() { paintForm(); paintPreview(); paintMine(); }

  // ---------- Events ----------
  $("mkFile").addEventListener("change", (e) => takeFiles(e.target.files));
  const drop = $("mkDrop");
  drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("over"); });
  drop.addEventListener("dragleave", () => drop.classList.remove("over"));
  drop.addEventListener("drop", (e) => { e.preventDefault(); drop.classList.remove("over"); takeFiles(e.dataTransfer.files); });

  $("mkForm").addEventListener("input", () => { read(); paintPreview(); });
  $("mkForm").addEventListener("change", () => { read(); paintPreview(); });
  $("mkRarity").addEventListener("click", (e) => {
    const b = e.target.closest("[data-r]"); if (!b) return;
    read(); s.rarity = b.dataset.r; if (s.art !== "card") s.art = ""; paintForm(); paintPreview();
  });
  $("mkPromo").addEventListener("click", (e) => {
    const b = e.target.closest("[data-promo]"); if (!b) return;
    read(); s.promo = b.dataset.promo === "true"; paintForm(); paintPreview();
  });
  $("mkArt").addEventListener("click", (e) => {
    const b = e.target.closest("[data-art]"); if (!b) return;
    read(); s.art = b.dataset.art; paintForm(); paintPreview();
  });

  const reset = () => { s = blank(); batch = []; $("mkFile").value = ""; $("mkDropT").textContent = "Choose or drop pictures"; };
  $("mkNew").onclick = () => { reset(); say(""); paint(); };

  $("mkAdd").onclick = () => {
    read();
    const list = G.myCards.slice();
    let made = [];
    if (s.id) {                                              // editing
      if (!s.image) { say("Add a picture first."); return; }
      const i = list.findIndex((c) => c.id === s.id);
      list[i] = asCard();
      made = [list[i]];
    } else if (batch.length > 1) {                           // a batch of pictures
      made = batch.map((b, i) => asCard({ id: "c" + Date.now().toString(36) + i, name: b.name || `Card ${i + 1}`, image: b.image }));
      list.push(...made);
    } else {                                                 // one card
      if (!s.image) { say("Add a picture first."); return; }
      if (!s.name) { say("Give your card a name."); $("mkName").focus(); return; }
      made = [asCard({ id: "c" + Date.now().toString(36) })];
      list.push(...made);
    }
    if (!G.saveMyCards(list)) { say("Your browser's storage is full. Delete some cards and try again."); return; }
    G.emit("makeCard", { n: made.length });
    const editing = !!s.id;
    const keep = { type: s.type, rarity: s.rarity, hp: s.hp, move: s.move, damage: s.damage, art: s.art, promo: s.promo };
    reset(); Object.assign(s, editing ? {} : keep);          // keep settings handy for the next card
    say(editing ? "Card saved." : made.length > 1 ? `${made.length} cards added! <a href="#build">Put them in a pack →</a>`
      : `${esc(made[0].name)} added! <a href="#build">Put it in a pack →</a>`);
    paint();
  };

  let armed = false;
  $("mkDelete").onclick = () => {
    const b = $("mkDelete");
    if (!armed) { armed = true; b.textContent = "Tap again to delete"; setTimeout(() => { armed = false; b.textContent = "Delete"; }, 3000); return; }
    armed = false; b.textContent = "Delete";
    G.saveMyCards(G.myCards.filter((c) => c.id !== s.id));
    reset(); say("Card deleted."); paint();
  };

  $("mkMine").addEventListener("click", (e) => {
    const b = e.target.closest("[data-id]"); if (!b) return;
    const c = G.myCards.find((x) => x.id === b.dataset.id); if (!c) return;
    batch = []; s = { id: c.id, name: c.name, type: c.type, rarity: c.rarity, hp: c.hp, move: c.move, damage: c.damage, image: c.image, art: c.art || "", promo: !!c.promo };
    $("mkDropT").textContent = "Choose a new picture (optional)";
    say(""); paint();
    $("mkForm").scrollIntoView({ behavior: "smooth", block: "start" });
  });

  $("mkSamples").addEventListener("change", (e) => {
    G.setUseSamples(e.target.checked);
    say(e.target.checked ? "Sample cards are back in the packs." : "Sample cards are off. Packs only use your cards.");
  });

  // 3D tilt on the preview
  const stage = $("mkTilt").parentElement, tilt = $("mkTilt");
  stage.addEventListener("pointermove", (e) => {
    const b = stage.getBoundingClientRect(), x = (e.clientX - b.left) / b.width - 0.5, y = (e.clientY - b.top) / b.height - 0.5;
    tilt.style.transform = `rotateY(${x * 26}deg) rotateX(${-y * 18}deg)`;
    $("mkPreview").style.setProperty("--hx", (x + 0.5) * 100 + "%"); $("mkPreview").style.setProperty("--hy", (y + 0.5) * 100 + "%");
    tilt.classList.add("held");
  });
  stage.addEventListener("pointerleave", () => { tilt.style.transform = ""; tilt.classList.remove("held"); });

  G.on("pictures", () => { if (!$("maker").hidden) paint(); });
  window.CardMaker = { paint };
}
