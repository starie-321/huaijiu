"""Local web server for the game that tells the browser never to cache its files,
so a `git pull` shows up on the next page load (no hard refresh needed).

Usage: python serve.py [port]   (default 8000, localhost only)
"""
import functools
import http.server
import os
import sys
import threading
import webbrowser


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, must-revalidate")
        self.send_header("Expires", "0")
        super().end_headers()


class GameServer(http.server.ThreadingHTTPServer):
    # Python's server sets SO_REUSEADDR, which on Windows lets a second server share a port that an
    # old one still holds, and the old one may keep answering. Insist on the port being really free.
    allow_reuse_address = sys.platform != "win32"

    def server_bind(self):
        import socket
        if sys.platform == "win32" and hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()


def bind(handler, port: int):
    # An old game server (e.g. a forgotten window from an earlier version) may still hold the port.
    # Never fall back to it: take the next free port so the browser opens THIS folder's game.
    for p in range(port, port + 50):
        try:
            return GameServer(("127.0.0.1", p), handler), p
        except OSError:
            continue
    raise SystemExit(f"No free port between {port} and {port + 49}. Close other game servers and retry.")


def main() -> None:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    port = int(args[0]) if args else 8000
    root = os.path.dirname(os.path.abspath(__file__))
    handler = functools.partial(NoCacheHandler, directory=root)
    httpd, port = bind(handler, port)
    with httpd:
        url = f"http://localhost:{port}/"
        print(f"Serving the game from {root}")
        print(f"Open {url}  (keep this window open; Ctrl+C or close it to stop)")
        if "--no-browser" not in sys.argv:
            threading.Timer(0.8, lambda: webbrowser.open(url)).start()
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
