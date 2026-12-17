# server.py
# Server trung gian: nhận request từ web → ghi file → game Lua đọc
# Cài: pip install flask flask-cors

from flask import Flask, request, jsonify
from flask_cors import CORS
import json, time, uuid, os

app = Flask(__name__)
CORS(app)

CMD_FILE = "/storage/emulated/0/自动迷你lua/huy_api_cmd.json"
RES_FILE = "/storage/emulated/0/自动迷你lua/huy_api_res.json"

os.makedirs(os.path.dirname(CMD_FILE), exist_ok=True)

def send_command(cmd, uin=None, interval=None, timeout=5):
    cmd_id = str(uuid.uuid4())
    payload = {"id": cmd_id, "cmd": cmd}
    if uin is not None: payload["uin"] = uin
    if interval is not None: payload["interval"] = interval
    try:
        with open(CMD_FILE, "w", encoding="utf-8") as f:
            json.dump(payload, f)
    except Exception as e:
        return f"error: cannot write cmd file: {e}"
    start = time.time()
    while time.time() - start < timeout:
        if os.path.exists(RES_FILE):
            try:
                with open(RES_FILE, "r", encoding="utf-8") as f:
                    res = json.load(f)
                if res.get("id") == cmd_id:
                    return res.get("result", "unknown")
            except Exception:
                pass
        time.sleep(0.2)
    return "timeout"

@app.route("/api/ping", methods=["GET"])
def api_ping():
    return jsonify({"result": send_command("ping")})

@app.route("/api/kickden_start", methods=["POST"])
def api_kickden_start():
    data = request.json or {}
    uin = data.get("uin")
    interval = data.get("interval", 0.1)
    if not uin:
        return jsonify({"result": "error: missing uin"}), 400
    return jsonify({"result": send_command("kickden_start", uin=uin, interval=interval)})

@app.route("/api/kickden_stop", methods=["POST"])
def api_kickden_stop():
    return jsonify({"result": send_command("kickden_stop")})

@app.route("/api/kickden_status", methods=["GET"])
def api_kickden_status():
    return jsonify({"result": send_command("kickden_status")})

@app.route("/api/kickplayer", methods=["POST"])
def api_kickplayer():
    data = request.json or {}
    uin = data.get("uin")
    if not uin:
        return jsonify({"result": "error: missing uin"}), 400
    return jsonify({"result": send_command("kickplayer", uin=uin)})

@app.route("/api/antikickden_start", methods=["POST"])
def api_antikickden_start():
    return jsonify({"result": send_command("antikickden_start")})

@app.route("/api/antikickden_stop", methods=["POST"])
def api_antikickden_stop():
    return jsonify({"result": send_command("antikickden_stop")})

@app.route("/api/blockdeath_start", methods=["POST"])
def api_blockdeath_start():
    return jsonify({"result": send_command("blockdeath_start")})

@app.route("/api/blockdeath_stop", methods=["POST"])
def api_blockdeath_stop():
    return jsonify({"result": send_command("blockdeath_stop")})

@app.route("/api/antiteleport_start", methods=["POST"])
def api_antiteleport_start():
    return jsonify({"result": send_command("antiteleport_start")})

@app.route("/api/antiteleport_stop", methods=["POST"])
def api_antiteleport_stop():
    return jsonify({"result": send_command("antiteleport_stop")})

@app.route("/api/antiinvite_start", methods=["POST"])
def api_antiinvite_start():
    return jsonify({"result": send_command("antiinvite_start")})

@app.route("/api/antiinvite_stop", methods=["POST"])
def api_antiinvite_stop():
    return jsonify({"result": send_command("antiinvite_stop")})

if __name__ == "__main__":
    print("=" * 50)
    print("🚀 Kick Đen API Server")
    print("📡 http://localhost:8080")
    print("📁 CMD:", CMD_FILE)
    print("📁 RES:", RES_FILE)
    print("=" * 50)
    app.run(host="0.0.0.0", port=8080, debug=False)
