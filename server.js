// npm init -y && npm i express cors
const express = require("express");
const cors = require("cors");
const { execFile } = require("child_process");
const fs = require("fs");
const path = require("path");

const app = express();
app.use(cors());
app.use(express.json());

// ==== CẤU HÌNH — SỬA ĐƯỜNG DẪN CHO ĐÚNG MÁY BẠN ====
const GHIDRA_HOME = "C:\\ghidra_11.0_PUBLIC";          // thư mục cài Ghidra
const PROJECT_DIR = "C:\\ghidra_projects";              // nơi lưu project
const PROJECT_NAME = "MiniW";
const BINARY = "C:\\Program Files\\Mini World\\GameAssembly.dll"; // binary game
const IL2CPP_OUT = "C:\\il2cpp_out";                    // output Il2CppDumper
// =====================================================

const HEADLESS = path.join(GHIDRA_HOME, "support", "analyzeHeadless.bat");

function run(cmd, args, timeoutMs = 30 * 60 * 1000) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { timeout: timeoutMs, maxBuffer: 50 * 1024 * 1024 },
      (err, stdout, stderr) => {
        if (err) return reject({ err: err.message, stdout, stderr });
        resolve({ stdout, stderr });
      });
  });
}

// --- API 1: chạy analyze + import binary ---
app.post("/analyze", async (req, res) => {
  try {
    if (!fs.existsSync(PROJECT_DIR)) fs.mkdirSync(PROJECT_DIR, { recursive: true });
    const { stdout, stderr } = await run(HEADLESS, [
      PROJECT_DIR, PROJECT_NAME,
      "-import", BINARY,
      "-overwrite",
      "-analysisTimeoutPerFile", "1800",
    ]);
    res.json({ ok: true, stdout, stderr });
  } catch (e) {
    res.status(500).json({ ok: false, ...e });
  }
});

// --- API 2: chạy script ghidra.py của Il2CppDumper để restore symbol ---
app.post("/restore", async (req, res) => {
  try {
    const scriptPath = path.join(IL2CPP_OUT, "ghidra_with_struct.py");
    const jsonPath = path.join(IL2CPP_OUT, "script.json");
    if (!fs.existsSync(scriptPath)) {
      return res.status(400).json({ ok: false, error: "Không thấy ghidra_with_struct.py trong IL2CPP_OUT" });
    }
    const { stdout, stderr } = await run(HEADLESS, [
      PROJECT_DIR, PROJECT_NAME,
      "-process", path.basename(BINARY),
      "-noanalysis",
      "-scriptPath", IL2CPP_OUT,
      "-postScript", "ghidra_with_struct.py", jsonPath,
    ]);
    res.json({ ok: true, stdout, stderr });
  } catch (e) {
    res.status(500).json({ ok: false, ...e });
  }
});

// --- API 3: chạy script Python tuỳ chỉnh để tìm hàm/chuỗi ---
// Script sẽ được ghi ra file tạm rồi Ghidra chạy
app.post("/search", async (req, res) => {
  const { keyword } = req.body;
  if (!keyword) return res.status(400).json({ ok: false, error: "Thiếu keyword" });

  const py = `
# -*- coding: utf-8 -*-
# Script chạy trong Ghidra (Jython/Python 2.7)
import json, re
keyword = ${JSON.stringify(keyword)}
result = {"strings": [], "functions": []}

# 1. Tìm string chứa keyword
listing = currentProgram.getListing()
for data in listing.getDefinedData(True):
    try:
        v = data.getValue()
        if v is None: continue
        s = str(v)
        if keyword.lower() in s.lower():
            result["strings"].append({
                "address": str(data.getAddress()),
                "value": s[:200]
            })
    except:
        pass

# 2. Tìm hàm có tên chứa keyword
fm = currentProgram.getFunctionManager()
for f in fm.getFunctions(True):
    name = f.getName()
    if keyword.lower() in name.lower():
        result["functions"].append({
            "name": name,
            "address": str(f.getEntryPoint()),
            "signature": str(f.getSignature())
        })

# 3. Xuất ra file
out_path = "${PROJECT_DIR.replace(/\\/g, "/")}/search_result.json"
with open(out_path, "w") as fp:
    json.dump(result, fp, indent=2)
print("SEARCH_DONE")
`;

  const scriptFile = path.join(PROJECT_DIR, "search_tmp.py");
  fs.writeFileSync(scriptFile, py);

  try {
    const { stdout } = await run(HEADLESS, [
      PROJECT_DIR, PROJECT_NAME,
      "-process", path.basename(BINARY),
      "-noanalysis",
      "-scriptPath", PROJECT_DIR,
      "-postScript", "search_tmp.py",
    ]);
    const outFile = path.join(PROJECT_DIR, "search_result.json");
    if (!fs.existsSync(outFile)) {
      return res.status(500).json({ ok: false, error: "Script không tạo file kết quả", stdout });
    }
    const data = JSON.parse(fs.readFileSync(outFile, "utf8"));
    res.json({ ok: true, ...data });
  } catch (e) {
    res.status(500).json({ ok: false, ...e });
  }
});

app.listen(3000, () => console.log("✅ http://localhost:3000"));
