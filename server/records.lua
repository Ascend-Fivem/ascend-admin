-- Things the panel shows that nothing else on the server remembers:
-- account numbers, how many players were online, who left, and time spent in a job.
-- They are saved in the server's own key-value store, so no database table is needed.

local Ascend = exports['ascend-base']:GetCoreObject({ 'Functions' })

local COUNT_EVERY <const> = 5 * 60 -- seconds
local KEEP_COUNTS <const> = 24 * 60 * 60 -- seconds
local KEEP_DISCONNECTS <const> = 200

---@class KnownPlayer
---@field accountId integer
---@field name string
---@field character { stateId: string, name: string }?

---@type table<integer, KnownPlayer> by server id
local known = {}

local function load(key)
    local saved = GetResourceKvpString(key)
    return saved and json.decode(saved) or {}
end

Records = {
    history = load('history'), ---@type { time: integer, count: integer }[] oldest first
    disconnects = load('disconnects'), ---@type table[] newest first
}

---The same number for one person every time, also before they have a character
---@param source integer
---@return integer
local function getAccountId(source)
    local license = GetPlayerIdentifierByType(source, 'license') or GetPlayerIdentifier(source, 0)
    if not license then return 0 end

    local key = 'account:' .. license
    local id = GetResourceKvpInt(key)
    if id ~= 0 then return id end

    id = GetResourceKvpInt('accounts') + 1
    SetResourceKvpInt('accounts', id)
    SetResourceKvpInt(key, id)
    return id
end

---@param source integer
---@return KnownPlayer
function Records.get(source)
    if not known[source] then
        known[source] = { accountId = getAccountId(source), name = GetPlayerName(source) }
    end
    return known[source]
end

---Minutes on duty in a job, or minutes played as a member of a faction
---@param stateId string
---@param job string
---@return integer
function Records.getMinutes(stateId, job)
    return GetResourceKvpInt(('minutes:%s:%s'):format(stateId, job))
end

---@return { stateId: string, name: string }
function Records.characterOf(playerData)
    local charinfo = playerData.charinfo
    return { stateId = playerData.citizenid, name = ('%s %s'):format(charinfo.firstname, charinfo.lastname) }
end

local function addMinute(stateId, job)
    SetResourceKvpIntNoSync(('minutes:%s:%s'):format(stateId, job), Records.getMinutes(stateId, job) + 1)
end

local function countPlayers()
    local history = Records.history
    local now = os.time()
    local last = history[#history]

    -- The server was off for a while. Without this the graph draws a line straight across it.
    if last and now - last.time > 3 * COUNT_EVERY then
        history[#history + 1] = { time = last.time + COUNT_EVERY, count = 0 }
        history[#history + 1] = { time = now - 1, count = 0 }
    end

    history[#history + 1] = { time = now, count = #GetPlayers() }
    while history[1].time < now - KEEP_COUNTS do
        table.remove(history, 1)
    end

    SetResourceKvp('history', json.encode(history))
end

-- Events

AddEventHandler('playerJoining', function()
    local accountId = Records.get(source).accountId

    for _, entry in ipairs(Records.disconnects) do
        if entry.accountId == accountId then
            entry.reconnects += 1
        end
    end
end)

AddEventHandler('Ascend:Server:PlayerLoaded', function(player)
    local playerData = player.PlayerData
    Records.get(playerData.source).character = Records.characterOf(playerData)
end)

AddEventHandler('playerDropped', function(reason)
    local player = known[source]
    if not player then return end -- never got past the loading screen

    known[source] = nil

    local disconnects = Records.disconnects
    table.insert(disconnects, 1, {
        id = (disconnects[1] and disconnects[1].id or 0) + 1,
        accountId = player.accountId,
        name = player.name,
        character = player.character,
        reason = tostring(reason):sub(1, 200),
        time = os.time(),
        reconnects = 0,
    })
    disconnects[KEEP_DISCONNECTS + 1] = nil
    SetResourceKvp('disconnects', json.encode(disconnects))

    AlertStaff('disconnect', ('%s left'):format(player.name), tostring(reason):sub(1, 200))
end)

-- Threads

CreateThread(function()
    for _, id in ipairs(GetPlayers()) do
        Records.get(tonumber(id))
    end
    for _, player in pairs(Ascend.Functions.GetQBPlayers()) do
        Records.get(player.PlayerData.source).character = Records.characterOf(player.PlayerData)
    end

    while true do
        countPlayers()
        Wait(COUNT_EVERY * 1000)
    end
end)

CreateThread(function()
    while true do
        Wait(60 * 1000)

        for _, player in pairs(Ascend.Functions.GetQBPlayers()) do
            local stateId, job, gang = player.PlayerData.citizenid, player.PlayerData.job, player.PlayerData.gang
            if job.onduty and job.name ~= 'unemployed' then addMinute(stateId, job.name) end
            if gang.name ~= 'none' then addMinute(stateId, gang.name) end
        end
        FlushResourceKvp()
    end
end)
