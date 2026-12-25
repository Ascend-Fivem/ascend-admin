-- Variables

local blockedPeds = {
    'mp_m_freemode_01',
    'mp_f_freemode_01',
    'tony',
    'g_m_m_chigoon_02_m',
    'u_m_m_jesus_01',
    'a_m_y_stbla_m',
    'ig_terry_m',
    'a_m_m_ktown_m',
    'a_m_y_skater_m',
    'u_m_y_coop',
    'ig_car3guy1_m',
}

---@class SpectateSession
---@field target integer server id
---@field name string
---@field from vector3 where you go back to
---@field stopped boolean?

---@type SpectateSession?
local spectating = nil

-- Spectating

function IsSpectating()
    return spectating ~= nil
end

---@return string? name
function GetSpectatedName()
    return spectating and spectating.name
end

---@return integer? ped nil when they are too far away for the game to know them
local function getPedOf(serverId)
    local player = GetPlayerFromServerId(serverId)
    if player == -1 then return nil end

    local ped = GetPlayerPed(player)
    return ped ~= 0 and ped or nil
end

local function setHidden(ped, hidden)
    FreezeEntityPosition(ped, hidden)
    SetEntityCollision(ped, not hidden, true)
    SetEntityInvincible(ped, hidden)
    SetEntityVisible(ped, not hidden and not Toggles.invisible, false)
    NetworkSetEntityInvisibleToNetwork(ped, hidden)
end

---Your own ped stays out of sight below the player, or the game stops sending you what happens around them
local function follow(ped, targetCoords)
    SetEntityCoordsNoOffset(ped, targetCoords.x, targetCoords.y, targetCoords.z - 10.0, false, false, false)
end

function StopSpectating()
    local session = spectating
    if not session or session.stopped then return end
    session.stopped = true

    DoScreenFadeOut(250)
    Wait(250)
    if spectating ~= session then return end -- already watching someone else

    local ped = PlayerPedId()
    NetworkSetInSpectatorMode(false, ped)
    TriggerServerEvent('ascend-admin:server:stoppedSpectating')
    SetEntityCoordsNoOffset(ped, session.from.x, session.from.y, session.from.z, false, false, false)

    local giveUpAt = GetGameTimer() + 5000
    while spectating == session and not HasCollisionLoadedAroundEntity(ped) and GetGameTimer() < giveUpAt do
        Wait(50)
    end
    if spectating ~= session then return end

    spectating = nil
    setHidden(ped, false)
    DoScreenFadeIn(500)
    SendNUIMessage({ action = 'spectating', data = {} })
end

---@param target integer server id
---@param coords vector3 where they are now
---@return string? problem
function StartSpectating(target, coords)
    if target == GetPlayerServerId(PlayerId()) then return 'You cannot spectate yourself.' end
    if Toggles.noclip then ToggleNoClip() end

    local ped = PlayerPedId()
    local session = { target = target, name = ('ID %s'):format(target), from = spectating and spectating.from or GetEntityCoords(ped) }
    if spectating then NetworkSetInSpectatorMode(false, ped) end
    spectating = session

    DoScreenFadeOut(250)
    Wait(250)
    if spectating ~= session then return end

    setHidden(ped, true)
    follow(ped, coords)

    local giveUpAt = GetGameTimer() + 5000
    while spectating == session and not getPedOf(target) and GetGameTimer() < giveUpAt do
        Wait(100)
    end
    if spectating ~= session or session.stopped then return end

    local targetPed = getPedOf(target)
    if not targetPed then
        StopSpectating()
        return 'The game could not load that player. Try again.'
    end

    session.name = GetPlayerName(GetPlayerFromServerId(target))
    NetworkSetInSpectatorMode(true, targetPed)
    DoScreenFadeIn(500)
    SendNUIMessage({ action = 'spectating', data = { name = session.name } })

    CreateThread(function()
        while spectating == session and not session.stopped do
            targetPed = getPedOf(target)
            if not targetPed then
                Ascend.Functions.Notify(('%s left or went too far away'):format(session.name), 'error')
                return StopSpectating()
            end

            setHidden(ped, true)
            follow(ped, GetEntityCoords(targetPed))
            Wait(500)
        end
    end)
end

AddEventHandler('onResourceStop', function(resourceName)
    if resourceName ~= GetCurrentResourceName() or not spectating then return end

    local ped = PlayerPedId()
    NetworkSetInSpectatorMode(false, ped)
    SetEntityCoordsNoOffset(ped, spectating.from.x, spectating.from.y, spectating.from.z, false, false, false)
    setHidden(ped, false)
    DoScreenFadeIn(0)
end)

-- Events

RegisterNetEvent('ascend-admin:client:spectate', function(target, coords)
    if spectating then return StopSpectating() end

    local problem = StartSpectating(target, coords)
    if problem then Ascend.Functions.Notify(problem, 'error') end
end)

RegisterNetEvent('ascend-admin:client:SendReport', function(name, src, msg)
    TriggerServerEvent('ascend-admin:server:SendReport', name, src, msg)
end)

local function getVehicleFromVehList(hash)
    for _, v in pairs(Ascend.Shared.Vehicles) do
        if hash == v.hash then
            return v.model
        end
    end
end



RegisterNetEvent('ascend-admin:client:SaveCar', function()
    Ascend.Functions.TriggerCallback('ascend-admin:isAdmin', function(isAdmin)
        if not isAdmin then return end
        local ped = PlayerPedId()
        local veh = GetVehiclePedIsIn(ped)

        if veh ~= nil and veh ~= 0 then
            local plate = Ascend.Functions.GetPlate(veh)
            local props = Ascend.Functions.GetVehicleProperties(veh)
            local hash = props.model
            local vehname = getVehicleFromVehList(hash)
            if Ascend.Shared.Vehicles[vehname] ~= nil and next(Ascend.Shared.Vehicles[vehname]) ~= nil then
                TriggerServerEvent('ascend-admin:server:SaveCar', props, Ascend.Shared.Vehicles[vehname], GetHashKey(veh), plate)
            else
                Ascend.Functions.Notify(Lang:t('error.no_store_vehicle_garage'), 'error')
            end
        else
            Ascend.Functions.Notify(Lang:t('error.no_vehicle'), 'error')
        end
    end)
end)

local function LoadPlayerModel(skin)
    RequestModel(skin)
    while not HasModelLoaded(skin) do
        Wait(0)
    end
end

local function isPedAllowedRandom(skin)
    local retval = false
    for _, v in pairs(blockedPeds) do
        if v ~= skin then
            retval = true
        end
    end
    return retval
end

RegisterNetEvent('ascend-admin:client:SetModel', function(skin)
    Ascend.Functions.TriggerCallback('ascend-admin:isAdmin', function(isAdmin)
        if not isAdmin then return end
        local ped = PlayerPedId()
        local model = GetHashKey(skin)
        SetEntityInvincible(ped, true)

        if IsModelInCdimage(model) and IsModelValid(model) then
            LoadPlayerModel(model)
            SetPlayerModel(PlayerId(), model)

            if isPedAllowedRandom(skin) then
                SetPedRandomComponentVariation(ped, true)
            end

            SetModelAsNoLongerNeeded(model)
        end
        SetEntityInvincible(ped, false)
    end)
end)

RegisterNetEvent('ascend-admin:client:SetSpeed', function(speed)
    Ascend.Functions.TriggerCallback('ascend-admin:isAdmin', function(isAdmin)
        if not isAdmin then return end
        local ped = PlayerId()
        if speed == 'fast' then
            SetRunSprintMultiplierForPlayer(ped, 1.49)
            SetSwimMultiplierForPlayer(ped, 1.49)
        else
            SetRunSprintMultiplierForPlayer(ped, 1.0)
            SetSwimMultiplierForPlayer(ped, 1.0)
        end
    end)
end)

RegisterNetEvent('ascend-admin:client:GiveNuiFocus', function(focus, mouse)
    SetNuiFocus(focus, mouse)
end)

local performanceModIndices = { 11, 12, 13, 15, 16 }
function PerformanceUpgradeVehicle(vehicle, customWheels)
    customWheels = customWheels or false
    local max
    if DoesEntityExist(vehicle) and IsEntityAVehicle(vehicle) then
        SetVehicleModKit(vehicle, 0)
        for _, modType in ipairs(performanceModIndices) do
            max = GetNumVehicleMods(vehicle, tonumber(modType)) - 1
            SetVehicleMod(vehicle, modType, max, customWheels)
        end
        ToggleVehicleMod(vehicle, 18, true) -- Turbo
        SetVehicleFixed(vehicle)
    end
end

RegisterNetEvent('ascend-admin:client:maxmodVehicle', function()
    Ascend.Functions.TriggerCallback('ascend-admin:isAdmin', function(isAdmin)
        if not isAdmin then return end
        local vehicle = GetVehiclePedIsIn(PlayerPedId())
        PerformanceUpgradeVehicle(vehicle)
    end)
end)
