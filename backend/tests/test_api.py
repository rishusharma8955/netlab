import os
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))  # makes "app" importable from any folder

os.environ["NETLAB_DB"] = os.path.join(tempfile.mkdtemp(), "test.db")

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402


def client():
    c = TestClient(app)
    c.__enter__()
    return c


def test_health_and_settings():
    c = client()
    assert c.get("/api/health").json()["ok"] is True
    c.put("/api/settings", json={"theme": "dark", "language": "hi"})
    assert c.get("/api/settings").json() == {"theme": "dark", "language": "hi"}


def test_projects_crud():
    c = client()
    p = c.post("/api/projects", json={"name": "Lab A", "data": {"devices": {"a": {}}, "links": []}}).json()
    assert p["devices"] == 1
    assert c.get(f"/api/projects/{p['id']}").json()["data"]["devices"] == {"a": {}}
    c.put(f"/api/projects/{p['id']}", json={"name": "Lab B"})
    d = c.post(f"/api/projects/{p['id']}/duplicate").json()
    assert d["name"] == "Lab B (copy)"
    names = [x["name"] for x in c.get("/api/projects").json()]
    assert "Lab B" in names and "Lab B (copy)" in names
    c.delete(f"/api/projects/{d['id']}")
    assert all(x["id"] != d["id"] for x in c.get("/api/projects").json())


def test_progress_quiz_activity_notes_backup():
    c = client()
    assert c.put("/api/progress/lab/lab01", json={"status": "completed"}).json()["completed_at"]
    c.put("/api/progress/topic/m1-osi", json={"bookmarked": True})
    c.put("/api/progress/trouble/t1", json={"solved": True, "hints_used": 2, "attempt": True})
    prog = c.get("/api/progress").json()
    assert prog["labs"][0]["status"] == "completed"
    assert prog["topics"][0]["bookmarked"] == 1
    assert prog["trouble"][0]["hints_used"] == 2
    a = c.post("/api/quiz-attempts", json={"mode": "topic", "title": "OSI", "total": 4, "correct": 3, "details": [{"topic": "osi", "ok": True}]}).json()
    assert a["percent"] == 75.0
    c.post("/api/activity/heartbeat", json={"minutes": 2})
    act = c.get("/api/activity?days=7").json()
    assert act["total_minutes"] >= 2 and len(act["series"]) == 7
    n = c.post("/api/notes", json={"title": "VLAN cmds", "content": "switchport access vlan 10", "tags": "vlan"}).json()
    assert c.get("/api/notes?q=access").json()[0]["id"] == n["id"]
    backup = c.get("/api/backup").json()
    assert backup["tables"]["notes"][0]["title"] == "VLAN cmds"
    c.post("/api/reset", json={"scope": "all"})
    assert c.get("/api/notes").json() == []
    r = c.post("/api/backup/import", json=backup).json()
    assert r["imported"]["notes"] == 1
    assert c.get("/api/notes").json()[0]["title"] == "VLAN cmds"
    assert c.post("/api/backup/import", json={"foo": 1}).status_code == 400


def _fake_exe(version: str, product: str = "NetLab") -> bytes:
    def s(k, v):
        return k.encode("utf-16-le") + b"\x00\x00" + b"\x00\x00" + v.encode("utf-16-le") + b"\x00\x00"
    return b"MZ" + b"\x00" * 1_200_000 + s("ProductName", product) + s("ProductVersion", version)


def test_desktop_update(tmp_path, monkeypatch):
    import io
    import zipfile

    c = client()
    assert c.get("/api/app/info").json()["desktop"] is False
    assert c.post("/api/app/update", content=b"x").status_code == 400  # browser mode: no in-app update
    exe = tmp_path / "NetLab.exe"
    exe.write_bytes(b"old")
    monkeypatch.setenv("NETLAB_EXE", str(exe))
    assert c.get("/api/app/info").json()["desktop"] is True
    assert c.post("/api/app/update", content=b"hello").status_code == 400
    assert c.post("/api/app/update", content=_fake_exe("9.9.9", "Other")).status_code == 400
    r = c.post("/api/app/update", content=_fake_exe("9.0.0")).json()
    assert r["new"] == "9.0.0" and r["newer"] is True
    assert (tmp_path / "NetLab.new.exe").read_bytes()[:2] == b"MZ"
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr("NetLab.exe", _fake_exe("1.0.0"))
    r = c.post("/api/app/update", content=buf.getvalue()).json()
    assert r["new"] == "1.0.0" and r["newer"] is False


def test_real_exe_version():
    from app.desktop import exe_info

    exe = Path(__file__).resolve().parents[2] / "NetLab.exe"
    if exe.exists():
        assert exe_info(exe.read_bytes())["ProductName"] == "NetLab"


def test_update_script():
    from app.desktop import update_script

    b = update_script(Path("C:/NetLab/NetLab.new.exe"), Path("C:/NetLab/NetLab.exe"))
    assert b"\r\r" not in b and b.count(b"\r\n") == b.count(b"\n")
    assert b"move /y" in b and b"timeout" not in b and b.startswith(b"@echo off")


def test_online_update(tmp_path, monkeypatch):
    """Check / download against a fake GitHub release (no network)."""
    import io
    import json
    import time
    import zipfile

    from app import desktop

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr("NetLab.exe", _fake_exe("99.0.0"))
    zbytes = buf.getvalue()
    release = {
        "tag_name": "v99.0.0",
        "name": "NetLab 99.0.0",
        "body": "- new things",
        "html_url": "https://github.com/x/y/releases/tag/v99.0.0",
        "assets": [{"name": "NetLab-Windows.zip", "browser_download_url": "https://example/zip", "size": len(zbytes)}],
    }

    class Resp(io.BytesIO):
        headers: dict = {}

        def __enter__(self):
            return self

        def __exit__(self, *a):
            return False

    def fake_open(url, timeout=20):
        if "api.github.com" in url:
            return Resp(json.dumps(release).encode())
        r = Resp(zbytes)
        r.headers = {"Content-Length": str(len(zbytes))}
        return r

    monkeypatch.setattr(desktop, "_open", fake_open)
    c = client()
    r = c.get("/api/app/update/check").json()
    assert r["newer"] is True and r["latest"]["version"] == "99.0.0" and r["latest"]["asset"]["name"] == "NetLab-Windows.zip"
    assert c.post("/api/app/update/download").status_code == 400  # browser mode

    exe = tmp_path / "NetLab.exe"
    exe.write_bytes(b"old")
    monkeypatch.setenv("NETLAB_EXE", str(exe))
    c.post("/api/app/update/download")
    for _ in range(50):
        st = c.get("/api/app/update/status").json()
        if st["state"] in ("ready", "error"):
            break
        time.sleep(0.05)
    assert st["state"] == "ready", st
    assert st["result"]["new"] == "99.0.0" and st["result"]["newer"] is True
    assert (tmp_path / "NetLab.new.exe").read_bytes()[:2] == b"MZ"

    # a release without a usable file
    release["assets"] = []
    assert c.post("/api/app/update/download").status_code == 502

    # GitHub not reachable
    import urllib.error

    def offline(url, timeout=20):
        raise urllib.error.URLError("no network")

    monkeypatch.setattr(desktop, "_open", offline)
    r = c.get("/api/app/update/check")
    assert r.status_code == 502 and "internet" in r.json()["detail"]
