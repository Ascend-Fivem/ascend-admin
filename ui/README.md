# Ascend admin panel

React, Tailwind CSS, Lucide and Recharts. The built page is in `dist`, which is what the game loads.

`/admin` opens it in game. `/adminold` opens the old MenuV menu. Opened in a browser, the panel runs on sample data.

Who may open it, and who may do what in it, is set in `../server/config.lua`.

## Working on it

```
npm install
npm run dev      # live preview in a browser
npm run build    # checks the types, then writes dist
```

Commit `dist`, because the server has no build step. `node_modules` is ignored.

| Where | What |
| --- | --- |
| `src/index.css` | Colours and sizes |
| `src/nui/events.ts` | Every call to Lua and every message from Lua, with its data |
| `src/nui/fetchNui.ts` | Sends the calls. Uses the sample answers in a browser |
| `src/mocks` | Sample data and answers. Never loaded in game |
| `src/views` | One file per page |
| `src/components` | Sidebar, top bar with the quick switches, panels, tables, dialogs |

## Colours

They are at the top of `src/index.css`, written as `red green blue`. Change one there and every page follows.

| Token | Colour | Used for |
| --- | --- | --- |
| `--canvas` | `#0A0A0C` | Window background |
| `--card` | `#121216` | Panels, tables, inputs |
| `--raised` | `#1A1A20` | Hover and active |
| `--line`, `--edge` | `#26262E`, `#3A3A46` | 1px borders, control borders |
| `--accent` | `#DC2626` | Main buttons, active marks |
| `--accent-bright` | `#EF4444` | Chart line, lit indicators |
| `--accent-muted` | `#991B1B` | Quiet red borders and fills, scrollbars |
| `--accent-ink` | `#F87171` | Red text. The other reds are too dark to read on black |
| `--ink`, `--soft`, `--mute` | | Main text, secondary text, labels |
| `--good`, `--warn` | | On duty and reconnected, worn parts |

In a component they are Tailwind classes, for example `bg-card` or `text-accent-ink`.

## How it is connected

```
page  --RegisterNUICallback-->  client/panel.lua  --ascend-admin:server:panel-->  server/panel.lua
page  <----{ ok, data }-------  client/panel.lua  <--ascend-admin:client:panelReply--  server/panel.lua
```

| File | What it does |
| --- | --- |
| `client/panel.lua` | Opens and closes the page, forwards its calls, picks doors, changes vehicles |
| `client/toggles.lua` | Noclip, invisible, god mode, names and blips, shared with the old menu and the commands |
| `client/events.lua` | Spectating |
| `server/panel.lua` | One function per call, named like the call. Checks the permission and everything it was given |
| `server/records.lua` | Player counts, who left, time on duty. Saved with the server's key-value storage |
| `server/config.lua` | Permissions and job plates |
| `ascend-doorlock/admin.lua` | Saves changed doors in `ascend-doorlock/saves/doors.json`. `config.lua` there is never written to |

Every call is answered with `{ ok = true, data = ... }` or `{ ok = false, error = 'Reason shown to the admin' }`. The panel only says something worked after `ok = true`. Lua leaves `nil` out of a table it sends, and the page treats a missing field as "none".

### Adding a call

1. Add its name and data to `src/nui/events.ts`, and a sample answer to `src/mocks/handlers.ts`.
2. Add `function requests.name(source, data)` to `server/panel.lua`. Return the data, or stop with `refuse('Reason')`.
3. Add the name to the list of forwarded calls in `client/panel.lua`.
4. Run `npm run build`.

- **Check permissions on the server for every call.** The panel greys out buttons, but a player can still send the call.
- **Do not send the old `ascend-admin:server:*` events from the panel.** They permanently ban a caller who lacks the permission, and they never say whether the action worked.

### Limits

- Player counts, disconnects and time on duty are counted from the day this was installed.
- There are no VINs on this server, so the vehicle pages leave that out.
- ascend-mechanicjob keeps the wear of five parts, so only those are shown.
- A character has one job and one faction. Setting a new one replaces the old one.
- The game needs a player near a vehicle to change it. If nobody is, the panel says so.
- Job vehicles are recognised by their plate, see `jobPlates` in `server/config.lua`.

## How it behaves

- **State ID** is the player's `citizenid`.
- **Esc** closes one thing at a time: an open dialog, then an open header menu, then the panel.
- **N, I and T** work while the panel is open and you are not typing. For keys that work with it closed, use `RegisterKeyMapping` and send the key names in `session.keybinds`.
- **Screen sizes:** everything grows with the screen height, from 720p to 4K. On ultrawide screens the window is wider but stays centred, so the text does not stretch.
- **Pick in world** hides the panel while the admin aims. Lua has two minutes to answer. Release the NUI focus, then take it back before answering.
- FiveM's browser is about Chrome 103. Avoid newer CSS such as `:has()` and container queries, and stay on Tailwind 3.
