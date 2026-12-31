"""RunAWay Mac helper. No commands or arguments are accepted from websites."""
from pathlib import Path
import platform
import queue
import threading

import AppKit as ui
import objc
import provision
import server

SITE = "https://zichengxu.com/runaway/ask.html?mac=1"
ROOT = Path.home() / "Library/Application Support/RunAWay/clients"


class App(ui.NSObject):
    def applicationDidFinishLaunching_(self, notification):
        self.events = queue.Queue()
        self.window = w = ui.NSWindow.alloc().initWithContentRect_styleMask_backing_defer_(
            ((0, 0), (480, 248)), ui.NSWindowStyleMaskTitled | ui.NSWindowStyleMaskClosable,
            ui.NSBackingStoreBuffered, False)
        w.setTitle_("RunAWay")
        w.setReleasedWhenClosed_(False)
        w.center()
        self.title = ui.NSTextField.labelWithString_("连接你自己的订阅")
        self.title.setFont_(ui.NSFont.boldSystemFontOfSize_(22))
        self.title.setFrame_(((26, 186), (426, 36)))
        self.detail = ui.NSTextField.wrappingLabelWithString_("")
        self.detail.setFrame_(((26, 72), (426, 104)))
        self.detail.setFont_(ui.NSFont.systemFontOfSize_(14))
        self.button = ui.NSButton.buttonWithTitle_target_action_("下载并继续", self, "proceed:")
        self.button.setFrame_(((284, 18), (176, 40)))
        self.progress = ui.NSProgressIndicator.alloc().initWithFrame_(((26, 30), (235, 16)))
        self.progress.setIndeterminate_(True)
        self.progress.setHidden_(True)
        for view in (self.title, self.detail, self.button, self.progress):
            w.contentView().addSubview_(view)
        self.detail.setStringValue_("将从官方来源下载 Codex、Claude Code 和 Antigravity，请预留 1.5 GB 可用空间。只在此 Mac 使用，不改动现有安装。\n\n登录由各家客户端完成。安装不会提问或使用模型额度。")
        self.ready = False
        w.makeKeyAndOrderFront_(None)
        ui.NSApplication.sharedApplication().activateIgnoringOtherApps_(True)
        self.timer = ui.NSTimer.scheduledTimerWithTimeInterval_target_selector_userInfo_repeats_(
            0.15, self, "tick:", None, True)
        if all(provision.location(ROOT, c).is_file() for c in provision.manifest(platform.machine()).values()):
            self.proceed_(None)

    def applicationShouldTerminateAfterLastWindowClosed_(self, app):
        return True

    def proceed_(self, sender):
        if self.ready:
            workspace = ui.NSWorkspace.sharedWorkspace()
            chrome = workspace.URLForApplicationWithBundleIdentifier_("com.google.Chrome")
            url = ui.NSURL.URLWithString_(SITE)
            if chrome:
                workspace.openURLs_withApplicationAtURL_configuration_completionHandler_(
                    [url], chrome, ui.NSWorkspaceOpenConfiguration.configuration(), None)
            else:
                workspace.openURL_(url)
            return
        self.button.setEnabled_(False)
        self.progress.setHidden_(False)
        self.progress.startAnimation_(None)
        self.title.setStringValue_("正在准备本机助手")
        self.detail.setStringValue_("首次下载需要几分钟。后续启动会复用已验证的客户端。")
        threading.Thread(target=self.prepare, daemon=True).start()

    @objc.python_method
    def prepare(self):
        current = "正在准备"
        def report(message):
            nonlocal current
            current = message
            self.events.put(("progress", message))
        try:
            paths = provision.prepare(ROOT, report)
        except Exception:
            self.events.put(("error", current + "时未能完成下载或签名检查。请检查网络和磁盘空间，然后重试。未启动连接。"))
            return
        try:
            with server.serve(client_paths=paths, desktop=True) as http:
                self.events.put(("ready", "点「打开问一圈」，在官网连接这台电脑。已登录的账号会自动跳过。\n\n使用时请保持此窗口打开。关闭窗口会断开网页连接。"))
                http.serve_forever()
        except OSError:
            self.events.put(("error", "本机连接端口不可用。请检查是否已有 RunAWay 助手在运行。"))

    def tick_(self, timer):
        while not self.events.empty():
            kind, message = self.events.get_nowait()
            if kind == "progress":
                self.title.setStringValue_(message)
                continue
            self.ready = kind == "ready"
            self.progress.stopAnimation_(None)
            self.progress.setHidden_(True)
            self.title.setStringValue_("助手已就绪" if self.ready else "还没连接")
            self.detail.setStringValue_(message)
            self.button.setTitle_("打开问一圈" if self.ready else "重试")
            self.button.setEnabled_(True)


if __name__ == "__main__":
    app = ui.NSApplication.sharedApplication()
    app.setActivationPolicy_(ui.NSApplicationActivationPolicyRegular)
    delegate = App.alloc().init()
    app.setDelegate_(delegate)
    app.run()
