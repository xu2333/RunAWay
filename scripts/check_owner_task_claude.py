"""Exercise installed Claude Code locally with canned replies and a disposable study."""
import json
import os
import shutil
import subprocess
import threading
from functools import partial
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from uuid import uuid4

SCRIPTS = Path(__file__).resolve().parent
RULE = "violet fixture rule 742"
OUTPUT = "fixture canned local delivery"


class LocalMessages(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_POST(self):
        if not self.path.startswith("/v1/messages"):
            self.send_error(404)
            return
        request = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        self.server.card_seen.append(RULE in json.dumps(request, ensure_ascii=False))
        message = dict(id="msg_fixture", type="message", role="assistant", model=request["model"],
                       content=[], stop_reason=None, stop_sequence=None, usage=dict(input_tokens=1, output_tokens=0))
        if request.get("stream"):
            chunks = [
                ("message_start", dict(message=message)),
                ("content_block_start", dict(index=0, content_block=dict(type="text", text=""))),
                ("content_block_delta", dict(index=0, delta=dict(type="text_delta", text=OUTPUT))),
                ("content_block_stop", dict(index=0)),
                ("message_delta", dict(delta=dict(stop_reason="end_turn", stop_sequence=None),
                                       usage=dict(output_tokens=5))),
                ("message_stop", {}),
            ]
            data = "".join("event: " + name + "\ndata: " + json.dumps(dict(type=name, **fields)) + "\n\n"
                           for name, fields in chunks).encode()
            mime = "text/event-stream"
        else:
            message.update(content=[dict(type="text", text=OUTPUT)], stop_reason="end_turn")
            data = json.dumps(message).encode()
            mime = "application/json"
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


def verify(folder, server):
    project = folder / "project"
    project.mkdir()
    client = folder / ".claude"
    client.mkdir()
    plan, book, config = [folder / filename for filename in ("plan.json", "book.json", "intake.json")]
    plan.write_text(json.dumps(dict(version=1, protocol="owner-task-20-v1", frozen_at="2026-01-01T00:00:00Z",
                                    nonce="3" * 64, arms=["card", "no_card"] * 10,
                                    rules=[dict(id="r", text=RULE, source="fixture")], card=RULE)))
    config.write_text(json.dumps(dict(book=str(book), marker="入组：", projects=[],
                                      rubric={"r": [dict(pattern="fixture", value="context")]})))
    proxy = "http://127.0.0.1:9"
    env = dict(PATH=os.environ["PATH"], HOME=str(folder), CLAUDE_CONFIG_DIR=str(client), NO_COLOR="1",
               ANTHROPIC_API_KEY="local-fake-test", ANTHROPIC_BASE_URL=f"http://127.0.0.1:{server.server_port}",
               CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC="1", DISABLE_AUTOUPDATER="1",
               NO_PROXY="localhost,127.0.0.1", HTTPS_PROXY=proxy, HTTP_PROXY=proxy, ALL_PROXY=proxy)
    run = partial(subprocess.run, env=env, cwd=project, text=True, capture_output=True, check=True, timeout=60)
    run(["node", SCRIPTS / "owner_task_ledger.mjs", "init", book, plan])
    run(["node", SCRIPTS / "owner_task_install.mjs", "enable", config, "claude"])
    binary = shutil.which("claude")
    if not binary:
        raise RuntimeError("Install Claude Code to run the local client check")

    def submit(session, text, resume=False):
        result = run([binary, "-p", text, "--resume" if resume else "--session-id", session,
                      "--model", "sonnet", "--tools", "", "--strict-mcp-config", "--setting-sources", "user"])
        if result.stdout.strip() != OUTPUT:
            raise RuntimeError("Expected a canned delivery from the loopback endpoint")

    for arm in ("card", "no_card"):
        server.card_seen.clear()
        session = str(uuid4())
        submit(session, "入组：write a fixture")
        if server.card_seen != [arm == "card"]:
            raise RuntimeError(f"Unexpected {arm} first-turn model input")
        if arm == "card":
            submit(session, "Fixture correction: use the second label", resume=True)
            submit(session, "Fixture accepted", resume=True)
            receipts = list((folder / "project-intake").glob("*.json"))
            turns = json.loads(receipts[0].read_text())["messages"]
            if [m["kind"] for m in turns] != ["assistant", "user", "assistant", "user", "assistant"]:
                raise RuntimeError("Missing or reordered native receipts")
            if turns[0]["text"] != OUTPUT or turns[1]["text"] != "Fixture correction: use the second label":
                raise RuntimeError("Incorrect receipt text")
            # Script the owner's judgments for this fixture, using the same private reviewer as the live book.
            run(["node", "--input-type=module", "-e", """
                const {review}=await import(process.argv[1]);
                const choices=['1','no','The fixture did not apply the rule','correction','r','acceptance'];
                await review(process.argv[2],1,async()=>choices.shift(),()=>{});
                if(choices.length)throw Error('Incomplete review');
            """, (SCRIPTS / "owner_task_review.mjs").as_uri(), book])
    result = json.loads(run(["node", SCRIPTS / "owner_task_ledger.mjs", "summary", book]).stdout)
    if result["arms"]["card"]["corrections"] != 1 or result["arms"]["no_card"]["corrections"] is not None:
        raise RuntimeError("Incorrect closed or pending count")
    print("Two fresh native sessions. Card at local endpoint 1/1 vs 0/1. "
          "Reviewed fixture: one correction. Unreviewed control: pending.")


if __name__ == "__main__":
    with TemporaryDirectory(prefix="rw-claude-loopback-") as tmp, ThreadingHTTPServer(
            ("127.0.0.1", 0), LocalMessages) as endpoint:
        endpoint.card_seen = []
        threading.Thread(target=endpoint.serve_forever, daemon=True).start()
        try:
            verify(Path(tmp), endpoint)
        finally:
            endpoint.shutdown()
