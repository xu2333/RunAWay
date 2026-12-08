"""Loopback-only, in-memory desktop companion. Requires Python 3.9+."""
import argparse
import json
import os
import re
import shutil
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pkgutil import get_data
from threading import Lock, Thread

from clients import call_subscription
from debate import NAMES, QUESTION_LIMIT, run

PORT = 8784
HOST = f"127.0.0.1:{PORT}"
ASSETS = {"/": ("index.html", "text/html"), "/ui.js": ("ui.js", "text/javascript"), "/style.css": ("style.css", "text/css")}


def clients():
    return {key: shutil.which(value) for key, value in
            {"codex": "codex", "claude": "claude", "antigravity": os.getenv("RUNAWAY_AGY", "agy")}.items()}


class Jobs:
    def __init__(self):
        self.lock = Lock()
        self.data = {}

    def start(self, token, question, secretary, invoke):
        with self.lock:
            if token in self.data:
                return
            if any(not job["done"] for job in self.data.values()):
                raise ValueError("本机已有讨论在运行，请等它结束。")
            if len(self.data) >= 8:
                del self.data[next(iter(self.data))]
            self.data[token] = {"stage": "正在开始", "done": False}

        def update(stage, **fields):
            with self.lock:
                self.data[token].update(stage=stage, **fields)

        def work():
            try:
                run(question, secretary, invoke, update)
            except RuntimeError as error:
                update(str(error), done=True, failed=True)
            except Exception:
                update("本机运行中断。", done=True, failed=True)

        Thread(target=work, daemon=True).start()


def serve(invoke=None, missing=None):
    jobs = Jobs()
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def reply(self, status, value, mime="application/json"):
            body = value if isinstance(value, bytes) else json.dumps(value, ensure_ascii=False).encode()
            self.send_response(status)
            self.send_header("Content-Type", mime + "; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("Referrer-Policy", "no-referrer")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Content-Security-Policy", "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'")
            self.end_headers()
            self.wfile.write(body)

        def token(self):
            value = self.headers.get("Authorization", "")
            return value[7:] if re.fullmatch(r"Bearer [a-f0-9]{32}", value) else None

        def do_GET(self):
            if self.headers.get("Host") != HOST:
                return self.reply(403, {})
            if self.path in ASSETS:
                name, mime = ASSETS[self.path]
                return self.reply(200, get_data("ui", name), mime)
            if self.path == "/status" and self.token():
                with jobs.lock:
                    job = jobs.data.get(self.token())
                    result = dict(job) if job else {}
                return self.reply(200 if job else 404, result)
            self.reply(404, {})

        def do_POST(self):
            if self.path != "/ask" or self.headers.get("Host") != HOST or self.headers.get("Origin") != "http://" + HOST or not self.token():
                return self.reply(403, {})
            try:
                length = int(self.headers.get("Content-Length", "0"))
                if not 0 < length <= 32000 or self.headers.get_content_type() != "application/json" or self.headers.get("Transfer-Encoding"):
                    raise ValueError()
                data = json.loads(self.rfile.read(length))
                if not isinstance(data, dict) or set(data) != {"question","secretary"}:
                    raise ValueError()
                question, secretary = data["question"], data["secretary"]
                if not isinstance(question,str) or not question.strip() or len(question) > QUESTION_LIMIT or secretary not in NAMES:
                    raise ValueError()
            except (TypeError, ValueError):
                return self.reply(400, {"error": "请填写 1 至 4000 字的问题，并选择秘书。"})
            paths = clients()
            absent = missing if missing is not None else [name for name, binary in paths.items() if not binary]
            if absent:
                return self.reply(409, {"error": "本机找不到 " + "、".join(absent) + "。请安装并登录对应 CLI，让终端能运行 codex、claude 和 agy，再重试。"})
            try:
                jobs.start(self.token(), question.strip(), secretary, invoke or (lambda name, text: call_subscription(paths, name, text)))
            except ValueError as error:
                return self.reply(409, {"error": str(error)})
            self.reply(202, {"started": True})

    return ThreadingHTTPServer(("127.0.0.1", PORT), Handler)


def main():
    parser = argparse.ArgumentParser(description="RunAWay 问一圈 · 本机讨论助手")
    parser.parse_args()
    try:
        with serve() as server:
            print("已就绪。请在 https://zichengxu.com/#ask 输入问题。保持本窗口打开，按 Ctrl+C 退出。", flush=True)
            server.serve_forever()
    except KeyboardInterrupt:
        pass
    except OSError as error:
        raise SystemExit("本机助手未能启动：" + str(error))
