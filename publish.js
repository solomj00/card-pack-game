// =====================================================================
//  publish.js — Maker mode: share your set with everyone.
//  "Make my publish file" saves your cards, packs and pictures in one file.
//  That file goes into the website (see tools/publish.py), and then every
//  player opens your packs.
// =====================================================================
{
  const G = window.CardGame;
  const $ = (id) => document.getElementById(id);
  const fmt = G.fmt;

  // The little mode chip in the sidebar
  const chip = document.createElement("div");
  chip.className = "mode-chip";
  if (G.isMaker) chip.innerHTML = `<b>🛠️ Maker mode</b><a href="?player#play">Preview as a player</a>`;
  else if (G.playerMode) chip.innerHTML = "";
  const foot = document.querySelector(".side-foot"); if (foot && chip.innerHTML) foot.prepend(chip);

  function paint() {
    const el = $("publishPanel"); if (!el) return;
    el.hidden = G.playerMode;
    const cards = G.myCards.length, packs = G.myPacks.length, pub = G.publishedCount;
    const when = typeof PUBLISHED !== "undefined" && PUBLISHED.t ? new Date(PUBLISHED.t).toLocaleString() : "";
    el.innerHTML = `<div class="panel-head"><div><h2>Share your set with everyone 🌍</h2>
        <p>${pub ? `Everyone is playing your set from <b>${when}</b> (${fmt(pub)} cards). Made changes? Publish again.` : "Right now your cards and packs are only on this device. Publish them so everyone who visits the site can open your packs."}</p></div></div>
      <div class="bk-steps">
        <div class="bk-step"><b>1</b><div><h3>Make your publish file</h3><p>Puts your ${fmt(cards)} card${cards === 1 ? "" : "s"} and ${fmt(packs)} pack${packs === 1 ? "" : "s"} (with pictures) in one file.</p>
          <div class="actions"><button type="button" class="btn" id="pubSave" ${cards ? "" : "disabled"}>Make my publish file</button></div></div></div>
        <div class="bk-step"><b>2</b><div><h3>Send it to Claude</h3><p>Attach the file in your chat with Claude and say “publish my set”. It goes live for everyone a minute or two later.</p></div></div>
        <div class="bk-step"><b>3</b><div><h3>Players open your packs</h3><p>Visitors only see your packs to open, plus the shop, games and the show. <a href="?player#play">Preview it</a> · <a href="?maker#build">back to maker</a></p></div></div>
      </div>`;
    if ($("pubSave")) $("pubSave").onclick = save;
  }
  async function save() {
    const b = $("pubSave"); b.disabled = true; b.textContent = "Packing up…";
    try {
      const blob = await window.CardBackup.makeBackup();
      const d = new Date(), name = `publish-my-set-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}.json`;
      const url = URL.createObjectURL(blob), a = document.createElement("a");
      a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      G.toast(`Saved <b>${name}</b>. Now attach it in your chat with Claude!`, 7000);
    } catch (e) { G.toast("Sorry, the publish file couldn't be made."); }
    paint();
  }
  new MutationObserver(() => { if (!$("workshop").hidden) paint(); }).observe($("workshop"), { attributes: true, attributeFilter: ["hidden"] });
  G.on("pictures", paint);
  paint();
}
// Players: a subtitle that fits them
if (window.CardGame.playerMode && document.getElementById("heroSub")) document.getElementById("heroSub").textContent = "Rip open packs, collect every card, trade and play.";
