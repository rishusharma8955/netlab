"""NetLab.exe launcher (Windows desktop app).

Built with PyInstaller into one NetLab.exe that contains Python, the backend
and the built user interface. Double-click it: the local server starts inside
the app and NetLab opens in its own window (Microsoft Edge WebView2, which is
part of Windows 10/11). Your data is kept next to the EXE in NetLab-data\\.

If WebView2 is missing, NetLab opens in the default browser instead.
"""
from __future__ import annotations

import os
import socket
import sys
import threading
import time
import traceback
import urllib.request
import webbrowser
from pathlib import Path

TITLE = "NetLab - CCNA Practice & Simulation"
FROZEN = getattr(sys, "frozen", False)


def exe_dir() -> Path:
    return Path(sys.executable).resolve().parent if FROZEN else Path(__file__).resolve().parent


def resource_dir() -> Path:
    # inside the EXE PyInstaller unpacks bundled files to sys._MEIPASS
    return Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent.parent))


def data_dir() -> Path:
    for d in (exe_dir() / "NetLab-data", Path(os.environ.get("LOCALAPPDATA", Path.home())) / "NetLab"):
        try:
            d.mkdir(parents=True, exist_ok=True)
            probe = d / ".write-test"
            probe.write_text("ok")
            probe.unlink()
            return d
        except OSError:
            continue
    raise SystemExit("NetLab cannot find a folder where it may save data.")


def message(text: str, ask: bool = False) -> bool:
    """Native Windows message box (there is no console window)."""
    if os.name == "nt":
        import ctypes

        flags = (0x1 if ask else 0x0) | 0x40  # OKCANCEL / OK + information icon
        return ctypes.windll.user32.MessageBoxW(None, text, TITLE, flags) == 1
    print(text)
    return True


def is_netlab(port: int) -> bool:
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/health", timeout=1.5) as r:
            return b'"ok"' in r.read()
    except Exception:
        return False


def port_free(port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        try:
            s.bind(("127.0.0.1", port))
            return True
        except OSError:
            return False


def open_window(url: str, data: Path) -> bool:
    """Show NetLab in its own window. Returns False if WebView2 is not available."""
    if os.environ.get("NETLAB_NO_WINDOW"):  # set NETLAB_NO_WINDOW=1 to use the browser instead
        return False
    try:
        import webview

        webview.settings["ALLOW_DOWNLOADS"] = True  # topology / notes / backup exports
        webview.settings["OPEN_EXTERNAL_LINKS_IN_BROWSER"] = True
        webview.create_window(TITLE, url, width=1440, height=900, min_size=(1000, 640), maximized=True, text_select=True)
        webview.start(gui="edgechromium", private_mode=False, storage_path=str(data / "webview"))
        return True
    except Exception:
        traceback.print_exc()
        return False


def main() -> None:
    data = data_dir()
    if sys.stdout is None or sys.stderr is None:  # windowed EXE: keep a log instead of a console
        log = open(data / "netlab.log", "a", encoding="utf-8", buffering=1)
        sys.stdout = sys.stderr = log
    print(f"\n--- NetLab start {time.strftime('%Y-%m-%d %H:%M:%S')}")
    for left in ("NetLab-update.bat", "NetLab.new.exe"):  # leftovers of a finished update
        try:
            (exe_dir() / left).unlink(missing_ok=True)
        except OSError:
            pass

    port = int(os.environ.get("NETLAB_PORT", "8000"))
    if is_netlab(port):  # already running: just open another window on it
        url = f"http://127.0.0.1:{port}"
        if not open_window(url, data):
            webbrowser.open(url)
        return
    if not port_free(port):
        port = next((p for p in range(8001, 8100) if port_free(p)), port)

    res = resource_dir()
    os.environ.setdefault("NETLAB_DB", str(data / "netlab.db"))
    os.environ["NETLAB_DIST"] = str(res / "frontend" / "dist")
    if FROZEN:
        os.environ["NETLAB_EXE"] = str(Path(sys.executable).resolve())
    sys.path.insert(0, str(res / "backend"))

    from app.main import app  # noqa: E402  (after the environment is set)
    import uvicorn  # noqa: E402

    server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=port, log_level="warning"))
    t = threading.Thread(target=server.run, daemon=True)
    t.start()
    for _ in range(150):
        if is_netlab(port):
            break
        if not t.is_alive():
            message("NetLab could not start its local server. See NetLab-data\\netlab.log.")
            return
        time.sleep(0.1)

    url = f"http://127.0.0.1:{port}"
    print(f"NetLab running at {url}, data {os.environ['NETLAB_DB']}")
    if os.environ.get("NETLAB_HEADLESS"):  # automated build checks: serve only, until the process is stopped
        t.join()
        return
    if not open_window(url, data):
        # no WebView2: use the browser; this box keeps NetLab running until OK is clicked
        webbrowser.open(url)
        message(
            "NetLab is open in your web browser (the Microsoft Edge WebView2 runtime needed for the app window was not found).\n\n"
            "Keep this box open while you practise. Click OK to stop NetLab."
        )
    server.should_exit = True
    t.join(timeout=3)


if __name__ == "__main__":
    try:
        main()
    except SystemExit:
        raise
    except Exception:
        traceback.print_exc()
        message("NetLab stopped because of an error:\n\n" + traceback.format_exc()[-1500:])
