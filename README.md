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

**37 achievements** in seven groups (streaks, garden, care, resilience, time, money kept, mastery).
Each one unlocks something: 26 garden decorations (stone lantern, red bridge, pagoda, torii,
koi pond, tea house, moon gate, lucky cat, paper crane, karikomi shrubs, display stand …),
streams, five horizons or one of
three extra leaf colours.
Achievements are permanent – a slip never takes them away.

**Workbench** – all trees stand on a wooden shelf; tap one and it hops onto the workbench,
where care, story and “I slipped” are one tap away. Swipe or use ← → to switch trees, and tap
the tree to hear what it has to say (how long until its next stage, your reason, money kept …).

**Shape your own tree** – every tree can be styled over the years, like a real bonsai:
*Prune* branches (their side branches go with them; even the crown can come off), *Trim* or
*Fill* single leaf pads, *Wire* branches up or down, set the trunk's lean, movement and
height, and pick any pot the tree has already earned. A preview slider shows how the design
looks at later stages – you can even plan branches that have not grown yet. The tree keeps
your design as it grows (and after a slip).
Nothing is final: undo / redo every step, cancel without saving, go *Back to natural growth*,
or restore any of the last twelve saved versions.

**Care mode** – inspired by *Bonsai Barber*: every few hours a little wild growth appears –
stray shoots, suckers at the base, dead leaves, weeds in the pot. Open *Care*, pick the
shears or the tweezers and snip or pluck until the tree is perfectly groomed again
(swipe through shoots or just tap them).

**Horizons & streams** – six animated backdrops (dawn hills, Mount Fuji, moonlit night with
fireflies, autumn leaves, falling sakura petals, the coast with waves and a sailboat) and
streams you draw right into the raked sand. All unlocked through care achievements.

**Seasons** – the garden follows the calendar: fresh buds and butterflies in spring, golden
and red leaves (pines stay green) and falling foliage in autumn, snow on the leaf pads, pots and
hedges plus gentle snowfall in winter. Can be fixed to one season or switched off.

**Shaping orders** – a little homage to *Bonsai Barber*: every eight hours a visitor (Kero the
frog, Maneki the cat, Shika the deer, Tsuru the crane) arrives at your workbench with an
overgrown bush and a wish – a heart, a star, a cloud, a crescent moon … Swipe away everything
that sticks out (with undo), press *Done* and get up to three stars.

**Insights** – patterns in your slips: pick what led to a slip (stress, boredom, tired,
social, low mood, reward, craving, routine, work) or just write a note – notes in German or
English are understood. You see your most common triggers, weekdays and times of day, whether
your streaks are getting longer, and a tip for your biggest trigger.

**Phone reminders** – via [ntfy](https://ntfy.sh): when a tree needs care, reaches a new
stage, an achievement unlocks or a visitor arrives. Quiet hours, and a discreet mode that
never shows habit names (on by default).

**English and German** – the whole app, including achievements, the tree's little chats,
insights and phone reminders, in English or German. It follows the browser by default; pick a
language under ⚙ Settings (it is stored on the server, so every device and the phone
reminders use it).

**Backup** – ⚙ Settings → *Download backup* saves the whole garden as one JSON file: trees,
slips, shapes and their history, achievements, decorations, streams and settings (never your
password or ntfy token). *Restore from a file* shows what is inside before it replaces anything.
On top of that the server keeps a snapshot of each day for two weeks and one right before every
restore (in `data/backups/`), so a restore can always be undone from the same dialog.

![Deutsch](docs/deutsch.jpg)

**Stronger trees** – branches thicken with age and fork into side branches with their own
leaf pads (ramification), like a real bonsai being developed over the years.

Also: live timers, countdown to the next stage, growth path preview, slip log with notes,
streak history, money kept / time reclaimed, optional password, installable on the phone.

No dependencies, no database, no external requests: Node + one JSON file.

![The garden](docs/garden.jpg)

![Trees with live timers and stages](docs/trees.jpg)

![Shaping your own tree](docs/studio.jpg)

![Care mode](docs/care.jpg)

![A shaping order](docs/order.jpg)

![Insights](docs/insights.jpg)

<details>
<summary>All 33 growth stages · achievements</summary>

![Growth stages](docs/stages.jpg)

![Achievements](docs/achievements.jpg)

</details>

## Run on the Ugreen NAS (Docker)

Every push to `main` builds a ready-made image with GitHub Actions
(`ghcr.io/jackdefjam/habitree:latest`, for Intel/AMD and ARM). The container is
started and tested before the image is published.

1. **Once:** allow the NAS to download the image. New images on GitHub are private:
   *Profile → Packages → habitree → Package settings → Change visibility → Public*.
   Only the program becomes public – your code repository and your data stay private.
   (Or keep it private and run `docker login ghcr.io -u Jackdefjam` on the NAS once,
   with a token that has `read:packages` as password.)
2. In the Docker app: **Project → Create**, name `habitree`, paste the content of
   [`docker-compose.yml`](docker-compose.yml) and replace `change-me` with your own password.
3. Deploy, then open `http://<nas-ip>:6620`.

**Updating:** Docker → Project `habitree` → pull the image again / redeploy.
On the command line: `docker compose pull && docker compose up -d`.

**Build it yourself instead:** `docker compose -f docker-compose.build.yml up -d --build`

**Updating from the first version ("bonsai"):** stop and remove the old `bonsai` container,
then use its `data` folder for Habitree (copy `garden.json` into the new project's `data` folder).
Your habits are kept; achievements for your past streaks are unlocked automatically on first start.

**Your data** is `./data/garden.json` inside the project folder. Include it in your NAS backups.

## Phone reminders (ntfy)

1. Install the **ntfy** app (Android / iPhone).
2. In Habitree: **⚙ Settings → Reminders on your phone**, tick *Send notifications*, press
   *Random* for a hard-to-guess topic, check the address that should open when you tap a
   notification, then *Send a test*.
3. In the ntfy app: subscribe to the same server and topic.

With `https://ntfy.sh` it works everywhere without setup – anyone who knows the topic could
read the messages, which is why *Discreet* (no habit names) is on by default.
To keep everything at home, run ntfy on the NAS as well:

```yaml
services:
  ntfy:
    image: binwiederhier/ntfy
    container_name: ntfy
    command: serve
    restart: unless-stopped
    environment:
      - TZ=Europe/Berlin
      - NTFY_BASE_URL=http://<nas-ip>:6630
      - NTFY_UPSTREAM_BASE_URL=https://ntfy.sh   # instant delivery on iPhones
    ports:
      - "6630:80"
    volumes:
      - ./cache:/var/cache/ntfy
```

Then use `http://<nas-ip>:6630` as server in Habitree and in the app. Away from home your
phone only reaches it through a VPN such as Tailscale.

## Homepage dashboard

**Ready-made start page:** the folder [`homepage/`](homepage/) holds a complete
[Homepage](https://gethomepage.dev) setup for the NAS – Habitree and discbox with live numbers,
container status dots, NAS load, search and bookmarks, in the same paper look.
Setup steps (in German) are in [`homepage/README.md`](homepage/README.md).

![Start page](docs/homepage.jpg)

Habitree's part of it is a small JSON endpoint, `GET /api/widget`: trees, longest streak,
top stage, trees that need care, achievements and money kept.

- `?lang=de` or `?lang=en` – language of the durations and stage names
- `?discreet=1` – leaves out every habit name (a start page is often seen by others)
- `?key=…` – needed when `APP_PASSWORD` is set: set `WIDGET_KEY` and pass the same value

```yaml
- Home:
    - Habitree:
        href: http://<nas-ip>:6620
        icon: http://<nas-ip>:6620/icon.svg
        description: Habit garden
        widget:
          type: customapi
          url: http://<nas-ip>:6620/api/widget?lang=en&discreet=1&key=<WIDGET_KEY>
          refreshInterval: 60000
          mappings:
            - field: trees
              label: Trees
            - field: longest
              label: Longest streak
            - field: needCare
              label: Need care
            - field: achievements
              label: Achievements
```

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
| `WIDGET_KEY`   | *(empty)* | Key for `/api/widget` when a password is set |
| `NTFY_URL`, `NTFY_TOPIC`, `NTFY_TOKEN`, `APP_URL` | *(empty)* | Optional defaults for the notification settings (normally set in the app) |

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
public/care.js       care mode (shears and tweezers)
public/studio.js     shaping studio with undo / redo and version history
public/topiary.js    shaping orders
public/insights.js   patterns in slips
public/i18n.js       tiny translation helper (English text is the key)
public/lang/de.js    German
public/app.js        everything else in the UI
public/style.css     paper look
homepage/            ready-made Homepage start page for the NAS
```

API: `GET /api/state`, `POST /api/habits`, `PUT/DELETE /api/habits/:id`,
`POST /api/habits/:id/relapses`, `DELETE /api/habits/:id/relapses/:rid`, `PUT /api/garden`,
`PUT /api/habits/:id/style`, `POST /api/habits/:id/care`, `POST /api/orders`, `PUT /api/settings`,
`GET /api/backup`, `POST /api/restore` (`?dry=1` only checks the file), `GET /api/backups`,
`GET /api/backups/:name`, `POST /api/backups/:name/restore`, `GET /api/widget`.

**Translations:** every text in the code is English and goes through `t()`. To add a language,
copy `public/lang/de.js`, translate the values, and register it in `public/i18n.js`.
