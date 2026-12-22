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
2. **Orders** appear as tickets along the top. Click one. The **Prep station** on the right switches to it.
3. Build the drink one step at a time, picking what the ticket says:

   | Order says | Pick |
   |---|---|
   | **Kopi** / **Teh** / **Milo** / **Yuan Yang** | the base |
   | **-O** / **-C** (nothing = condensed milk) | milk: none / evaporated |
   | **siew dai** / **ga dai** / **kosong** | sugar: less / more / none |
   | **peng** | iced |

   e.g. **Kopi-C siew dai peng** = Kopi, -C, Siew dai, Peng. On days 1–3 the right choice has a dashed green outline
   (turn **Hints** on or off any time). Then press **Serve**, and Ah Boy carries it to the table.
4. **Kaya toast:** put bread on the grill and take it off when golden brown, spread kaya, serve.
   **Soft eggs:** crack them, take them out when the timer ring turns green, add soy sauce, serve.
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
| 1–4 | choose at the prep station |
| Enter | serve |
| Backspace | pour away / bin it |
| D / T / E | drinks / toast / eggs |
| C | clear a dirty table |
| L | lingo cheat-sheet |
| P / Esc | pause |
| M | mute |
| Mouse drag | turn the view |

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
