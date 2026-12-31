"""Loopback-only companion. A local click pairs one website session for up to 12 hours."""
import argparse
import json
import secrets
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pkgutil import get_data
from threading import Lock, Thread

import accounts
from clients import CATALOG, call_subscription, resolve
from debate import NAMES, QUESTION_LIMIT, run, summarize

PORT = 8784
HOST = f"127.0.0.1:{PORT}"
LOCAL = "http://" + HOST
SITE = "https://zichengxu.com"
ROUTES = {"/v2/ready", "/v2/accounts", "/v2/login", "/v2/ask", "/v2/summarize", "/v2/extract", "/v2/status", "/v2/disconnect"}
ASSETS = {"/": ("index.html", "text/html"), "/ui.js": ("ui.js", "text/javascript"), "/style.css": ("style.css", "text/css")}


def selections(data, allowed):
    choices = data.pop("choices", {})
    if not isinstance(choices, dict) or not set(choices).issubset(allowed):
        raise ValueError("请检查模型设置。")
    for provider, choice in choices.items():
        resolve(provider, choice)
    return choices


def invoke(paths, name, prompt, choices):
    if choices and name in choices:
        return call_subscription(paths, name, prompt, choices[name])
    return call_subscription(paths, name, prompt)


class Sessions:
    def __init__(self):
        self.lock = Lock()
        self.data = {}
        self.login = None

    def pair(self, secretary):
        with self.lock:
            if len(self.data) >= 8:
                oldest = next((key for key, s in self.data.items() if s["job"].get("done", True)), None)
                if oldest is None:
                    raise ValueError("请等本机讨论结束。")
                del self.data[oldest]
            key = secrets.token_hex(32)
            self.data[key] = dict(expires=time.monotonic()+43200, secretary=secretary, seq=0, job={})
            return key

    def busy(self):
        return any(not s["job"].get("done", True) for s in self.data.values())

    def ensure_active(self, session):
        if session["expires"] <= time.monotonic() or not any(value is session for value in self.data.values()):
            raise ValueError("连接已断开，请重新连接。")

    def reserve(self, session, seq, stage, retry=False):
        with self.lock:
            self.ensure_active(session)
            if seq != session["seq"] + 1:
                raise ValueError("这次请求已经处理过，请刷新查看。")
            if self.login or self.busy():
                raise ValueError("本机已有登录或讨论正在进行。")
            if retry:
                if "retry" not in session or not session["job"].get("canRetry"):
                    raise ValueError("没有可重新总结的讨论。")
                job = session["job"]
                job.pop("canRetry")
                job.pop("failed")
            else:
                job = {}
            saved = session.pop("retry", None)
            job.update(stage=stage, done=False)
            session.update(seq=seq, job=job)
            return saved

    def extract(self, session, seq, prompt, paths, choices=None):
        # One synchronous response. Never retain the transcript or quotes in /status.
        name = session["secretary"]
        self.reserve(session, seq, "正在提炼短卡")
        try:
            answer = invoke(paths, name, prompt, choices)
            if not isinstance(answer, str) or not answer.strip() or len(answer.encode()) > 512000:
                raise ValueError()
            return answer
        except Exception:
            raise ValueError("秘书没有返回有效短卡。请检查登录和订阅余量，未自动重试。") from None
        finally:
            with self.lock:
                session["job"] = {}

    def start(self, session, seq, question, paths, card=None, choices=None, *, retry=False, participants=tuple(NAMES)):
        saved = self.reserve(session, seq, "秘书正在重新总结" if retry else "正在开始", retry)
        if retry:
            question, card, choices = saved
        if card:
            with self.lock:
                session["job"]["personalized"] = True

        def update(stage, **fields):
            with self.lock:
                job = session["job"]
                if fields.get("failed") and "replies" in job:
                    # Never expose the question, card or retry payload through /status.
                    session["retry"] = (question, card, choices)
                    fields["canRetry"] = True
                job.update(stage=stage, **fields)

        def call(name, prompt):
            return invoke(paths, name, prompt, choices)

        def work():
            try:
                if retry:
                    job = session["job"]
                    summarize(question, session["secretary"], call, update, job["answers"], job["replies"], card)
                else:
                    run(question, session["secretary"], call, update, card, participants)
            except RuntimeError as error:
                update(str(error), done=True, failed=True)
            except Exception:
                update("本机运行中断。", done=True, failed=True)
        Thread(target=work, daemon=True).start()

    def login_at(self, session, name, binary):
        with self.lock:
            self.ensure_active(session)
            if self.login or self.busy():
                raise ValueError("本机已有登录或讨论正在进行。")
            self.login = name
            session["failedLogin"] = None

        def work():
            success = accounts.sign_in(name, binary)
            with self.lock:
                self.login = None
                if not success:
                    session["failedLogin"] = name
        Thread(target=work, daemon=True).start()


def serve(sessions=None, *, client_paths=None, desktop=False):
    sessions = sessions or Sessions()

    port = 8785 if desktop else PORT
    host = f"127.0.0.1:{port}" if desktop else HOST
    local = "http://" + host

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def website(self):
            return self.headers.get("Host") == host and self.headers.get("Origin") == SITE and self.path in ROUTES

        def reply(self, status, value, mime="application/json"):
            body = value if isinstance(value, bytes) else json.dumps(value, ensure_ascii=False).encode()
            self.send_response(status)
            if self.website():
                self.send_header("Access-Control-Allow-Origin", SITE)
                self.send_header("Access-Control-Allow-Methods", "POST")
                self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type")
                self.send_header("Access-Control-Allow-Private-Network", "true")
                self.send_header("Vary", "Origin")
            self.send_header("Content-Type", mime + "; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("Referrer-Policy", "no-referrer")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Content-Security-Policy", "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'")
            self.end_headers()
            self.wfile.write(body)

        def do_OPTIONS(self):
            allowed = self.website() and self.headers.get("Access-Control-Request-Method") == "POST"
            self.reply(200 if allowed else 403, {})

        def do_GET(self):
            if self.headers.get("Host") != host or self.path not in ASSETS:
                return self.reply(404, {})
            name, mime = ASSETS[self.path]
            body = get_data("ui", name)
            if name == "index.html":
                installed = accounts.clients() if client_paths is None else client_paths
                # Only the local consent page sees the available secretary choices.
                for key, label in NAMES.items():
                    if not installed.get(key):
                        body = body.replace(f'<option value="{key}">{label}</option>'.encode(), b'')
            self.reply(200, body, mime)

        def do_POST(self):
            pairing = self.path == "/pair" and self.headers.get("Host") == host and self.headers.get("Origin") == local
            if not pairing and not self.website():
                return self.reply(403, {})
            try:
                length = int(self.headers.get("Content-Length", "0"))
                limit = 256000 if self.path == "/v2/extract" else 32000
                if not 0 < length <= limit or self.headers.get_content_type() != "application/json" or self.headers.get("Transfer-Encoding"):
                    raise ValueError()
                data = json.loads(self.rfile.read(length))
                if not isinstance(data, dict):
                    raise ValueError()
                if self.path == "/v2/ready" and data == {}:
                    # No credentials, process launch, or account checks before pairing.
                    return self.reply(200, {"ready": True})
                if pairing:
                    if set(data) != {"secretary", "includedOnly"} or data["secretary"] not in NAMES or data["includedOnly"] is not True:
                        raise ValueError()
                    if client_paths is not None and not client_paths.get(data["secretary"]):
                        raise ValueError("这位秘书在本机不可用。")
                    return self.reply(200, {"token": sessions.pair(data["secretary"])})
                if self.path == "/v2/ready":
                    raise ValueError()
                auth = self.headers.get("Authorization", "")
                key = auth[7:] if auth.startswith("Bearer ") else ""
                with sessions.lock:
                    s = sessions.data.get(key)
                    if not s or s["expires"] <= time.monotonic():
                        return self.reply(403, {})
                    if self.path == "/v2/disconnect":
                        if not s["job"].get("done", True):
                            raise ValueError("讨论进行中，请稍后再断开。")
                        del sessions.data[key]
                        return self.reply(200, {})
                    if self.path == "/v2/status":
                        return self.reply(200, dict(seq=s["seq"], job=s["job"], secretary=s["secretary"], cardVersion=1, catalog=CATALOG, partialCouncil=True))
                paths = accounts.clients() if client_paths is None else client_paths
                if self.path == "/v2/accounts":
                    # A login may finish while the three probes run. If it was active
                    # at either end, the page must poll once more for a fresh snapshot.
                    with sessions.lock:
                        pending = sessions.login
                    states = accounts.inspect(paths)
                    with sessions.lock:
                        snapshot = dict(states=states, login=pending or sessions.login,
                                        failedLogin=s.get("failedLogin"), secretary=s["secretary"])
                    return self.reply(200, snapshot)
                if self.path == "/v2/login":
                    name = data.get("provider")
                    if set(data) != {"provider"} or name not in NAMES or accounts.check(name, paths[name]) != "signedOut":
                        raise ValueError("请刷新账号状态。")
                    sessions.login_at(s, name, paths[name])
                elif self.path == "/v2/summarize":
                    if set(data) != {"seq"} or type(data["seq"]) is not int:
                        raise ValueError()
                    name = s["secretary"]
                    if accounts.check(name, paths[name]) != "ready":
                        return self.reply(409, {"error": "请检查秘书的订阅登录。"})
                    sessions.start(s, data["seq"], None, paths, retry=True)
                elif self.path == "/v2/extract":
                    choices = selections(data, {s["secretary"]})
                    if set(data) != {"seq", "secretary", "prompt"} or type(data["seq"]) is not int:
                        raise ValueError()
                    name, prompt = s["secretary"], data["prompt"]
                    if data["secretary"] != name or not isinstance(prompt, str) or not prompt.startswith("同一段材料读两遍。"):
                        raise ValueError("提炼请求不匹配。")
                    if len(prompt.encode()) > 120000:
                        raise ValueError("提炼请求太长，请缩短对话。")
                    if accounts.check(name, paths[name]) != "ready":
                        return self.reply(409, {"error": "请检查秘书的订阅登录。"})
                    answer = sessions.extract(s, data["seq"], prompt, paths, choices)
                    return self.reply(200, {"answer": answer})
                elif self.path == "/v2/ask":
                    # Legacy requests always expect three. Never add a newly available
                    # account to the set the visitor saw at submission.
                    participants = data.pop("participants", list(NAMES))
                    if (not isinstance(participants, list) or len(participants) not in (2, 3)
                            or len(set(participants)) != len(participants) or not set(participants) <= set(NAMES)
                            or s["secretary"] not in participants):
                        raise ValueError("请检查参与讨论的账号。")
                    choices = selections(data, participants)
                    if set(data) not in ({"question", "seq"}, {"question", "seq", "card", "secretary"}) or type(data["seq"]) is not int:
                        raise ValueError()
                    question = data["question"]
                    if not isinstance(question, str) or not question.strip() or len(question) > QUESTION_LIMIT:
                        raise ValueError("请填写 1 至 4000 字的问题。")
                    card = data.get("card")
                    if "card" in data and (data["secretary"] != s["secretary"] or not isinstance(card, str)
                                           or not card.strip() or len(card) > 768):
                        raise ValueError("请检查短卡和秘书是否匹配。")
                    if set(accounts.inspect({k: paths[k] for k in participants}).values()) != {"ready"}:
                        return self.reply(409, {"error": "请重新检查参与讨论的账号。"})
                    sessions.start(s, data["seq"], question.strip(), paths, card, choices, participants=participants)
                self.reply(202, {"ok": True})
            except (TypeError, ValueError, RecursionError) as err:
                self.reply(400, {"error": str(err) if type(err) is ValueError and err.args else "请求无效。"})

    return ThreadingHTTPServer(("127.0.0.1", port), Handler)


def main():
    parser = argparse.ArgumentParser(description="RunAWay 问一圈 · 本机连接")
    parser.add_argument('--shortcut', action='store_true', help='Stop after five minutes unpaired or after the last disconnect')
    args = parser.parse_args()
    try:
        sessions = Sessions()
        with serve(sessions) as server:
            print("已就绪。打开 https://zichengxu.com/#ask 连接账号。保持本窗口打开，按 Ctrl+C 退出。", flush=True)
            if not args.shortcut:
                return server.serve_forever()
            server.timeout = 1
            deadline = time.monotonic() + 300
            paired = False
            while True:
                server.handle_request()
                with sessions.lock:
                    live = any(s["expires"] > time.monotonic() for s in sessions.data.values())
                    paired = paired or live
                    if not live and (paired or time.monotonic() >= deadline) and not sessions.busy() and not sessions.login:
                        return
    except KeyboardInterrupt:
        pass
    except OSError as error:
        raise SystemExit("本机连接未能启动：" + str(error))
