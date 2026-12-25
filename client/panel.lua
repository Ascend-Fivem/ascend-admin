-- Connects the panel's page (ui/) to the server. Most calls are only passed on to server/panel.lua, which
-- also checks the permissions. Every answer to the page is { ok = true, data = ... } or { ok = false, error = '...' }.

local ANSWER_WITHIN <const> = 9000 -- ms, the page gives up after 10 seconds
local PICK_WITHIN <const> = 110000 -- ms, the page gives up after 120 seconds here
local REACH <const> = 15.0

local LEFT_CLICK <const>, CANCEL <const>, PAUSE <const> = 24, 177, 200

local staff = nil ---@type table? who you are, set by the server when it lets you open the panel

--[[
    Asking the server
--]]

---@type table<integer, promise> by question number
local waiting = {}
local lastQuestion = 0

---@param name string a function in server/panel.lua
---@return { ok: boolean, data: any, error: string? }
local function ask(name, data)
    lastQuestion += 1
    local question, answer = lastQuestion, promise.new()
    waiting[question] = answer

    SetTimeout(ANSWER_WITHIN, function()
        if not waiting[question] then return end
        waiting[question] = nil
        answer:resolve({ ok = false, error = 'The server did not answer in time.' })
    end)

    TriggerServerEvent('ascend-admin:server:panel', question, name, data)
    return Citizen.Await(answer)
end

RegisterNetEvent('ascend-admin:client:panelReply', function(question, reply)
    local answer = waiting[question]
    if not answer then return end

    waiting[question] = nil
    answer:resolve(reply)
end)

for _, name in ipairs({
    'getOverview', 'getPlayers', 'getPlayer', 'getDisconnects', 'getCharacters', 'getVehicles', 'getDoors', 'getJobs',
    'kickPlayer', 'banPlayer', 'giveItem', 'setJob', 'removeJob', 'healSelf',
    'createDoor', 'updateDoor', 'deleteDoor', 'teleportToDoor',
}) do
    RegisterNUICallback(name, function(data, cb)
        cb(ask(name, data))
    end)
end

--[[
    Opening and closing
--]]

local function closePanel()
    SetNuiFocus(false, false)
    SendNUIMessage({ action = 'close' })
end

RegisterNetEvent('ascend-admin:client:openPanel', function(who)
    staff = who
    SetNuiFocus(true, true)
    SendNUIMessage({
        action = 'open',
        data = {
            staff = staff,
            toggles = Toggles,
            spectating = GetSpectatedName(),
            keybinds = { noclip = 'N', invisible = 'I', nametags = 'T' },
        },
    })
end)

RegisterNetEvent('ascend-admin:client:alert', function(alert)
    SendNUIMessage({ action = 'alert', data = alert })
end)

RegisterNUICallback('close', function(_, cb)
    SetNuiFocus(false, false)
    cb({ ok = true })
end)

--[[
    Things only the game on your own computer knows or can do
--]]

RegisterNUICallback('getItems', function(_, cb)
    local items = {}
    for name, item in pairs(Ascend.Shared.Items) do
        items[#items + 1] = { name = name, label = item.label, type = item.type == 'weapon' and 'weapon' or 'item' }
    end
    table.sort(items, function(a, b) return a.label < b.label end)

    cb({ ok = true, data = items })
end)

local flips = {
    noclip = ToggleNoClip,
    invisible = ToggleInvisible,
    nametags = ToggleNames,
    godmode = ToggleGodmode,
    blips = ToggleBlips,
}

RegisterNUICallback('setToggle', function(data, cb)
    local flip = flips[data.toggle]
    if not staff or not flip then return cb({ ok = false, error = 'You are not allowed to do that.' }) end

    if data.toggle == 'noclip' and IsSpectating() then
        return cb({ ok = false, error = 'Stop spectating first.' })
    end

    if Toggles[data.toggle] ~= data.on then flip() end
    cb({ ok = true, data = { on = Toggles[data.toggle] } })
end)

RegisterNUICallback('playerAction', function(data, cb)
    local reply = ask('playerAction', data)
    if not reply.ok then return cb(reply) end

    if data.action == 'marker' then
        SetNewWaypoint(reply.data.x, reply.data.y)
    elseif data.action == 'spectate' then
        local problem = StartSpectating(data.source, reply.data)
        if problem then return cb({ ok = false, error = problem }) end
    end
    cb({ ok = true })
end)

RegisterNUICallback('stopSpectating', function(_, cb)
    StopSpectating()
    cb({ ok = true })
end)

---@param flags integer 2 is vehicles, 1 + 16 is the map and objects
---@return integer? entity what is in the middle of your screen
local function getAimedEntity(flags)
    local from, rotation = GetFinalRenderedCamCoord(), GetFinalRenderedCamRot(2)
    local pitch, yaw = math.rad(rotation.x), math.rad(rotation.z)
    local to = from + vector3(-math.sin(yaw) * math.cos(pitch), math.cos(yaw) * math.cos(pitch), math.sin(pitch)) * REACH

    local ray = StartExpensiveSynchronousShapeTestLosProbe(from.x, from.y, from.z, to.x, to.y, to.z, flags, PlayerPedId(), 4)
    local _, _, _, _, entity = GetShapeTestResult(ray)
    if entity == 0 or not DoesEntityExist(entity) then return nil end
    return entity
end

--[[
    Vehicles
--]]

local seatNames = { [-1] = 'Driver', [0] = 'Front passenger', [1] = 'Rear left', [2] = 'Rear right' }

---@return string? seat nil when you are not in it
local function getOwnSeat(vehicle)
    local ped = PlayerPedId()
    if GetVehiclePedIsIn(ped, false) ~= vehicle then return nil end

    for seat = -1, GetVehicleMaxNumberOfPassengers(vehicle) - 1 do
        if GetPedInVehicleSeat(vehicle, seat) == ped then return seatNames[seat] or ('Seat %s'):format(seat + 2) end
    end
end

local function getFuel(vehicle)
    if GetResourceState('ascend-fuel') ~= 'started' then return GetVehicleFuelLevel(vehicle) end
    return exports['ascend-fuel']:GetFuel(vehicle)
end

RegisterNUICallback('getVehicle', function(data, cb)
    local netId = data.netId
    if not netId then
        local vehicle = GetVehiclePedIsIn(PlayerPedId(), false)
        if vehicle == 0 then vehicle = getAimedEntity(2) end
        if not vehicle then return cb({ ok = true }) end

        if not NetworkGetEntityIsNetworked(vehicle) then
            return cb({ ok = false, error = 'That vehicle is only scenery on your own screen.' })
        end
        netId = NetworkGetNetworkIdFromEntity(vehicle)
    end

    local reply = ask('getVehicle', { netId = netId })
    local vehicle = NetworkDoesNetworkIdExist(netId) and NetworkGetEntityFromNetworkId(netId) or 0
    if reply.data and vehicle ~= 0 then
        reply.data.seat = getOwnSeat(vehicle)
        reply.data.fuel = reply.data.fuel or getFuel(vehicle)
    end
    cb(reply)
end)

RegisterNUICallback('vehicleAction', function(data, cb)
    if data.action == 'customs' and GetResourceState('ascend-mechanicjob') ~= 'started' then
        return cb({ ok = false, error = 'Customs needs ascend-mechanicjob to be running.' })
    end

    local reply = ask('vehicleAction', data)
    cb({ ok = reply.ok, error = reply.error })

    if reply.ok and data.action == 'customs' then
        closePanel()
        TriggerEvent('ascend-mechanicjob:client:adminCustoms', data.netId)
    end
end)

local vehicleActions = {}

function vehicleActions.repair(vehicle)
    local engine = math.max(GetVehicleEngineHealth(vehicle), 800.0)
    SetVehicleFixed(vehicle)
    SetVehicleDeformationFixed(vehicle)
    SetVehicleUndriveable(vehicle, false)
    SetVehicleEngineHealth(vehicle, engine)
end

function vehicleActions.repairFull(vehicle)
    SetVehicleFixed(vehicle)
    SetVehicleDeformationFixed(vehicle)
    SetVehicleUndriveable(vehicle, false)
    SetVehicleEngineHealth(vehicle, 1000.0)
    SetVehicleDirtLevel(vehicle, 0.0)
end

function vehicleActions.repairEngine(vehicle)
    SetVehicleEngineHealth(vehicle, 1000.0)
    SetVehicleUndriveable(vehicle, false)
end

function vehicleActions.fuel(vehicle)
    if GetResourceState('ascend-fuel') ~= 'started' then return SetVehicleFuelLevel(vehicle, 100.0) end
    exports['ascend-fuel']:SetFuel(vehicle, 100.0)
end

function vehicleActions.alarm(vehicle)
    SetVehicleAlarm(vehicle, true)
    SetVehicleAlarmTimeLeft(vehicle, 30000)
    StartVehicleAlarm(vehicle)
end

function vehicleActions.explode(vehicle)
    NetworkExplodeVehicle(vehicle, true, false, false)
end

-- The server sends this to the player the game made responsible for the vehicle, which is not always the admin
RegisterNetEvent('ascend-admin:client:vehicleAction', function(netId, action)
    if not NetworkDoesNetworkIdExist(netId) then return end
    vehicleActions[action](NetworkGetEntityFromNetworkId(netId))
end)

--[[
    Picking a door in the world
--]]

local function showHelp(message)
    BeginTextCommandDisplayHelp('STRING')
    AddTextComponentSubstringPlayerName(message .. '~n~~INPUT_ATTACK~ Choose~n~~INPUT_CELLPHONE_CANCEL~ Cancel')
    EndTextCommandDisplayHelp(0, false, false, -1)
    DrawRect(0.5, 0.5, 0.002, 0.0036, 255, 255, 255, 200)
end

---Where the door is when it is shut, also if it is open right now
local function getPlacement(object)
    local model, coords = GetEntityModel(object), GetEntityCoords(object)

    if not DoorSystemFindExistingDoor(coords.x, coords.y, coords.z, model) then
        AddDoorToSystem('ascend_admin_pick', model, coords.x, coords.y, coords.z, false, false, false)
        DoorSystemSetDoorState('ascend_admin_pick', 4, false, false)
        Wait(100)
        coords = GetEntityCoords(object)
    end

    local placement = { modelHash = model, coords = { x = coords.x, y = coords.y, z = coords.z }, heading = GetEntityHeading(object) }
    if IsDoorRegisteredWithSystem('ascend_admin_pick') then
        DoorSystemSetDoorState('ascend_admin_pick', 0, false, false)
        RemoveDoorFromSystem('ascend_admin_pick')
    end
    return placement
end

---@param message string shown in the corner
---@param giveUpAt integer
---@return integer? object nil when you cancel or take too long
local function aimAtDoor(message, giveUpAt)
    local outlined, chosen

    while GetGameTimer() < giveUpAt do
        Wait(0)
        DisablePlayerFiring(PlayerId(), true)
        DisableControlAction(0, LEFT_CLICK, true)
        DisableControlAction(0, CANCEL, true)
        DisableControlAction(0, PAUSE, true)
        showHelp(message)

        local aimed = getAimedEntity(1 + 16)
        if aimed and GetEntityType(aimed) ~= 3 then aimed = nil end
        if aimed ~= outlined then
            if outlined and DoesEntityExist(outlined) then SetEntityDrawOutline(outlined, false) end
            if aimed then SetEntityDrawOutline(aimed, true) end
            outlined = aimed
        end

        if IsDisabledControlJustPressed(0, CANCEL) then break end
        if aimed and IsDisabledControlJustPressed(0, LEFT_CLICK) then
            chosen = aimed
            break
        end
    end

    if outlined and DoesEntityExist(outlined) then SetEntityDrawOutline(outlined, false) end
    return chosen
end

RegisterNUICallback('pickDoor', function(data, cb)
    local giveUpAt = GetGameTimer() + PICK_WITHIN
    SetNuiFocus(false, false)

    local first = aimAtDoor(data.double and 'Aim at the first half of the door' or 'Aim at the door', giveUpAt)
    local second = first and data.double and aimAtDoor('Aim at the other half of the door', giveUpAt)

    SetNuiFocus(true, true)
    if not first or data.double and not second then return cb({ ok = true }) end
    if first == second then return cb({ ok = false, error = 'You picked the same door twice.' }) end

    cb({ ok = true, data = { getPlacement(first), second and getPlacement(second) or nil } })
end)

AddEventHandler('onResourceStop', function(resourceName)
    if resourceName == GetCurrentResourceName() then SetNuiFocus(false, false) end
end)
