# Quick start: Huai Jiu Kopitiam 懷舊咖啡店

You are the towkay of a 1960s Singapore kopitiam. Make the drinks customers order, keep the tables clean, and grow your shop.

## 1. Start the game

You need **Python 3** (free from [python.org](https://www.python.org/downloads/)), a modern browser (Chrome, Edge, Firefox or Safari) and an internet connection the first time.

| Your computer | What to do |
|---|---|
| **Windows** | Double-click `start.bat` |
| **Mac / Linux** | Open a terminal in this folder and run `./start.sh` |

Your browser opens the game at http://localhost:8000/. Keep the small server window open while you play.

> Opening `index.html` directly from your files doesn't work: the game needs the local server.

Manual alternative: run `python3 -m http.server 8000` in this folder, then open http://localhost:8000/.

## 2. Your first day

1. Click **New game**, then **Open shop**. Click anywhere to turn on the music.
2. You stand behind the counter, looking out at the shop. **Orders** appear as tickets along the top.
   Click one to make it next.
3. Make the drink like a real kopitiam uncle:
   - **Hold** a pot or can on the counter: it lifts over the cup and pours. Let go to stop.
     Milk first (condensed **SUSU** can, or evaporated **CARNATION** can), then kopi, teh or Milo up to the
     **red line** in the cup (the gauge under the counter turns green when it's right; overfilling spills).
   - Tap the **sugar** jar once per spoon, and the **ice** box for peng.
   - Ring the **bell** to serve. Ah Boy carries it to the table. Made a mistake? Tap the **sink** to pour it away.

   | Order says | Do |
   |---|---|
   | **Kopi** / **Teh** / **Milo** / **Yuan Yang** | pour coffee / tea / Milo / half coffee, half tea |
   | (nothing) / **-C** / **-O** | condensed milk / evaporated milk / no milk |
   | **kosong** / **siew dai** / (nothing) / **ga dai** | 0 / 1 / 2 / 3 spoons of sugar |
   | **peng** | add ice |

   On days 1–3 the labels of what the selected order still needs glow green (turn **Hints** on or off any time).
4. **Kaya toast:** tap the grill to put bread on, tap again when it's golden brown, tap for kaya, tap to serve.
   **Soft eggs:** tap the pot to boil, tap at 5–7 seconds to take them out, tap for soy sauce, tap to serve.
5. Customers also order from the hawker stalls. The hawker cooks and delivers; you earn a cut.
6. **Dirty tables** stop new customers sitting down. Click a table in the shop (or press **C**) to clear it.

The lingo cheat-sheet stays on screen for your first three days (press **L** to show or hide it).

## 3. After closing

The **ledger** shows the day's takings. Use the tabs before opening tomorrow:
- **Stock**: buy ingredients. Ice melts overnight and some bread goes stale.
- **Prices**: higher prices earn more but make customers less happy.
- **Upgrades**: tables, a second kettle, a radio and more.
- **Staff**: hire waiters to clear tables and carry orders.
- **Stalls**: choose the hawker stalls that rent space from you.

Reach **5 stars** to win **Kopitiam of the Year**. Short of money? The Ah Long lends a little, at 10% interest. There's no game over.

## Controls

| Key | Action |
|---|---|
| Hold mouse on a pot or can | pour into the cup |
| Hold 1 / 2 / 3 / 4 / 5 | pour kopi / teh / Milo / condensed milk / evaporated milk |
| S / I | a spoon of sugar / ice |
| Enter | ring the bell (serve the drink) |
| Backspace | pour the cup away |
| T / E / K | next step for toast / eggs / mooncake |
| V | counter view / whole-shop view |
| C | clear a dirty table |
| L | lingo cheat-sheet |
| P / Esc | pause |
| M | mute |

The game saves itself in your browser. Choose **Continue** to carry on, even from the middle of a day.

## Updating the game

Download the **whole game**, not only `start.bat`: the game is the `js`, `css` and `engine` folders
next to it. Easiest: https://github.com/starie-321/huaijiu/archive/refs/heads/main.zip, unzip it to a
new folder, and double-click `start.bat` inside that folder. The title screen shows the version.

If you cloned with git, stop the server (close its window or press Ctrl+C), then in the game folder:

```bash
git pull
```

Start it again with `start.bat` / `./start.sh`. The server tells your browser not to cache the game,
so the new version loads straight away. If you still see the old screen (for example you started
the server some other way), press **Ctrl+Shift+R** (Mac: **Cmd+Shift+R**) to force a fresh load.

## Trouble?

- **"Could not start the kopitiam … check your internet connection"**: the game downloads its engine (Pyodide) and 3D library the first time. Check your connection, then click **Retry**.
- **"Address already in use"**: another program is using port 8000. Run `./start.sh 8080` (or `start.bat 8080`) and open http://localhost:8080/.
- **Slow or choppy?** The game lowers its graphics quality automatically on slower computers. Closing other browser tabs helps too.
