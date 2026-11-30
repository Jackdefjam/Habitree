# 盆栽 Habitree – a papercraft habit garden

A self-hosted tracker for the habits you want to let go of. Every habit is a paper bonsai
that grows in real time for as long as you stay away from it. A slip makes the leaves fall
and the tree starts again as a seed – your best streak, achievements and garden stay.

## What's inside

**33 growth stages** – fast at first (10 min, 30 min, 1 h, 2 h …) when quitting is hardest,
slower later (… 6 months, 1 year, 2 years, 3 years). Every stage changes something visible:
seed → hook → seed leaves → sapling → branches → layered leaf pads → surface roots → moss →
blossoms → deadwood → a paper crane → golden leaves. The pot is upgraded five times
(kraft cup → terracotta → slate → indigo glaze → celadon → black & gold).

**Garden** – a cut-paper diorama with all your trees. Tap *Arrange garden* to drag trees
and decorations around (further back = smaller), flip them, or put them away.

**29 achievements** in six groups (streaks, garden, resilience, time, money kept, mastery).
Each one unlocks something: 26 garden decorations (stone lantern, red bridge, pagoda, torii,
koi pond, tea house, moon gate, lucky cat, paper crane …) or one of three extra leaf colours.
Achievements are permanent – a slip never takes them away.

Also: live timers, countdown to the next stage, growth path preview, slip log with notes,
streak history, money kept / time reclaimed, optional password, installable on the phone.

No dependencies, no database, no external requests: Node + one JSON file.

![The garden](docs/garden.jpg)

![Trees with live timers and stages](docs/trees.jpg)

<details>
<summary>All 33 growth stages · achievements</summary>

![Growth stages](docs/stages.jpg)

![Achievements](docs/achievements.jpg)

</details>

## Run on the Ugreen NAS (Docker)

1. Copy this folder to the NAS, e.g. `/volume1/docker/habitree`.
2. In `docker-compose.yml` set `APP_PASSWORD` (or leave it empty if it only runs in your home network).
3. In the Docker app: **Project → Create**, choose this folder, build & start.
   Or via SSH: `cd /volume1/docker/habitree && docker compose up -d --build`
4. Open `http://<nas-ip>:6620`.

**Updating from the first version ("bonsai"):** replace the files (keep the `data` folder) and rebuild
(`docker compose up -d --build`). If the old container still runs under the name `bonsai`, stop and remove it first. Your habits are kept; achievements for your past streaks
are unlocked automatically on first start.

**Your data** is `./data/garden.json`. Include that folder in your NAS backups.

## Run locally

```
node server.js            # http://localhost:6620   (Node 20+)
```

## Settings (environment variables)

| Variable       | Default   | Meaning                                   |
|----------------|-----------|-------------------------------------------|
| `PORT`         | `6620`    | Port                                      |
| `APP_PASSWORD` | *(empty)* | Password for the garden; empty = no login |
| `CURRENCY`     | `EUR`     | Currency for "money kept"                 |
| `DATA_DIR`     | `/data`   | Where `garden.json` is stored             |

If you want to reach it from outside your home network, put it behind a VPN
(Tailscale, WireGuard) or a reverse proxy with HTTPS, and set a password.

## Files

```
server.js            API + static server (built-in Node modules only)
public/game.js       rules shared by server and browser: stages, achievements, items
public/bonsai.js     procedural papercraft bonsai (33 stages, 5 pots)
public/items.js      papercraft garden decorations
public/paper.js      cut-paper drawing helpers
public/garden.js     garden diorama + arrange mode
public/app.js        everything else in the UI
public/style.css     paper look
```

API: `GET /api/state`, `POST /api/habits`, `PUT/DELETE /api/habits/:id`,
`POST /api/habits/:id/relapses`, `DELETE /api/habits/:id/relapses/:rid`, `PUT /api/garden`.
