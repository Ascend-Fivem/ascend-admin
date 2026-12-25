-- What staff can turn on and off. Kept in one place so the panel, the old menu and the commands agree.
-- noclip.lua and blipsnames.lua have the functions for the other three.

Toggles = {
    noclip = false,
    invisible = false,
    nametags = false,
    godmode = false,
    blips = false,
}

---Remembers it and shows it in the panel
---@param name string a key of Toggles
---@param on boolean
function SetToggle(name, on)
    Toggles[name] = on
    SendNUIMessage({ action = 'toggles', data = { [name] = on } })
end

function ToggleInvisible()
    SetToggle('invisible', not Toggles.invisible)
    SetEntityVisible(PlayerPedId(), not Toggles.invisible, false)
end

function ToggleGodmode()
    SetToggle('godmode', not Toggles.godmode)
    if not Toggles.godmode then return end

    CreateThread(function()
        while Toggles.godmode do
            SetPlayerInvincible(PlayerId(), true)
            Wait(0)
        end
        SetPlayerInvincible(PlayerId(), false)
    end)
end
