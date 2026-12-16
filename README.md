# Card Opening Game – Starter Kit

## Play it
Double-click `index.html`. It opens in your web browser, and you don't need to install anything.

## Files
| File | What it's for |
|---|---|
| `cards.js` | **Edit this one.** Set name, rarities and their odds, pack contents, types, and your list of cards. |
| `images/` | Pictures for cards you add to `cards.js`. |
| `style.css` | Colours, fonts and layout. The **THEME** block at the bottom controls the colours. |
| `game.js` | The game engine. You only need it to add new features. |
| `builder.js` | The Build-a-pack workshop. |
| `maker.js` | The Make-cards tab. |
| `mart.js` | The trading mart: trader stalls, trade-up machine and trades with friends. |
| `minigames.js` | Higher or Lower, Memory Match, Card Battle, Scratch Cards. |
| `products.js` | Products in the Card shop: sealed products, charms and collector gear. |
| `show.js` | The Card Show: booths, the showcase contest and your own table. |
| `advent.js` | The advent calendar. |
| `backup.js` | Save and load backup files to move your game between devices. |
| `profiles.js` | Several players on one computer. |
| `features.js` | Rarity effects, set rewards, profile, themes, music, showcase, bank, grading, share pictures, gifts. |
| `games.js` | Mini games: the Wheel Wall. |
| `extras.js` | Levels, quests, streaks, achievements, card shop and auto-open. |
| `index.html` | The page itself. |

## Cards
The site starts with no built-in cards. Everyone makes their own on the **Make cards** tab. To give every visitor the same cards, add them to `CARDS` in `cards.js` (see "Add a card" below), and the **Also use the sample cards** switch will appear for them.

## Rarity tiers
There are six rarities, from most to least common:

| Rarity | Odds per card | What happens |
|---|---|---|
| Common | 70 in 100 | Quiet flip |
| Rare | 22 in 100 | Blue glow and a chime |
| Epic | 6 in 100 | Purple glow, foil shine, light rays and confetti |
| Legendary | about 1.6 in 100 | Gold frame, full-picture card, shake, flash and big confetti |
| Exotic | about 0.4 in 100 | Rainbow frame, full-picture card and a huge celebration |
| Impossible | about 1 in 5,000 | Animated cosmic frame, a long build-up, a double flash, a screen shake and massive confetti |

- **Card hits** collects every Epic or better pull.
- **Luck** in the pack builder multiplies the odds of Rare and better.
- To change the odds, labels, glow colours or effects, edit `RARITIES` in `cards.js`.
- Cards and packs saved with the old rarity names (Uncommon, Holo Rare, Full Art and so on) are moved to the new tiers automatically. `RARITY_RENAMES` in `cards.js` lists which old name becomes which new one.
- Add `frame: "gold"` or `frame: "rainbow"` to a single card to give it that border.

## Full-picture cards
In `cards.js`, add `art: "full"` to any card to make its picture fill the card, or `art: "framed"` to use the normal layout. Without it, the card follows its rarity. In the **Make cards** tab, the **Layout** switch does the same thing. Tall pictures work best for full-picture cards.

When you replace the built-in cards, increase `version` in `SET`. Old pulls of built-in cards are then cleared so they don't point at the wrong cards. Cards made in the **Make cards** tab are kept.

## Add a card
1. Put the picture in `images/`, for example `images/blaze.png` (png, jpg, svg and webp all work).
2. In `cards.js`, copy a line in the `CARDS` list and change it:
   ```js
   { name: "Blaze", type: "Fire", rarity: "rare", hp: 90, move: "Fire Spin", damage: 60, image: "images/blaze.png" },
   ```
3. Save the file and refresh the browser.

Some tips:
- `type` must match a name in `TYPES`, and `rarity` must match a name in `RARITIES`.
- Remember the comma at the end of each card line.
- If a picture doesn't show, check that the file name matches exactly, including capital letters and `.png` vs `.jpg`.
- A card with a missing picture shows its initials, so you can test before you have the art.

## Make cards
On the **Make cards** tab, players turn their own pictures into cards. They can:
- Upload one picture, or several at once for a batch. Each card in a batch is named after its file, and all of them get the details from the form.
- Set the name, type, HP, rarity, move and damage, with a live preview.
- Click any card under **Your cards** to edit or delete it.
- Set **Layout** to **Finished card** if a picture is already a complete card with its name and attacks printed on it. The picture is shown as the whole card, and the HP, move and damage fields are hidden. Card-shaped pictures (about 5 by 7) switch to this layout automatically.
- If you add built-in cards to `cards.js`, an **Also use the sample cards** switch appears here. Turn it off to play with only your own cards.

Pictures are saved in the browser's picture storage (IndexedDB), which holds far more than normal storage, usually hundreds of cards or more. Older saves that kept pictures in normal storage are moved over automatically. Cards are saved in that browser only. To give everyone the same cards, add them to `cards.js` instead (see "Add a card" above).

## Build a pack
Players make their own packs on the **Build a pack** tab. They can choose:
- **Wrapper:** the name, two colours, a pattern (stripes, dots, zigzag, burst or waves) and a finish (matte, glossy or holo foil).
- **Cover art:** a surprise card, a card of their choice, an uploaded picture, or no art.
- **Pick a card:** your own cards from **Make cards** are listed first and tagged **Yours**. Switch between **My cards** and **All cards**, or search by name. Picking a finished card covers the whole pack with it.
- **Art size:** **In a window** shows the picture in a box on the wrapper. **Covers the whole pack** makes it the entire wrapper.
- **Print the pack name on the wrapper:** turn this off when the picture already has its own design and title. The name then appears under the pack instead.
- Uploading a tall picture, like a finished pack design, sets it to cover the whole pack and hides the printed name automatically. Both can be switched back.
- **Inside the pack:** 1 to 10 cards, a guaranteed hit (Rare, Epic, Legendary or Exotic) and luck (×2 or ×4 for Rare and better).
- **Which cards can come out:**
  - **Every card**
  - **By type**, for example only Fire and Water
  - **Pick cards**, where you tap the exact cards you want. Search and the rarity filter help you find them, and **Select all shown** / **Clear shown** work on whatever the filters show.

The workshop shows the live odds as you build. **Open it now** saves the pack and opens it straight away. Saved packs appear on the **Open packs** tab and can be edited or deleted from the workshop. They're stored in the player's browser.

If there are no packs yet, the site starts in the workshop.

## Odds and ready-made packs
- **Odds:** change `weight` in `RARITIES`. Bigger numbers come up more often.
- **Ready-made packs (optional):** `PACKS` in `cards.js` is empty, so players build every pack themselves. To give everyone a starter pack, copy the example in the comments into the list.
- If a pack has no card at the rarity it rolls, it uses the closest rarity it does have.

## Opening packs
- **Best hits:** each pack in the picker shows its three rarest cards.
- **Pack pages:** tap a pack, or **See pack**, to open its own page. It has:
  - the pack, big. Tap it to open, or use **Open pack** or **Box of 10**.
  - the chance per pack for each rarity, the price, and the average value back
  - **Chase cards:** the rarest cards in the pack, with about how many packs it takes to pull each one
  - **Your best pulls from this pack**
  - **Every card in this pack**, with the ones you're missing greyed out
- **Booster box opening:** **Box of 10** plays its own show. The box drops in and shakes, glowing harder the better your best card is. Then the lid blasts off, all 10 packs fly out, and each one flips to show its best card, with the rarest saved for last. Tap or press Space to skip. **Instant** speed skips the show.
- **Selling from your collection:** tap **Sell cards** in Collection, then tap cards to pick copies to sell. Only duplicates are shown, and you always keep one of each. Use the search bar to find cards by name. Tap again for more copies, or tap **−** for fewer. **Pick all duplicates** picks every spare copy you can see. Then press **Sell**.
- **Sets:** the Collection tab has a set for every pack, showing how many of its cards you have. Tap a set to see only that pack's cards, or tap **Open this pack**.
- **Links and Back:** each pack page has its own link (`#pack-...`) you can bookmark or share. The browser's Back button returns to all packs.
- **Reveal style:** **One by one** shows a stack you tap through, rarest card last. **All at once** lays every card out face down and flips them in a row. The site remembers your choice.
- **Space bar:** opens a pack, reveals the next card, or opens another of the same pack.
- **Open a box of 10:** the button under each pack opens 10 at once and shows every hit.
- **Card hits:** your Rare-and-better pulls, newest first, under the pack area.
- **View stats:** packs opened, cards pulled, and your pull rate for each rarity.
- **Collection:** your binder, on its own tab.


## Mini games: Wheel Wall
The **Mini games** tab has a wall of 8 prize wheels. Spin any one, or press **Spin the whole wall** to spin them all at once.
- **Lucky wheel:** free once an hour.
- **Bronze, Silver, Gold and Diamond:** coin wheels with bigger prices and bigger jackpots, up to 100,000.
- **Card wheel** and **Hit wheel:** win a random card of the rarity you land on. The Hit wheel gives epic or better.
- **Mystery:** a mix of coins and cards.

To change the prices or prizes, edit `WALL` at the top of `games.js`.


## More mini games
The **Mini games** tab has five games:
- **Wheel Wall:** a wall of 8 prize wheels (see above).
- **Higher or Lower:** 50 coins to play. Every card has a Power from 1 to 100, and rarer cards always have more. Guess whether the next card is higher or lower. Each button shows its chance and what it pays: safe guesses pay a little and risky ones pay up to 20×. Cash out any time.
- **Memory Match:** find the pairs. Easy has 6 pairs and Hard has 10. Fewer moves earns more stars and coins, for up to 10 paid games a day.
- **Card Battle:** pick 3 of your cards and fight a rival team using Attack, Power hit or Guard. Rarer cards are stronger. You get coins for up to 10 wins a day.
- **Scratch Cards:** 200 coins. Scratch 6 spots, and match 3 of the same prize to win it. The top prize is 10,000.

## Packs, cards and collecting
- **God packs:** about 1 in 500 packs makes every card epic or better.
- **Shiny God Packs:** 1 in 10 god packs (about 1 in 5,000 packs) is a Shiny God Pack. Every card is epic or better **and shiny**, and it gets its own rainbow banner. The odds are listed on every pack's page.
- **Shiny cards:** each pack has its own shiny odds, which you set in **Build a pack → ✦ Shiny chance**: None, 1 in 20, 1 in 10, 1 in 5 (the default), 1 in 3, 1 in 2 or every pack. Packs with more shinies cost a bit more. The odds show under every pack and on each pack's page. Shinies get their own big reveal animation. Shiny cards sparkle and sell for 5× more, and you have to sell them on purpose.
- **Shiny collection:** the **✦ Shinies** set in Collection shows every card's shiny version. Ones you've found sparkle and the rest wait to be found. Finding every shiny pays 1,000 coins per card.
- **Rarity effects:** each rarity has its own pull effect. Epic gets sparks, legendary gets lightning, exotic gets rainbow rings, and impossible gets a black hole.
- **Daily free pack:** open any pack for free once a day.
- **Today-only pack:** a new limited pack every day, made from your cards. It has 2.5× luck and a countdown.
- **Bundles:** buy up to 3 different packs at once for 15% off.
- **Card numbers:** every card shows its number in the set, like #004/020.
- **Graded packs:** in **Build a pack**, set **Graded pack → 🏅 Every card graded**. Every card in that pack comes out graded 5–10, and about 30% of cards grade 9 or 10. Graded copies sell for more (up to 10× for a 10). Graded packs cost about 3× a normal pack.
- **Grading:** pay to grade a card from 1 to 10. A graded copy sells for more, up to 10× for a grade 10. Shiny copies have their own **✦ Grade your shiny** button, so a shiny 10 is worth 50× a normal copy.
- **Market prices:** sell prices change every day, from 70% to 150%. The card viewer shows ▲ or ▼.
- **Set rewards:** finish a pack's set to earn 150 coins for each card in it.
- **Binder pages:** in Collection, switch between **Grid** and **Binder**. Binder shows 9-pocket pages you can flip through.








## Single pulls, demo opens and more
- **Single pulls 🎰** (in the menu): pay once to win one card. Each reel lists every card with its exact chance and value. A strip of cards spins, slows down and stops on your prize, then you choose Keep or Sell. Reels are made from your cards automatically: a Starter reel, Rare Rush, a Chase reel and one per card type. Tune them in `reels.js`.
- **Demo open / demo spin:** try any pack or reel for free. You see what you would have got, but nothing is kept.
- **Keep or Sell while revealing:** in one-by-one mode, each card gets ✓ Keep and Sell buttons as it flips.
- **Open several packs:** on a pack's page, use − and + to open 1 to 10 at once.
- **What's in each slot:** a pack's page lists what each slot can give, for example "Cards 1–6: Common or better".
- **Pack list tools:** search, price filter, sort, ☆ favorites and tabs. Packs with a **Group** (set in Build a pack) get their own tab.
- **Card shop:** price range, sort (highest value, lowest price, rarest, name), and a 🛒 cart to buy several cards at once.
- **Welcome pack:** a brand-new player picks 1 of 3 packs to open free.
- **Pull history:** 🕘 on the Open packs page lists every pack and single pull you've opened, with how rare each card was.
- **FREE button:** a glowing **FREE ?** button at the top shows whenever a free pack, box or God Pack is waiting.

## Card Dash 🏃
- A free endless runner in **Mini games → Card Dash**. You play a little card running through a sunset city.
- **Jump:** tap, Space or ↑. Tap again in the air for a double jump.
- **Duck:** swipe down, S or ↓. Ducking in mid-air drops you fast. Press P to pause.
- **Obstacles:** jump spikes and crates, and duck or jump bats. It gets faster the longer you run.
- **Pickups:** coins, 🛡️ sleeves (block one hit) and glowing **?** cards. You keep the cards, up to 5 a day.
- **Earnings:** the coins you grab, plus 1 coin for every 20 m. Change the numbers in `RUN` at the top of `runner.js`.

## Packs built into products
- **Choose the pack inside a product:** every product with packs has a **Packs inside** menu in the Card shop. In the product maker, the same choice is called **Which pack is inside?**
- **When you pick a pack:** the packs are built in. After the box opens, tap **Rip open all N packs!** and every pack opens at once, with a results screen showing all the hits.
- **Free packs (open later):** keeps the old way. The packs go to the top of the Open packs page.
- **Lots of free packs saved up?** On any pack's page, tap **Open all N free packs at once** (up to 70 at a time).

## Promo cards ★
- In **Make cards**, set **Promo → ★ Promo card**. Promo cards wear a gold ★ PROMO stamp and **never come out of packs**. They're also left out of the card shop, prize wheels, the advent calendar and the card show.
- **Getting promos:** the Collector Tin includes a random promo, your own products can include a random promo or a specific one (**★ Promo card** in the product maker), and the codes **PROMOCARD**, **PROMOPACK** and **PROMOPARTY** give promos.
- The Collection has a **★ Promos** set showing every promo card.

## Products (Card shop)
The top of the **Card shop** has **Products** to buy with coins:
- **Sealed products:** Booster Bundle (6 packs, 220), Collector Tin (4 packs + a guaranteed Epic or better card, 400), Elite Box (9 packs + a guaranteed Legendary card + Elite sleeves, 900), Mega Mystery Box (2 boxes of 10 + a 15% God Pack chance, 1,600) and Premium Collection (12 packs + a guaranteed shiny Exotic or better card, 3,500). Free packs and boxes go to the top of the Open packs page.
- **Charms:** Lucky Coin (2× luck for your next 5 packs, 300) and Shiny Charm (2× shiny chance for your next 10 packs, 500).
- **Collector gear:** card sleeves (the back of your cards when you open packs), playmats (behind the pack opening) and binders (Collection → Binder view). Buy one once, then switch between the ones you own any time.
- **Make your own product:** tap **🛠️ Make your own product** to choose a name, icon, color and price, and what's inside: packs, boxes of 10, a guaranteed card (optionally shiny), coins, and a God Pack or Shiny God Pack chance. Your products appear in the shop for every player on this computer, with Edit and Delete.
- **Unboxing:** opening any product plays an animation. The box drops in and shakes, the lid bursts off, and the prizes fly out. Tap to skip.
To change prices or add products, edit the lists at the top of `products.js`.

## Card Show 🎪
The **Card show** tab is a convention hall full of booths. A new show with new stock opens every 6 hours.
- **Rare Finds:** buy cards, and look for **DEAL** tags.
- **Shiny Corner:** buy shiny cards.
- **Graded Slabs:** buy cards that are already graded (7–10).
- **We Buy Cards:** Bea pays 2–3× the normal price for cards on her wanted list (spare copies only).
- **Mystery Repacks:** 300 coins for 3 cards, with at least one rare or better and a 10% shiny chance.
- **Showcase Contest:** the judges score your 5 showcase cards against 3 rivals. 1st place wins 3,000 coins, 2nd 1,500 and 3rd 750. You get one entry per show.
- **The hall:** a show banner, flags, a crowd walking the aisles, cards laid out on each booth's table, and announcements over the speaker.
- **Haggling:** tap **💬 Haggle** on any card for sale. The vendor might knock the price down, or say the price is firm. You get one try per card per show.
- **Offers and trades:** while you're at the show, shoppers walk up to make offers on your table's cards ("Would you take 240?"), and collectors ask to trade one of their cards for one of your spares. Accept or say no thanks.
- **Your Table:** sell your own cards. Only duplicates can go on the table (you always keep one of each), and there's a search bar to find them. Tapping a card opens a **Price your card** step with quick prices (Bargain, Fair, Full price, High, Very high) and how fast it will sell, choose **how many** copies to put out (− / + or **All**), then **Put it on my table**. The table has 10 spots. Shoppers buy often. Put up to 10 spare cards or shinies out and set your own prices. Shoppers walk by and buy them, even while you're away, and cheaper prices sell faster. **Take back** returns a card to your collection.

## Advent calendar 🎄
The **Advent calendar** tab has 24 doors. One unlocks each day from December 1 to 24, and you can still open missed doors later in December. Prizes include coins, cards, shiny cards, free packs, free boxes of 10 and free wheel spins. **Door 24 holds a Christmas God Pack** (every card epic or better) plus 25,000 coins. Free packs, boxes and the God Pack show up as buttons above your packs on the Open packs page. To change the prizes, edit `PRIZES` at the top of `advent.js`.

## Your profile (Rewards tab)
- **Name and avatar:** pick a color and an icon, or use one of your card pictures.
- **Themes:** Midnight, Neon, Ocean, Sunset, Forest and Candy.
- **Showcase:** your 5 favorite cards. Open a card and tap **☆ Add to showcase**.
- **Best pulls ever:** your 10 rarest pulls.
- **Bank:** coins in the bank earn 1% interest a day, up to 1,000,000.
- **Music:** background music, using the **♪ Music** button next to Sound.



## Maker mode and publishing your set
- **Maker mode:** open the site with `?maker` at the end, for example `https://solomj00.github.io/card-pack-game/?maker`. That browser then shows **Make cards** and **Build a pack**. To go back to player view, use `?player`.
- **Publishing:** in maker mode, go to **Build a pack → Share your set with everyone** and press **Make my publish file**. Then turn that file into the live set with `python3 tools/publish.py publish-my-set-....json`. This writes `published.js` and `set/img/`. Commit and push both.
- **Players:** once a set is published, everyone else gets player mode. They open your packs and can collect, trade, play the games and visit the show, but they can't make cards or packs.


## Players on one computer
Several people can play on the same computer. Tap your name at the bottom of the sidebar (or your picture at the top on a phone) to open **Who's playing?**, where you can switch players or **Add player**.
- **Shared by everyone:** the cards, packs and pictures. A pack you build shows up for every player.
- **Separate for each player:** coins, collection, rewards, quests, advent doors, bank, showcase and everything else.
- When there's more than one player, **Who's playing?** pops up each time the game is opened. **Delete a player** removes another player's save. You can't delete the player who's currently playing.


## Reward codes
**Rewards → Got a code? 🎁** lets you type a reward code. Each code works once per player, and codes you redeem show up in **Codes you've used** next to the box, with their prize and date. A link ending in `#code=CODE` redeems it straight away. To add codes, edit `CODES` in `features.js`. `god` and `sgod` give free God Packs and Shiny God Packs, which appear as buttons on the Open packs page.

## Move to another device
Your game is saved in the browser on each device. To move it, for example from your PC to your phone:
1. On the PC, go to **Rewards → Move to another device** and press **Save backup file** (or **Send backup…** on phones). This makes one file with your cards, their pictures and your packs. Coins and rewards stay on each device.
2. Send the file to the other device: email it to yourself, use Google Drive or OneDrive, or AirDrop it.
3. On the other device, open the game and press **Load backup file**. It's in the same place, and also on the Make cards page. Press **Add the cards and packs**. Any cards and packs the device already has are skipped.

## Friends
- **Share picture:** on the results screen, makes a picture of your pull to share or download.
- **Gifts:** in the Trading mart, pick cards and coins and get a gift link. Your friend opens the link to get them. You can take a gift back if your friend hasn't opened it yet.

## Coins
Packs cost coins. New players start with 500.
- **Set your own price:** in **Build a pack → Price per pack**, choose **Set my own** and type any amount. 0 makes the pack free. **Auto** goes back to the calculated price. The builder shows the pack's average value back next to the price, so you can see if it's a good deal.
- **Auto prices** depend on how many cards a pack has, its guaranteed hit and its luck. A basic 5-card pack is 35 coins. Each pack shows its price, and the pack builder shows the price as you design. A box of 10 costs 10% less than 10 packs.
- **Prize wheel:** spin it every 4 hours with the button in the sidebar. Prizes run from 250 up to a 100,000-coin jackpot. Each slice is drawn as big as its chance, so the thin gold jackpot slice really is rare, about 1 in 50 spins.
- **Selling:**
  - **Right after opening:** every card in the results has a **Sell** button, and **Sell all** sells the whole pack.
  - **Booster box:** **Sell everything** sells the whole box.
  - **Collection:** **Sell duplicates** keeps one of each card and sells the extras.
  - Rarer cards sell for more.
- **Not enough coins?** The game tells you how many more you need and offers a wheel spin or selling duplicates, whichever is available.
- **Settings:** edit `COINS` at the bottom of `cards.js` to change the starting coins, wheel prizes and chances, spin timer, prices, box discount and sell values. Set `enabled: false` to make every pack free. A ready-made pack can set its own `price`.
- **Starting over:** **Reset collection** also resets your coins to the starting amount.

## Progress and extras
- **Speed:** **Normal**, **Fast** or **Instant**. Instant skips the reveal and goes straight to the results.
- **Auto-open:** keeps opening a pack for you. Choose 10, 25, 50, 100 or until you stop. It can also stop as soon as you pull a chosen rarity, and it shows a running tally of cards, new finds, hits and coins.
- **Bad-luck protection:** after 10 packs in a row without an Epic or better, the next pack is guaranteed one. The pack picker shows how close you are. Change this in `PITY` in `cards.js`.
- **Pack value:** each pack shows its average value back, meaning what its cards sell for on average.
- **Collection value:** the Collection tab shows what your whole collection is worth.
- **Card inspector:** tap any card in your results, hits or collection to see it big, with a 3D tilt and shine, its value and a **Sell one** button.
- **Copy pull:** copies a summary of your pack to paste to friends.
- **Card shop:** buy any card you're missing. It costs 6 times its sell value.
- **Rewards tab:**
  - **Level and XP:** every pack gives XP, and rarer cards give more. Each level-up pays coins.
  - **Daily streak:** claim a bonus each day you visit. It grows up to 7 days.
  - **Daily quests:** 3 new quests every day, with coin rewards.
  - **Achievements:** 19 of them, each with a coin bounty.
- **Settings:** XP, levels and shop prices live in `PROGRESS` in `cards.js`.

## Trading mart
- **Trader stalls:** four traders sell cards, often ones you're missing, for your spare duplicates or for coins below shop price.
- **Buyers:** Pip and Lady Vex buy specific cards you own for 2 to 3 times their normal sell value.
- **Haggle:** once per deal, you can ask for a better price. About half the time the trader agrees.
- **Fairness meter:** every deal shows what you give and get in coin value, rated **Great deal**, **Fair trade** or **Bad deal for you**.
- **Restocking:** deals change every 4 hours, or you can pay 50 coins to restock early.
- **Trade-up machine:** put in 5 spare cards of one rarity and get 1 random card of the next rarity up. Only extra copies are used. **Trade up all** uses every spare card of that rarity at once and shows all the cards you got. The machine also shows every card you could get.
- **Trade with a friend:**
  1. Pick the cards and coins you give and want. The fairness meter updates as you go.
  2. Press **Make trade code**, then **Share link**. On phones this opens the share menu. Your cards and coins are held until the trade finishes.
  3. Your friend opens the link, and the trade appears in their Trading mart. They press **Accept** and send you the reply link.
  4. You open the reply link and get your cards and coins.
  - You can also copy and paste codes instead of links.
  - You can cancel a waiting offer to get everything back.
  - Each code works only once.
  - Cards you made travel inside the code, pictures and all. Links with pictures are long, so if a message cuts one off, send the code instead.
- **Trade history:** your last 25 trades.
- The settings are at the top of `mart.js`.

## Colours and look
The theme colours are at the bottom of `style.css`, under **THEME**. Change `--accent` to recolour every button and highlight.

## Tune the pack opening
Each rarity in `cards.js` has two extra settings:
- `glow` is the colour the card pulses before it flips. Use `""` for no build-up.
- `hype` sets how big the celebration is: `0` is quiet, `1` adds a chime, `2` adds light rays and confetti, and `3` adds a shake, a screen flash and a big confetti burst.

Cards in a pack are always revealed rarest-last. The **Sound** button in the header turns the sound effects on or off.

## Start over
Click **Reset collection**, or change `saveKey` in `cards.js`. Your progress is saved in your browser.

## Ideas to build next
- Coins: earn them over time and spend them on packs
- Several sets, each with its own `CARDS` list
- A "sell duplicates" button
- A history of your best pulls

## Hosting (GitHub + Vercel)
This repo is connected to Vercel. Every time you push to the `main` branch, your live site updates automatically, usually within a minute.

To change your cards online without installing anything:
1. Open the repo on github.com.
2. To add pictures, open the `images` folder and use **Add file → Upload files**.
3. To edit cards, open `cards.js`, click the pencil icon, make your changes, then click **Commit changes**.
4. Wait about a minute, then refresh your site.
