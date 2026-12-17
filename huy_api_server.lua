-- ==================== API SERVER (FILE-BASED) ====================
-- Game Lua poll file huy_api_cmd.json, thực thi, ghi kết quả
-- Chèn vào file gốc, sau các API KickDen, AntiKickDen, v.v.

HuyAPI = {}
HuyAPI._running = false
HuyAPI._cmdFile = "/storage/emulated/0/自动迷你lua/huy_api_cmd.json"
HuyAPI._resFile = "/storage/emulated/0/自动迷你lua/huy_api_res.json"
HuyAPI._lastCmdId = nil

local function readJsonFile(path)
    local f = io.open(path, "r")
    if not f then return nil end
    local content = f:read("*a")
    f:close()
    if not content or content == "" then return nil end
    local id = content:match('"id"%s*:%s*"([^"]*)"')
    local cmd = content:match('"cmd"%s*:%s*"([^"]*)"')
    local uin = content:match('"uin"%s*:%s*(%d+)')
    local interval = content:match('"interval"%s*:%s*([%d%.]+)')
    return {
        id = id, cmd = cmd,
        uin = uin and tonumber(uin) or nil,
        interval = interval and tonumber(interval) or nil,
    }
end

local function writeJsonFile(path, data)
    local f = io.open(path, "w")
    if not f then return false end
    f:write(data)
    f:close()
    return true
end

local function handleCommand(cmd)
    if not cmd or not cmd.cmd then return "error: no cmd" end
    local c = cmd.cmd
    if c == "kickden_start" then
        if not cmd.uin then return "error: no uin" end
        local ok = KickDen.Start(cmd.uin, cmd.interval)
        return ok and ("ok: kickden started for " .. tostring(cmd.uin)) or "error: start failed"
    elseif c == "kickden_stop" then
        local ok = KickDen.Stop()
        return ok and "ok: kickden stopped" or "error: not running"
    elseif c == "kickden_status" then
        return "ok: running=" .. tostring(KickDen.IsRunning()) .. " target=" .. tostring(KickDen._target) .. " count=" .. tostring(KickDen._loopCount)
    elseif c == "antikickden_start" then
        AntiKickDen.Start(); return "ok: antikickden started"
    elseif c == "antikickden_stop" then
        AntiKickDen.Stop(); return "ok: antikickden stopped"
    elseif c == "kickplayer" then
        if not cmd.uin then return "error: no uin" end
        KickPlayer.KickByUin(cmd.uin); return "ok: kicked " .. tostring(cmd.uin)
    elseif c == "blockdeath_start" then
        BlockDeath.Start(); return "ok: blockdeath started"
    elseif c == "blockdeath_stop" then
        BlockDeath.Stop(); return "ok: blockdeath stopped"
    elseif c == "antiteleport_start" then
        AntiTeleport.Start(); return "ok: antiteleport started"
    elseif c == "antiteleport_stop" then
        AntiTeleport.Stop(); return "ok: antiteleport stopped"
    elseif c == "antiinvite_start" then
        AntiInvite.Start(); return "ok: antiinvite started"
    elseif c == "antiinvite_stop" then
        AntiInvite.Stop(); return "ok: antiinvite stopped"
    elseif c == "ping" then
        return "ok: pong"
    else
        return "error: unknown cmd " .. tostring(c)
    end
end

function HuyAPI.Start()
    if HuyAPI._running then return end
    HuyAPI._running = true
    ShowGameTipsWithoutFilter("#c00ff00API Web - BẬT", 3)
    threadpool:work(function()
        while HuyAPI._running do
            threadpool:wait(0.5)
            local cmd = readJsonFile(HuyAPI._cmdFile)
            if cmd and cmd.id and cmd.id ~= HuyAPI._lastCmdId then
                HuyAPI._lastCmdId = cmd.id
                local result = handleCommand(cmd)
                local resJson = string.format('{"id":"%s","result":"%s","time":%d}', cmd.id, result, os.time())
                writeJsonFile(HuyAPI._resFile, resJson)
                print("[HuyAPI] " .. tostring(cmd.cmd) .. " -> " .. result)
            end
        end
    end)
end

function HuyAPI.Stop()
    HuyAPI._running = false
    ShowGameTipsWithoutFilter("#cFF0000API Web - TẮT", 3)
end

threadpool:delay(3, function()
    HuyAPI.Start()
end)
