#!/usr/bin/env python3
"""Turn a maker's publish file into the set everyone plays.

Usage:  python3 tools/publish.py publish-my-set-2026-12-08.json

Writes published.js and the pictures into set/img/. Commit and push both.
"""
import base64, json, os, re, sys, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KEY = "myCardSet-v1"

def main(path):
    data = json.load(open(path, encoding="utf-8"))
    if data.get("app") != "my-card-set-backup":
        sys.exit("That isn't a My Card Set publish/backup file.")
    cards = json.loads(data["ls"].get(KEY + "-cards", "[]"))
    packs = json.loads(data["ls"].get(KEY + "-packs", "[]"))
    pics = data.get("pics", {})
    imgdir = os.path.join(ROOT, "set", "img")
    os.makedirs(imgdir, exist_ok=True)
    for f in os.listdir(imgdir):
        os.remove(os.path.join(imgdir, f))

    def save_pic(src, name):
        """Write an "idb:" or data: picture to set/img and return its path."""
        if not src:
            return ""
        if src.startswith("idb:"):
            src = pics.get(src[4:], "")
        m = re.match(r"data:image/(\w+);base64,(.*)", src or "", re.S)
        if not m:
            return src if src and not src.startswith(("blob:", "idb:")) else ""
        ext = {"jpeg": "jpg"}.get(m.group(1), m.group(1))
        fname = re.sub(r"[^A-Za-z0-9_-]", "_", name) + "." + ext
        with open(os.path.join(imgdir, fname), "wb") as f:
            f.write(base64.b64decode(m.group(2)))
        return "set/img/" + fname

    out_cards = []
    for c in cards:
        c = {k: v for k, v in c.items() if not k.startswith("_") and k != "custom"}
        c["image"] = save_pic(c.get("image") or c.get("_img"), "card-" + str(c["id"]))
        out_cards.append(c)
    out_packs = []
    for p in packs:
        p = {k: v for k, v in p.items() if not k.startswith("_") and k != "mine"}
        if p.get("coverImg") or p.get("_img"):
            p["coverImg"] = save_pic(p.get("coverImg") or p.get("_img"), "pack-" + str(p.get("id") or p.get("name")))
        out_packs.append(p)

    pub = {"cards": out_cards, "packs": out_packs, "t": int(time.time() * 1000)}
    js = ("// =====================================================================\n"
          "//  published.js — The card set everyone plays with.\n"
          "//  Made by tools/publish.py from the maker's publish file. Don't edit by hand.\n"
          "// =====================================================================\n"
          "const PUBLISHED = " + json.dumps(pub, ensure_ascii=False, indent=1) + ";\n"
          "CARDS.push(...PUBLISHED.cards);\nPACKS.push(...PUBLISHED.packs);\n")
    open(os.path.join(ROOT, "published.js"), "w", encoding="utf-8").write(js)
    print(f"Published {len(out_cards)} cards, {len(out_packs)} packs, {len(os.listdir(imgdir))} pictures.")

if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
