-- Answers the admin panel. There is one function per call the page makes, see ui/src/nui/events.ts.
-- The page asks through client/panel.lua, but any player can send these requests with any data in them,
-- so every function checks the permission and everything it was given.

local Ascend = exports['ascend-base']:GetCoreObject({ 'Functions', 'Config' })

local PERMANENT <const> = 2147483647 -- the highest date the bans table can hold
local EVERYONE <const> = '*' -- the page uses this for a door that anyone can open

local ranks = { -- highest first
    { level = 'god', label = 'God' },
    { level = 'admin', label = 'Admin' },
    { level = 'mod', label = 'Mod' },
}

---@type table<integer, integer> the world a spectating admin came from, by server id
local spectators = {}

local requests = {}

--[[
    Checks
--]]

---Stops the request. The admin sees the reason.
---@param reason string
local function refuse(reason)
    error({ reason = reason }, 0)
end

---@param source integer
---@param level string
local function isAllowed(source, level)
    return Ascend.Functions.HasPermission(source, level) or IsPlayerAceAllowed(source, 'command')
end

---@param permission string a key of PanelConfig.permissions
local function mustHave(source, permission)
    if not isAllowed(source, PanelConfig.permissions[permission]) then refuse('You are not allowed to do that.') end
end

---@return integer rank 1 is the highest
---@return string? label nil for a normal player
local function getRank(source)
    for i, rank in ipairs(ranks) do
        if isAllowed(source, rank.level) then return i, rank.label end
    end
    return #ranks + 1
end

---@return integer? value nil when it is not a whole number in this range
local function whole(value, min, max)
    if type(value) ~= 'number' or value % 1 ~= 0 or value < min or value > max then return nil end
    return math.tointeger(value)
end

---@return string? value without spaces around it, nil when it is empty or too long
local function text(value, maxLength)
    if type(value) ~= 'string' then return nil end

    value = value:match('^%s*(.-)%s*$')
    local length = utf8.len(value)
    if not length or length == 0 or length > maxLength then return nil end
    return value
end

---@return integer source of someone who is online
local function getOnline(value)
    local target = whole(value, 1, 65535)
    if not target or not DoesPlayerExist(target) then refuse('That player is no longer online.') end
    return target
end

---@return integer source of someone else who is online
local function getOther(source, value)
    local target = getOnline(value)
    if target == source then refuse('You cannot do that to yourself.') end
    return target
end

---@return integer source of someone else who does not outrank you
local function getLowerRank(source, value)
    local target = getOther(source, value)
    if getRank(target) < getRank(source) then refuse('That player has a higher rank than you.') end
    return target
end

---The player object from ascend-base
local function getCharacter(source)
    local player = exports['ascend-base']:GetPlayer(source)
    if not player then refuse('That player has not picked a character yet.') end
    return player
end

---@param channel string a name in ascend-smallresources/server/logs.lua
local function log(channel, title, message)
    TriggerEvent('ascend-log:server:CreateLog', channel, title, 'red', message, channel == 'bans')
end

---Vectors as a table the page can read
local function plain(coords)
    return { x = coords.x, y = coords.y, z = coords.z }
end

local function percent(value)
    return math.floor(math.max(0, math.min(100, value)) + 0.5)
end

--[[
    Overview
--]]

local function getQueueSize()
    if GetResourceState('connectqueue') ~= 'started' then return 0 end

    local ok, size = pcall(function()
        return exports.connectqueue:GetQueueExports().GetSize()
    end)
    return ok and size or 0
end

---@return { source: integer, name: string, role: string, rank: integer }[] highest rank first
local function getStaffOnline()
    local staff = {}
    for _, id in ipairs(GetPlayers()) do
        local source = tonumber(id)
        local rank, role = getRank(source)
        if role then
            staff[#staff + 1] = { source = source, name = GetPlayerName(source), role = role, rank = rank }
        end
    end

    table.sort(staff, function(a, b)
        if a.rank ~= b.rank then return a.rank < b.rank end
        return a.source < b.source
    end)
    return staff
end

function requests.getOverview()
    local online, now = #GetPlayers(), os.time()
    local history = table.clone(Records.history)
    local last = history[#history]
    if not last or last.time < now then history[#history + 1] = { time = now, count = online } end

    return {
        online = online,
        queue = getQueueSize(),
        capacity = GetConvarInt('sv_maxclients', 48),
        history = history,
        staff = getStaffOnline(),
    }
end

--[[
    Players
--]]

function requests.getPlayers()
    local characters = {}
    for _, player in pairs(Ascend.Functions.GetQBPlayers()) do
        characters[player.PlayerData.source] = Records.characterOf(player.PlayerData)
    end

    local list = {}
    for i, id in ipairs(GetPlayers()) do
        local source = tonumber(id)
        list[i] = {
            accountId = Records.get(source).accountId,
            source = source,
            name = GetPlayerName(source),
            character = characters[source],
        }
    end
    return list
end

local function getJobsOf(playerData)
    local stateId, job, gang = playerData.citizenid, playerData.job, playerData.gang
    local list = {}

    if job.name ~= 'unemployed' then
        list[#list + 1] = {
            key = job.name,
            label = job.label,
            grade = job.grade.name,
            gradeLevel = job.grade.level,
            onDuty = job.onduty or false,
            minutes = Records.getMinutes(stateId, job.name),
        }
    end

    if gang.name ~= 'none' then
        list[#list + 1] = { -- no onDuty, a faction does not have that
            key = gang.name,
            label = gang.label,
            grade = gang.grade.name,
            gradeLevel = gang.grade.level,
            minutes = Records.getMinutes(stateId, gang.name),
        }
    end
    return list
end

function requests.getPlayer(_, data)
    local source = whole(data.source, 1, 65535)
    if not source or not DoesPlayerExist(source) then return nil end

    local _, group = getRank(source)
    local player = {
        accountId = Records.get(source).accountId,
        source = source,
        name = GetPlayerName(source),
        identifier = GetPlayerIdentifierByType(source, 'license') or 'none',
        staffGroup = group,
    }

    local loaded = exports['ascend-base']:GetPlayer(source)
    if not loaded then return player end

    local playerData = loaded.PlayerData
    local character = Records.characterOf(playerData)
    character.dob = tostring(playerData.charinfo.birthdate)
    character.phone = tostring(playerData.charinfo.phone)
    character.coords = plain(GetEntityCoords(GetPlayerPed(source)))
    character.jobs = getJobsOf(playerData)
    player.character = character
    return player
end

---Players inside an apartment are in their own copy of the world. Puts one player in the world of another.
local function joinWorld(source, target)
    local world = GetPlayerRoutingBucket(target)
    if GetPlayerRoutingBucket(source) ~= world then Ascend.Functions.SetPlayerBucket(source, world) end
end

---Puts an admin back in the normal world once they walk or teleport out of the apartment they went to
local function leaveWorldLater(source, coords)
    local world = GetPlayerRoutingBucket(source)
    if world == 0 then return end

    CreateThread(function()
        repeat
            Wait(2000)
            if not DoesPlayerExist(source) or GetPlayerRoutingBucket(source) ~= world then return end
        until #(GetEntityCoords(GetPlayerPed(source)) - coords) > 100.0

        Ascend.Functions.SetPlayerBucket(source, 0)
    end)
end

local playerActions = {}

playerActions['goto'] = function(source, target)
    mustHave(source, 'goto')
    getCharacter(getOther(source, target))

    local coords = GetEntityCoords(GetPlayerPed(target))
    joinWorld(source, target)
    TriggerClientEvent('Ascend:Command:TeleportToPlayer', source, coords)
    leaveWorldLater(source, coords)
end

function playerActions.bring(source, target)
    mustHave(source, 'bring')
    getCharacter(getOther(source, target))

    local coords = GetEntityCoords(GetPlayerPed(source))
    joinWorld(target, source)
    TriggerClientEvent('Ascend:Command:TeleportToPlayer', target, coords)
    leaveWorldLater(target, coords)
end

function playerActions.heal(source, target)
    mustHave(source, 'heal')
    getCharacter(target)

    TriggerClientEvent('hospital:client:Revive', target)
end

---Answers with the coords, client/panel.lua does the rest
function playerActions.spectate(source, target)
    mustHave(source, 'spectate')
    getOther(source, target)

    if not spectators[source] then spectators[source] = GetPlayerRoutingBucket(source) end
    joinWorld(source, target)
    return plain(GetEntityCoords(GetPlayerPed(target)))
end

---Answers with the coords, client/panel.lua does the rest
function playerActions.marker(source, target)
    mustHave(source, 'goto')
    getCharacter(target)

    return plain(GetEntityCoords(GetPlayerPed(target)))
end

function requests.playerAction(source, data)
    local action = playerActions[data.action]
    if not action then refuse('That action does not exist.') end

    local target = getOnline(data.source)
    local result = action(source, target)
    log('default', 'Admin panel', ('%s used %s on %s'):format(GetPlayerName(source), data.action, GetPlayerName(target)))
    return result
end

function requests.healSelf(source)
    mustHave(source, 'heal')
    TriggerClientEvent('hospital:client:Revive', source)
end

function requests.kickPlayer(source, data)
    mustHave(source, 'kick')
    local target = getLowerRank(source, data.source)
    local reason = text(data.reason, 250)
    if not reason then refuse('Give a reason of at most 250 letters.') end

    log('bans', 'Player Kicked', ('%s was kicked by %s for %s'):format(GetPlayerName(target), GetPlayerName(source), reason))
    DropPlayer(target, ('%s:\n%s\n\n%s%s'):format(Lang:t('info.kicked_server'), reason, Lang:t('info.check_discord'), Ascend.Config.Server.Discord))
end

function requests.banPlayer(source, data)
    mustHave(source, 'ban')
    local target = getLowerRank(source, data.source)
    local reason = text(data.reason, 250)
    if not reason then refuse('Give a reason of at most 250 letters.') end

    local expires = PERMANENT
    if data.seconds ~= nil then
        local seconds = whole(data.seconds, 60, PERMANENT)
        if not seconds then refuse('That ban length is not valid.') end
        expires = math.min(os.time() + seconds, PERMANENT)
    end

    local name, admin = GetPlayerName(target), GetPlayerName(source)
    local shortName = name
    if #name > 50 then shortName = name:gsub('[\128-\255]', ''):sub(1, 50) end -- the column holds 50

    local id = MySQL.insert.await('INSERT INTO bans (name, license, discord, ip, reason, expire, bannedby) VALUES (?, ?, ?, ?, ?, ?, ?)', {
        shortName,
        Ascend.Functions.GetIdentifier(target, 'license'),
        Ascend.Functions.GetIdentifier(target, 'discord') or '',
        Ascend.Functions.GetIdentifier(target, 'ip') or '',
        reason,
        expires,
        admin,
    })
    if not id then refuse('The ban could not be saved, so the player was not removed.') end

    TriggerClientEvent('chat:addMessage', -1, {
        template = "<div class='chat-message server'><strong>ANNOUNCEMENT | {0} has been banned:</strong> {1}</div>",
        args = { name, reason },
    })
    log('bans', 'Player Banned', ('%s was banned by %s for %s'):format(name, admin, reason))

    local ending = Lang:t('info.ban_perm') .. Ascend.Config.Server.Discord
    if expires < PERMANENT then
        ending = ('%s%s\n%s%s'):format(Lang:t('info.ban_expires'), os.date('%d/%m/%Y %H:%M', expires), Lang:t('info.check_discord'), Ascend.Config.Server.Discord)
    end
    DropPlayer(target, ('%s\n%s%s'):format(Lang:t('info.banned'), reason, ending))
end

---What /giveitem puts on these items
local function getItemInfo(item, playerData)
    local charinfo = playerData.charinfo

    if item.name == 'id_card' then
        return {
            citizenid = playerData.citizenid,
            firstname = charinfo.firstname,
            lastname = charinfo.lastname,
            birthdate = charinfo.birthdate,
            gender = charinfo.gender,
            nationality = charinfo.nationality,
        }
    elseif item.name == 'driver_license' then
        return {
            firstname = charinfo.firstname,
            lastname = charinfo.lastname,
            birthdate = charinfo.birthdate,
            type = 'Class C Driver License',
        }
    elseif item.name == 'harness' then
        return { uses = 20 }
    elseif item.name == 'markedbills' then
        return { worth = math.random(5000, 10000) }
    elseif item.name == 'printerdocument' then
        return { url = 'https://cdn.discordapp.com/attachments/870094209783308299/870104331142189126/Logo_-_Display_Picture_-_Stylized_-_Red.png' }
    end
    return {}
end

function requests.giveItem(source, data)
    mustHave(source, 'giveItem')
    local target = getOnline(data.source)
    local playerData = getCharacter(target).PlayerData

    local item = type(data.item) == 'string' and exports['ascend-base']:GetShared('Items')[data.item]
    if not item then refuse('That item does not exist.') end

    local count = whole(data.count, 1, 1000000)
    if not count then refuse('That amount is not valid.') end
    if item.unique and count > 1 then refuse(('%s does not stack. Give one at a time.'):format(item.label)) end

    local added = exports['ascend-inventory']:AddItem(target, item.name, count, false, getItemInfo(item, playerData), 'admin panel')
    if not added then refuse('It does not fit in their inventory.') end

    TriggerClientEvent('ascend-inventory:client:ItemBox', target, item, 'add', count)
    if Player(target).state.inv_busy then TriggerClientEvent('ascend-inventory:client:updateInventory', target) end
    log('default', 'Admin panel', ('%s gave %s %s to %s'):format(GetPlayerName(source), count, item.name, GetPlayerName(target)))
end

--[[
    Everyone who left, and every character
--]]

function requests.getDisconnects()
    local online = {}
    for _, id in ipairs(GetPlayers()) do
        local source = tonumber(id)
        online[Records.get(source).accountId] = source
    end

    local list = {}
    for i, entry in ipairs(Records.disconnects) do
        list[i] = table.clone(entry)
        list[i].source = online[entry.accountId]
    end
    return list
end

function requests.getCharacters()
    local online = {}
    for _, player in pairs(Ascend.Functions.GetQBPlayers()) do
        online[player.PlayerData.citizenid] = player.PlayerData.source
    end

    local rows = MySQL.query.await('SELECT citizenid, name, charinfo FROM players ORDER BY last_updated DESC LIMIT ?', { PanelConfig.maxCharacters })
    local list = {}
    for i, row in ipairs(rows) do
        local character = Records.characterOf({ citizenid = row.citizenid, charinfo = json.decode(row.charinfo or '{}') })
        character.user = row.name
        character.source = online[row.citizenid]
        list[i] = character
    end
    return list
end

--[[
    Jobs and factions
--]]

local function toPanelJob(key, group, kind)
    local grades = {}
    for level, grade in pairs(group.grades) do
        grades[#grades + 1] = {
            level = tonumber(level),
            name = grade.name,
            payment = grade.payment or 0,
            boss = grade.isboss or false,
        }
    end
    table.sort(grades, function(a, b) return a.level < b.level end)

    return { key = key, label = group.label, kind = kind, grades = grades, members = {} }
end

function requests.getJobs()
    local list, byKey = {}, {}
    for key, job in pairs(exports['ascend-base']:GetShared('Jobs')) do
        if key ~= 'unemployed' then byKey[key] = toPanelJob(key, job, 'job') end
    end
    for key, gang in pairs(exports['ascend-base']:GetShared('Gangs')) do
        if key ~= 'none' then byKey[key] = toPanelJob(key, gang, 'faction') end
    end

    local sameLabel = {}
    for _, group in pairs(byKey) do
        list[#list + 1] = group
        sameLabel[group.label] = (sameLabel[group.label] or 0) + 1
    end

    -- mechanic, mechanic2 and mechanic3 are all called "LS Customs"
    for _, group in ipairs(list) do
        if sameLabel[group.label] > 1 then group.label = ('%s (%s)'):format(group.label, group.key) end
    end
    table.sort(list, function(a, b)
        if a.kind ~= b.kind then return a.kind == 'job' end
        return a.label < b.label
    end)

    local function addMember(character, held, online)
        local group = held and byKey[held.name]
        if not group then return end

        group.members[#group.members + 1] = {
            stateId = character.stateId,
            name = character.name,
            gradeLevel = held.grade and held.grade.level or 0,
            online = online,
            onDuty = online and held.onduty or false,
        }
    end

    local online = {}
    for _, player in pairs(Ascend.Functions.GetQBPlayers()) do
        local playerData = player.PlayerData
        local character = Records.characterOf(playerData)
        online[playerData.citizenid] = true
        addMember(character, playerData.job, true)
        addMember(character, playerData.gang, true)
    end

    local rows = MySQL.query.await([[
        SELECT citizenid, charinfo, job, gang FROM players
        WHERE job NOT LIKE '%"name":"unemployed"%' OR gang NOT LIKE '%"name":"none"%'
    ]])
    for _, row in ipairs(rows) do
        if not online[row.citizenid] then
            local character = Records.characterOf({ citizenid = row.citizenid, charinfo = json.decode(row.charinfo or '{}') })
            addMember(character, json.decode(row.job or 'null'), false)
            addMember(character, json.decode(row.gang or 'null'), false)
        end
    end
    return list
end

function requests.setJob(source, data)
    mustHave(source, 'setJob')
    local target = getOnline(data.source)
    local player = getCharacter(target)

    local key = type(data.job) == 'string' and data.job or ''
    local job = exports['ascend-base']:GetShared('Jobs')[key]
    local gang = exports['ascend-base']:GetShared('Gangs')[key]
    local level = whole(data.gradeLevel, 0, 1000)
    if not level or not (job or gang) or not (job or gang).grades[tostring(level)] then
        refuse('That job or grade does not exist.')
    end

    if job then
        player.SetJob(key, level)
    else
        player.SetGang(key, level)
    end
    log('default', 'Admin panel', ('%s set %s to %s grade %s'):format(GetPlayerName(source), GetPlayerName(target), key, level))
end

function requests.removeJob(source, data)
    mustHave(source, 'setJob')
    local target = getOnline(data.source)
    local player = getCharacter(target)

    if data.job == player.PlayerData.job.name then
        player.SetJob('unemployed', 0)
    elseif data.job == player.PlayerData.gang.name then
        player.SetGang('none', 0)
    else
        refuse('They do not have that job any more.')
    end
    log('default', 'Admin panel', ('%s removed %s from %s'):format(GetPlayerName(source), GetPlayerName(target), data.job))
end

--[[
    Vehicles
--]]

---What ascend-mechanicjob calls each part, and what the page calls it
local vehicleParts = {
    radiator = 'radiator',
    axle = 'axle',
    brakes = 'brakes',
    clutch = 'clutch',
    fuel = 'fuelInjectors',
}

local vehicleActions = { repair = true, repairFull = true, repairEngine = true, fuel = true, alarm = true, explode = true }

---@type table<integer, table> ascend-base's vehicle list by model hash
local models = {}
for _, model in pairs(exports['ascend-base']:GetShared('Vehicles')) do
    models[joaat(model.model) & 0xFFFFFFFF] = model
end

local function getPlate(vehicle)
    return (GetVehicleNumberPlateText(vehicle) or ''):match('^%s*(.-)%s*$')
end

---@param plates string[]
---@return table<string, string> owners state id by plate
local function getOwners(plates)
    local owners = {}
    if #plates == 0 then return owners end

    local marks = ('?,'):rep(#plates):sub(1, -2)
    local values = table.clone(plates)
    for _, plate in ipairs(plates) do
        values[#values + 1] = plate
    end

    local rows = MySQL.query.await(('SELECT citizenid, plate, fakeplate FROM player_vehicles WHERE plate IN (%s) OR fakeplate IN (%s)'):format(marks, marks), values)
    for _, row in ipairs(rows) do
        owners[row.plate] = row.citizenid
        if row.fakeplate then owners[row.fakeplate] = row.citizenid end
    end
    return owners
end

local function toPanelVehicle(vehicle, plate, owner)
    local hash = GetEntityModel(vehicle)
    local model = models[hash & 0xFFFFFFFF]
    local job = PanelConfig.jobPlates[plate:sub(1, 4)]

    return {
        netId = NetworkGetNetworkIdFromEntity(vehicle),
        owner = owner or job or 'Nobody',
        ownerType = owner and 'character' or job and 'job' or 'none',
        make = model and model.brand or 'Unknown',
        model = model and model.name or tostring(hash),
        plate = plate,
    }
end

function requests.getVehicles()
    local vehicles, plates = GetAllVehicles(), {}
    for i, vehicle in ipairs(vehicles) do
        plates[i] = getPlate(vehicle)
    end

    local owners = getOwners(plates)
    local list = {}
    for i, vehicle in ipairs(vehicles) do
        local entry = toPanelVehicle(vehicle, plates[i], owners[plates[i]])
        if entry.ownerType ~= 'none' then list[#list + 1] = entry end -- leaves out the traffic
    end
    return list
end

---@return integer? vehicle
local function getVehicle(netId)
    netId = whole(netId, 1, 0x7FFFFFFF)
    local vehicle = netId and NetworkGetEntityFromNetworkId(netId) or 0
    if vehicle == 0 or not DoesEntityExist(vehicle) or GetEntityType(vehicle) ~= 2 then return nil end
    return vehicle
end

local function getPartHealth(plate)
    local ok, status = pcall(function()
        return exports['ascend-mechanicjob']:GetVehicleStatus(plate)
    end)
    if not ok then return {} end

    local parts = {}
    for theirs, ours in pairs(vehicleParts) do
        parts[ours] = percent(status and status[theirs] or 100) -- it only remembers cars with worn parts
    end
    return parts
end

---The client adds what only the game knows: your seat, and the fuel when nothing has synced it yet
function requests.getVehicle(_, data)
    local vehicle = getVehicle(data.netId)
    if not vehicle then return nil end

    local plate = getPlate(vehicle)
    local entry = toPanelVehicle(vehicle, plate, getOwners({ plate })[plate])
    local model = models[GetEntityModel(vehicle) & 0xFFFFFFFF]
    local fuel = Entity(vehicle).state['ascend-fuel']

    entry.modelHash = GetEntityModel(vehicle)
    entry.value = model and model.price or 0
    entry.coords = plain(GetEntityCoords(vehicle))
    entry.heading = GetEntityHeading(vehicle)
    entry.fuel = fuel and percent(fuel)
    entry.engine = percent(GetVehicleEngineHealth(vehicle) / 10)
    entry.body = percent(GetVehicleBodyHealth(vehicle) / 10)
    entry.parts = getPartHealth(plate)
    return entry
end

function requests.vehicleAction(source, data)
    mustHave(source, data.action == 'explode' and 'explode' or 'vehicles')
    local vehicle = getVehicle(data.netId)
    if not vehicle then refuse('That vehicle is no longer in the world.') end

    if data.action == 'customs' then -- client/panel.lua opens it
        local distance = #(GetEntityCoords(GetPlayerPed(source)) - GetEntityCoords(vehicle))
        if distance > 10.0 then refuse('Stand next to the vehicle first.') end
        return
    end
    if not vehicleActions[data.action] then refuse('That action does not exist.') end

    -- Only the player the game made responsible for a vehicle can change it
    local owner = NetworkGetEntityOwner(vehicle)
    if not owner or owner < 1 then refuse('Nobody is near that vehicle, so the game cannot change it. Go to it first.') end

    local plate = getPlate(vehicle)
    TriggerClientEvent('ascend-admin:client:vehicleAction', owner, data.netId, data.action)
    if data.action == 'repairFull' then
        for part in pairs(vehicleParts) do
            TriggerEvent('ascend-mechanicjob:server:repairVehicleComponent', plate, part)
        end
    end

    log('default', 'Admin panel', ('%s used %s on vehicle %s'):format(GetPlayerName(source), data.action, plate))
    Wait(500) -- the change has to come back to the server before the page reads it again
end

--[[
    Doors. ascend-doorlock/admin.lua keeps them.
--]]

local doorTypes = { sliding = 'sliding', doublesliding = 'sliding', garage = 'garage' }

---Both formats: { police = 0 } and the older { 'police' }
---@return table<string, integer> lowest grade by job
local function getGroups(authorized)
    local groups = {}
    for key, value in pairs(authorized or {}) do
        if type(key) == 'number' then
            groups[value] = 0
        else
            groups[key] = value
        end
    end
    return groups
end

local function getAccess(door)
    local access = {}
    if door.allAuthorized then access[1] = { group = EVERYONE, gradeLevel = 0 } end

    for _, authorized in ipairs({ door.authorizedJobs or {}, door.authorizedGangs or {} }) do
        for group, level in pairs(getGroups(authorized)) do
            access[#access + 1] = { group = group, gradeLevel = level }
        end
    end
    return access
end

local function getLeaves(door)
    local leaves = {}
    for i, leaf in ipairs(door.doors or { door }) do
        local model = leaf.objName or leaf.objHash
        leaves[i] = {
            modelHash = type(model) == 'string' and joaat(model) or model,
            coords = plain(leaf.objCoords),
            heading = leaf.objYaw or leaf.objHeading or 0.0,
        }
    end
    return leaves
end

---Most doors in the config files have no label
local function getDefaultLabel(id)
    return ('Door %s'):format(id)
end

local function toPanelDoor(entry)
    local id, door = entry.id, entry.door
    local access = getAccess(door)
    local category = door.category or type(id) == 'string' and id:match('^(.-)%-')
    if not category and access[1] and access[1].group ~= EVERYONE then category = access[1].group end

    return {
        id = id,
        label = door.doorLabel or getDefaultLabel(id),
        identifier = tostring(id),
        category = category or 'other',
        type = doorTypes[door.doorType] or 'door',
        keyfob = door.remoteTrigger or false,
        locked = entry.lockedOnStart,
        distance = door.distance or door.maxDistance or 2,
        access = access,
        leaves = getLeaves(door),
    }
end

local function getDoorEntries()
    return exports['ascend-doorlock']:GetDoors()
end

local function findDoor(id)
    for _, entry in ipairs(getDoorEntries()) do
        if entry.id == id then return entry end
    end
    refuse('That door no longer exists.')
end

local function distanceBetween(a, b)
    return #(vector3(a.x, a.y, a.z) - vector3(b.x, b.y, b.z))
end

---@return table[] leaves checked copies
local function readLeaves(value)
    if type(value) ~= 'table' or #value < 1 or #value > 2 then refuse('Pick the door in the world first.') end

    local leaves = {}
    for i, leaf in ipairs(value) do
        local coords = type(leaf) == 'table' and type(leaf.coords) == 'table' and leaf.coords or {}
        local modelHash = type(leaf) == 'table' and whole(leaf.modelHash, -0x80000000, 0xFFFFFFFF)
        local numbers = { coords.x or false, coords.y or false, coords.z or false, type(leaf) == 'table' and leaf.heading or false }

        for _, number in ipairs(numbers) do
            if type(number) ~= 'number' or not (number > -20000 and number < 20000) then refuse('Pick the door in the world again.') end
        end
        if not modelHash then refuse('Pick the door in the world again.') end

        leaves[i] = {
            modelHash = modelHash,
            coords = { x = coords.x + 0.0, y = coords.y + 0.0, z = coords.z + 0.0 },
            heading = leaf.heading + 0.0,
        }
    end

    if leaves[2] and distanceBetween(leaves[1].coords, leaves[2].coords) < 0.1 then refuse('You picked the same door twice.') end
    return leaves
end

local function isSamePlace(a, b)
    if #a ~= #b then return false end
    for i, leaf in ipairs(a) do
        if leaf.modelHash ~= b[i].modelHash or distanceBetween(leaf.coords, b[i].coords) > 0.05 then return false end
    end
    return true
end

local function setAccess(door, value)
    if type(value) ~= 'table' then refuse('Choose who can open the door.') end

    local jobs = exports['ascend-base']:GetShared('Jobs')
    local gangs = exports['ascend-base']:GetShared('Gangs')
    local oldJobs, oldGangs = getGroups(door.authorizedJobs), getGroups(door.authorizedGangs)
    local everyone, byJob, byGang = nil, {}, {}

    for _, entry in ipairs(value) do
        local group = type(entry) == 'table' and type(entry.group) == 'string' and entry.group
        local level = group and whole(entry.gradeLevel, 0, 1000)

        if group == EVERYONE then
            everyone = true
        elseif level and (jobs[group] or oldJobs[group]) then
            byJob[group] = level
        elseif level and (gangs[group] or oldGangs[group]) then
            byGang[group] = level
        else
            refuse('One of the jobs on that door does not exist.')
        end
    end

    door.allAuthorized = everyone
    door.authorizedJobs = next(byJob) and byJob or nil
    door.authorizedGangs = next(byGang) and byGang or nil
end

local function setLeaves(door, leaves, kind)
    door.doorType = kind
    if #leaves == 2 then
        if kind == 'garage' then refuse('A garage door cannot be a double door.') end
        door.doorType = kind == 'sliding' and 'doublesliding' or 'double'
    end

    if (door.doors or door.objCoords) and isSamePlace(getLeaves(door), leaves) then return end

    local placed = {}
    for i, leaf in ipairs(leaves) do
        placed[i] = {
            objName = leaf.modelHash,
            objYaw = leaf.heading,
            objCoords = vector3(leaf.coords.x, leaf.coords.y, leaf.coords.z),
        }
    end

    local single = #placed == 1 and placed[1] or {}
    door.doors = #placed == 2 and placed or nil
    door.objName, door.objYaw, door.objCoords = single.objName, single.objYaw, single.objCoords
    door.objHash, door.objHeading = nil, nil
    door.textCoords, door.setText = nil, nil -- the door script works these out itself
end

---Fills in the door with what the page sent. Leaves everything the page does not know about alone.
local function readDoor(door, data, ownId)
    local label, category = text(data.label, 60), text(data.category, 30)
    if not label or not category then refuse('Give the door a label and a category.') end

    local kind = data.type
    if kind ~= 'door' and kind ~= 'sliding' and kind ~= 'garage' then refuse('Choose what type of door it is.') end

    local distance = data.distance
    if type(distance) ~= 'number' or not (distance >= 0.5 and distance <= 50) then refuse('The use distance must be 0.5 to 50.') end

    local leaves = readLeaves(data.leaves)
    for _, entry in ipairs(getDoorEntries()) do
        if entry.id ~= ownId then
            for _, other in ipairs(getLeaves(entry.door)) do
                for _, leaf in ipairs(leaves) do
                    if distanceBetween(other.coords, leaf.coords) < 0.3 then
                        refuse(('That is already set up as "%s".'):format(toPanelDoor(entry).label))
                    end
                end
            end
        end
    end

    setAccess(door, data.access)
    setLeaves(door, leaves, kind)
    if door.doorLabel or label ~= getDefaultLabel(ownId) then door.doorLabel = label end -- players see it at the door
    door.category = category:lower()
    door.remoteTrigger = data.keyfob == true
    door.locked = data.locked == true
    door.distance = distance + 0.0
    return door
end

local function saveDoor(source, id, door)
    local saved = exports['ascend-doorlock']:SaveDoor(id, door)
    log('default', 'Admin panel', ('%s saved door %s'):format(GetPlayerName(source), id))
    if not saved then refuse('The door works now, but could not be saved, so the change is gone after a restart.') end
end

function requests.getDoors()
    local list = {}
    for i, entry in ipairs(getDoorEntries()) do
        list[i] = toPanelDoor(entry)
    end
    return list
end

function requests.createDoor(source, data)
    mustHave(source, 'doors')
    local id = text(data.identifier, 50)
    if not id or not id:match('^[a-z0-9_]+$') then refuse('The identifier can only have small letters, numbers and _.') end

    for _, entry in ipairs(getDoorEntries()) do
        if tostring(entry.id) == id then refuse('Another door already uses that identifier.') end
    end
    saveDoor(source, id, readDoor({ pickable = false }, data))
end

function requests.updateDoor(source, data)
    mustHave(source, 'doors')
    local entry = findDoor(data.id)
    saveDoor(source, entry.id, readDoor(entry.door, data, entry.id))
end

function requests.deleteDoor(source, data)
    mustHave(source, 'doors')
    local entry = findDoor(data.id)
    local saved = exports['ascend-doorlock']:RemoveDoor(entry.id)
    log('default', 'Admin panel', ('%s deleted door %s'):format(GetPlayerName(source), entry.id))
    if not saved then refuse('The door is gone now, but that could not be saved, so it is back after a restart.') end
end

function requests.teleportToDoor(source, data)
    mustHave(source, 'goto')
    local coords = getLeaves(findDoor(data.id).door)[1].coords
    if GetPlayerRoutingBucket(source) ~= 0 then Ascend.Functions.SetPlayerBucket(source, 0) end
    TriggerClientEvent('Ascend:Command:TeleportToPlayer', source, vector3(coords.x, coords.y, coords.z))
end

--[[
    Opening the panel, and messages to staff
--]]

---@param source integer
function OpenPanel(source)
    if source == 0 or not isAllowed(source, PanelConfig.open) then return end

    local allowed = {}
    for permission, level in pairs(PanelConfig.permissions) do
        if isAllowed(source, level) then allowed[#allowed + 1] = permission end
    end

    local _, role = getRank(source)
    TriggerClientEvent('ascend-admin:client:openPanel', source, {
        source = source,
        name = GetPlayerName(source),
        role = role or 'Staff',
        permissions = allowed,
    })
end

local lastAlert = 0

---Shows up behind the bell in the panel for everyone who can open it
---@param kind 'disconnect'|'report'|'warning'
---@param title string
---@param detail string
function AlertStaff(kind, title, detail)
    lastAlert += 1
    local alert = { id = lastAlert, kind = kind, title = title, detail = detail, time = os.time() }

    for _, id in ipairs(GetPlayers()) do
        local source = tonumber(id)
        if isAllowed(source, PanelConfig.open) then TriggerClientEvent('ascend-admin:client:alert', source, alert) end
    end
end

-- Events

-- Not a framework callback: those keep one waiting answer per name, so clicking two players quickly
-- could show one player's details on the page of the other. Here every question has its own number.
RegisterNetEvent('ascend-admin:server:panel', function(id, name, data)
    local src = source
    if type(id) ~= 'number' or type(name) ~= 'string' then return end

    local function reply(answer)
        TriggerClientEvent('ascend-admin:client:panelReply', src, id, answer)
    end

    if not requests[name] or not isAllowed(src, PanelConfig.open) then
        return reply({ ok = false, error = 'You are not allowed to do that.' })
    end

    local ok, result = pcall(requests[name], src, type(data) == 'table' and data or {})
    if ok then return reply({ ok = true, data = result }) end
    if type(result) == 'table' and result.reason then return reply({ ok = false, error = result.reason }) end

    print(('^1Admin panel, %s: %s^0'):format(name, result))
    reply({ ok = false, error = 'Something went wrong. The server console says what.' })
end)

RegisterNetEvent('ascend-admin:server:stoppedSpectating', function()
    local world = spectators[source]
    if not world then return end

    spectators[source] = nil
    Ascend.Functions.SetPlayerBucket(source, world)
end)

AddEventHandler('playerDropped', function()
    spectators[source] = nil
end)

AddEventHandler('onResourceStop', function(resourceName)
    if resourceName ~= GetCurrentResourceName() then return end

    for source, world in pairs(spectators) do
        SetPlayerRoutingBucket(source, world)
    end
end)
