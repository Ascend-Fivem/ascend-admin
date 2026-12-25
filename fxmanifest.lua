fx_version 'cerulean'
game 'gta5'
lua54 'yes'
author 'Sanyo'
description 'Provides a menu for server and player management'
version '1.0.0'

ui_page 'ui/dist/index.html' -- built from ui/src, see ui/README.md

shared_scripts {
    '@ascend-base/bridge/qb/names.lua', -- keep first
    '@ascend-base/shared/locale.lua',
    'locales/en.lua',
    'locales/*.lua'
}

client_scripts {
    '@menuv/menuv.lua',
    'client/toggles.lua', -- keep before the other client files
    'client/noclip.lua',
    'client/entity_view.lua',
    'client/blipsnames.lua',
    'client/client.lua',
    'client/events.lua',
    'client/panel.lua',
    'entityhashes/entity.lua',
}

server_scripts {
    '@oxmysql/lib/MySQL.lua',
    'server/config.lua',
    'server/server.lua',
    'server/records.lua',
    'server/panel.lua'
}

files {
    'ui/dist/**/*'
}

dependency 'menuv'

provide 'qb-adminmenu'
