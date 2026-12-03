"""Serve a fictional rehearsal or an explicitly approved comparison on loopback."""
import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

from pilot import ADVISERS, CASE, HERE, MODELS, compare, digest, run_approved

REHEARSAL = {
    "direct": "第一批照旧印，第二批沿用同一码。请后台在第二批入场时切换导览。",
    "claude": "两批沿用现有码，11:30 切换到第二批导览，最省印务改动。",
    "antigravity": "第一批的开放承诺到 11:45，与第二批重叠 15 分钟。给第二批另做一枚码，印样实扫。",
    "combined": "第一批照原样印，原码保留第一份导览；给第二批换独立码，实扫后再印。11:30 至 11:45 两批同时要用，后台让两份导览并行开放。",
}


def public_result(folder, mode):
    closure = json.loads((folder / "closure.json").read_text(encoding="utf-8"))
    if closure["digest"] != digest() or closure["returned"] != 4:
        raise ValueError("本轮已关闭，未得到完整可比的两份答复。")
    def read(name):
        return json.loads((folder / name).read_text(encoding="utf-8"))
    return {"mode": mode, "answers": read("blind.private.json"), "order": read("mapping.private.json"),
            "opinions": [read(slot + ".answer.json") for slot in ADVISERS]}


def rehearsal():
    def scripted(provider, prompt):
        if provider == "codex":
            return REHEARSAL["combined" if "其他意见（独立生成" in prompt else "direct"]
        return REHEARSAL[provider]
    with TemporaryDirectory() as tmp:
        folder = Path(tmp) / "execution"
        compare(folder, scripted)
        return public_result(folder, "rehearsal")


def handler(state, live):
    class Page(BaseHTTPRequestHandler):
        def reply(self, status, mime, body):
            self.send_response(status)
            self.send_header("Content-Type", mime)
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Security-Policy", "default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'")
            self.end_headers()
            self.wfile.write(body)

        def do_GET(self):
            assets = {"/": ("index.html", "text/html"), "/app.js": ("app.js", "text/javascript"),
                      "/style.css": ("style.css", "text/css")}
            if self.path in assets:
                name, mime = assets[self.path]
                self.reply(200, mime + "; charset=utf-8", (HERE / name).read_bytes())
            elif self.path == "/config":
                self.reply(200, "application/json", json.dumps(dict(**CASE, models=MODELS, live=live)).encode())
            else:
                self.send_error(404)

        def do_POST(self):
            origin = "http://127.0.0.1:" + str(self.server.server_port)
            if self.path != "/ask" or self.headers.get("Origin") != origin or self.headers.get("Host") != origin[7:]:
                self.send_error(403)
                return
            if self.headers.get("Content-Length", "0") != "0" or self.headers.get("Transfer-Encoding"):
                self.send_error(400)
                return
            try:
                if not live:
                    data = rehearsal()
                else:
                    folder = state / "execution"
                    if not folder.exists():
                        run_approved(state)
                    if not (folder / "closure.json").exists():
                        raise ValueError("本轮已有执行记录，请等它结束后再读取。")
                    data = public_result(folder, "subscription")
                self.reply(200, "application/json", json.dumps(data).encode())
            except (OSError, RuntimeError, ValueError, SystemExit, subprocess.SubprocessError) as exc:
                message = str(exc) if isinstance(exc, ValueError) else "当前无法比较。请查看本机授权、客户端与本轮执行记录。"
                self.reply(409, "application/json", json.dumps({"error": message}).encode())
    return Page


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8774)
    parser.add_argument("--state", type=Path, default=HERE / ".runaway")
    parser.add_argument("--subscription", action="store_true")
    args = parser.parse_args()
    with ThreadingHTTPServer(("127.0.0.1", args.port), handler(args.state, args.subscription)) as server:
        print(f'http://127.0.0.1:{server.server_port}/', flush=True)
        server.serve_forever()
