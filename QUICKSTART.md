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
2. **Orders** appear as tickets along the top. Click one.
3. In the **Drinks counter**, pick what the ticket says:

   | Order says | Pick |
   |---|---|
   | **Kopi** / **Teh** / **Milo** / **Yuan Yang** | the base |
   | **-O** / **-C** (nothing = condensed milk) | milk: none / evaporated |
   | **siew dai** / **ga dai** / **kosong** | sugar: less / more / none |
   | **peng** | iced |

   e.g. **Kopi-C siew dai peng** = Kopi, -C, Siew dai, Peng.
4. **Hold Pour** (or hold **Space**) and let go when the fill reaches the green band.
5. **Kaya toast / Soft eggs:** click once to start cooking, and again near the marker to serve.
6. **Dirty tables** stop new customers sitting down. Click a table in the shop (or press **C**) to clear it.

The lingo cheat-sheet stays on screen for your first three days (press **L** to show or hide it).

## 3. After closing

The **ledger** shows the day's takings. Use the tabs before opening tomorrow:
- **Stock**: buy ingredients. Ice melts overnight and some bread goes stale.
- **Prices**: higher prices earn more but make customers less happy.
- **Upgrades**: tables, a second kettle, a radio and more.
- **Staff**: hire helpers to clear tables.
- **Stalls**: choose the hawker stalls that rent space from you.

Reach **5 stars** to win **Kopitiam of the Year**. Short of money? The Ah Long lends a little, at 10% interest. There's no game over.

## Controls

| Key | Action |
|---|---|
| Space | hold to pour |
| C | clear a dirty table |
| L | lingo cheat-sheet |
| P / Esc | pause |
| M | mute |
| Mouse drag / wheel | turn / zoom the view |

The game saves itself in your browser. Choose **Continue** to carry on, even from the middle of a day.

## Trouble?

- **"Could not start the kopitiam … check your internet connection"**: the game downloads its engine (Pyodide) and 3D library the first time. Check your connection, then click **Retry**.
- **"Address already in use"**: another program is using port 8000. Run `./start.sh 8080` (or `start.bat 8080`) and open http://localhost:8080/.
- **Slow or choppy?** The game lowers its graphics quality automatically on slower computers. Closing other browser tabs helps too.
