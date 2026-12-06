// =====================================================================
//  backup.js — Move your game to another device (PC → phone, etc.).
//  "Save backup file" puts everything in one file: your cards (with their
//  pictures), your packs, coins, collection and settings.
//  "Load backup file" on the other device brings it all in.
//  Nothing is uploaded anywhere: the file goes wherever you send it.
// =====================================================================
{
  const G = window.CardGame;
  const $ = (id) => document.getElementById(id);
  const esc = G.esc, fmt = G.fmt;
  const KEY = SET.saveKey;
  const APP = "my-card-set-backup";

  // ---------- The picture store (same one the game uses) ----------
  const openDB = () => new Promise((ok, bad) => {
    if (!window.indexedDB) return bad(new Error("no IndexedDB"));
    const r = indexedDB.open(KEY + "-pictures", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("img");
    r.onsuccess = () => ok(r.result); r.onerror = () => bad(r.error);
  });
  async function allPictures() {
    const db = await openDB();
    return new Promise((ok, bad) => {
      const out = {}, t = db.transaction("img", "readonly"), st = t.objectStore("img");
      const req = st.openCursor();
      req.onsuccess = () => { const c = req.result; if (c) { out[c.key] = c.value; c.continue(); } };
      t.oncomplete = () => { db.close(); ok(out); }; t.onerror = () => bad(t.error);
    });
  }
  async function putPictures(pics, clear) {
    const db = await openDB();
    return new Promise((ok, bad) => {
      const t = db.transaction("img", "readwrite"), st = t.objectStore("img");
      if (clear) st.clear();
      for (const [k, blob] of Object.entries(pics)) st.put(blob, k);
      t.oncomplete = () => { db.close(); ok(); }; t.onerror = () => bad(t.error);
    });
  }
  const blobToData = (b) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => ok(""); r.readAsDataURL(b); });
  const dataToBlob = (d) => { const [h, b64] = d.split(","), bin = atob(b64), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type: (h.match(/data:(.*?);/) || [])[1] || "image/jpeg" }); };
  const lsKeys = () => Object.keys(localStorage).filter((k) => k === KEY || k.startsWith(KEY + "-"));
  const readJSON = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };

  // ---------- Save a backup ----------
  async function makeBackup() {
    G.store();
    const ls = {}; lsKeys().forEach((k) => (ls[k] = localStorage.getItem(k)));
    const pics = {};
    try { for (const [k, v] of Object.entries(await allPictures())) { if (v instanceof Blob) pics[k] = await blobToData(v); else if (typeof v === "string") pics[k] = v; } } catch (e) {}
    const cards = readJSON(KEY + "-cards", []), packs = readJSON(KEY + "-packs", []);
    const data = { app: APP, v: 1, set: SET.name, t: Date.now(), counts: { cards: cards.length, packs: packs.length, pictures: Object.keys(pics).length, coins: G.save.coins || 0 }, ls, pics };
    return new Blob([JSON.stringify(data)], { type: "application/json" });
  }
  const fileName = () => { const d = new Date(); return `my-card-set-backup-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}.json`; };
  const sizeText = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB");
  async function saveBackup(share) {
    const btn = share ? $("bkShare") : $("bkSave"); if (btn) { btn.disabled = true; btn.textContent = "Packing up…"; }
    try {
      const blob = await makeBackup(), name = fileName(), file = new File([blob], name, { type: "application/json" });
      if (share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: "My Card Set backup" }).catch(() => {});
      } else {
        const url = URL.createObjectURL(blob), a = document.createElement("a");
        a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
      }
      G.toast(`Backup saved (${sizeText(blob.size)}). Now send <b>${esc(name)}</b> to your other device.`, 6000);
    } catch (e) { G.toast("Sorry, the backup couldn't be made."); }
    paint();
  }

  // ---------- Load a backup ----------
  let picker = null;
  function chooseFile() {
    if (!picker) {
      picker = document.createElement("input");
      picker.type = "file"; picker.accept = ".json,application/json"; picker.hidden = true;
      picker.onchange = () => { const f = picker.files[0]; picker.value = ""; if (f) readFile(f); };
      document.body.appendChild(picker);
    }
    picker.click();
  }
  async function readFile(f) {
    let data;
    try { data = JSON.parse(await f.text()); } catch (e) { data = null; }
    if (!data || data.app !== APP || !data.ls) { G.toast("That isn't a My Card Set backup file."); return; }
    if (data.set && data.set !== SET.name) { G.toast(`That backup is from a different card set (${esc(data.set)}).`); return; }
    ask(data);
  }
  function ask(data) {
    const c = data.counts || {}, here = { cards: readJSON(KEY + "-cards", []).length, packs: readJSON(KEY + "-packs", []).length };
    const box = document.createElement("div");
    box.className = "adv-prize bk-ask"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Load backup");
    box.innerHTML = `<div class="adv-pop bk-pop"><small>Backup from ${new Date(data.t).toLocaleDateString()}</small>
      <b>${fmt(c.cards || 0)} card${c.cards === 1 ? "" : "s"} · ${fmt(c.packs || 0)} pack${c.packs === 1 ? "" : "s"}</b>
      <span>${fmt(c.coins || 0)} coins · ${fmt(c.pictures || 0)} pictures</span>
      <p class="bk-note">This device has ${fmt(here.cards)} card${here.cards === 1 ? "" : "s"} and ${fmt(here.packs)} pack${here.packs === 1 ? "" : "s"}.</p>
      <div class="bk-choices">
        <button type="button" class="btn" data-mode="add"><span>Add them</span><small>Add the cards and packs. Keep this device's coins and collection.</small></button>
        <button type="button" class="btn alt" data-mode="replace"><span>Replace everything</span><small>Make this device exactly like the backup: coins, collection and all.</small></button>
      </div>
      <button type="button" class="btn alt small" data-mode="cancel">Cancel</button></div>`;
    document.body.appendChild(box);
    box.onclick = async (e) => {
      const b = e.target.closest("[data-mode]"); if (!b && e.target !== box) return;
      const mode = b ? b.dataset.mode : "cancel";
      if (mode === "cancel") { box.remove(); return; }
      if (mode === "replace" && !box.dataset.sure) {
        box.dataset.sure = "1";
        b.querySelector("span").textContent = "Tap again to replace";
        b.querySelector("small").textContent = "Everything on this device will be swapped for the backup.";
        return;
      }
      box.querySelectorAll("button").forEach((x) => (x.disabled = true));
      b.querySelector("span").textContent = "Loading…";
      try { await load(data, mode); } catch (err) { box.remove(); G.toast("Sorry, that backup couldn't be loaded."); return; }
      sessionStorage.setItem(KEY + "-loaded", mode);
      location.hash = "#play"; location.reload();
    };
    setTimeout(() => box.querySelector("[data-mode='add']").focus(), 50);
  }
  async function load(data, mode) {
    const pics = {}; for (const [k, d] of Object.entries(data.pics || {})) { try { pics[k] = dataToBlob(d); } catch (e) {} }
    if (mode === "replace") {
      await putPictures(pics, true);
      lsKeys().forEach((k) => localStorage.removeItem(k));
      for (const [k, v] of Object.entries(data.ls)) { if (k === KEY || k.startsWith(KEY + "-")) localStorage.setItem(k, v); }
      return;
    }
    // Add: bring in cards and packs this device doesn't have yet (and their pictures)
    const parse = (s, d) => { try { return JSON.parse(s) ?? d; } catch (e) { return d; } };
    const cardsHere = readJSON(KEY + "-cards", []), packsHere = readJSON(KEY + "-packs", []);
    const cardsIn = parse(data.ls[KEY + "-cards"], []), packsIn = parse(data.ls[KEY + "-packs"], []);
    const haveC = new Set(cardsHere.map((c) => String(c.id))), haveP = new Set(packsHere.map((p) => String(p.id || p.name)));
    const newCards = cardsIn.filter((c) => !haveC.has(String(c.id))), newPacks = packsIn.filter((p) => !haveP.has(String(p.id || p.name)));
    const needPics = {};
    [...newCards.map((c) => c.image), ...newPacks.map((p) => p.coverImg)].forEach((src) => { if (src && src.startsWith("idb:") && pics[src.slice(4)]) needPics[src.slice(4)] = pics[src.slice(4)]; });
    await putPictures(needPics, false);
    localStorage.setItem(KEY + "-cards", JSON.stringify(cardsHere.concat(newCards)));
    localStorage.setItem(KEY + "-packs", JSON.stringify(packsHere.concat(newPacks)));
    sessionStorage.setItem(KEY + "-added", JSON.stringify({ c: newCards.length, p: newPacks.length }));
  }

  // ---------- The panel ----------
  function paint() {
    const el = $("movePanel"); if (!el) return;
    const cards = readJSON(KEY + "-cards", []).length, packs = readJSON(KEY + "-packs", []).length;
    const canShare = !!(navigator.canShare && navigator.canShare({ files: [new File(["x"], "x.json", { type: "application/json" })] }));
    el.innerHTML = `<div class="panel-head"><div><h2>Move to another device</h2>
        <p>Your game is saved in this browser only. To play on your phone (or another computer), save a backup file here, send it to the other device, then load it there.</p></div></div>
      <div class="bk-steps">
        <div class="bk-step"><b>1</b><div><h3>On this device</h3><p>Saves your ${fmt(cards)} card${cards === 1 ? "" : "s"}, ${fmt(packs)} pack${packs === 1 ? "" : "s"}, pictures, coins and collection into one file.</p>
          <div class="actions">${canShare ? '<button type="button" class="btn" id="bkShare">Send backup…</button>' : ""}<button type="button" class="btn${canShare ? " alt" : ""}" id="bkSave">Save backup file</button></div></div></div>
        <div class="bk-step"><b>2</b><div><h3>Send the file</h3><p>Email it to yourself, put it in Google Drive or OneDrive, or use AirDrop or Nearby Share.</p></div></div>
        <div class="bk-step"><b>3</b><div><h3>On the other device</h3><p>Open this game there, go to <b>Rewards → Move to another device</b>, and load the file.</p>
          <div class="actions"><button type="button" class="btn alt" data-backup-load>Load backup file</button></div></div></div>
      </div>`;
    if ($("bkShare")) $("bkShare").onclick = () => saveBackup(true);
    $("bkSave").onclick = () => saveBackup(false);
  }
  document.addEventListener("click", (e) => { if (e.target.closest("[data-backup-load]")) chooseFile(); });
  new MutationObserver(() => { if (!$("rewardsView").hidden) paint(); }).observe($("rewardsView"), { attributes: true, attributeFilter: ["hidden"] });
  paint();

  // After loading, say what happened
  const loaded = sessionStorage.getItem(KEY + "-loaded");
  if (loaded) {
    sessionStorage.removeItem(KEY + "-loaded");
    const added = JSON.parse(sessionStorage.getItem(KEY + "-added") || "null"); sessionStorage.removeItem(KEY + "-added");
    setTimeout(() => G.toast(loaded === "replace" ? "Backup loaded! Everything from your other device is here. 🎉"
      : `Backup loaded! Added ${added ? added.c : 0} card${added && added.c === 1 ? "" : "s"} and ${added ? added.p : 0} pack${added && added.p === 1 ? "" : "s"}. 🎉`, 6000), 900);
  }

  window.CardBackup = { makeBackup, chooseFile, readFile };
}
