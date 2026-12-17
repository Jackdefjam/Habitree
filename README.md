# 盆栽 Habitree – a papercraft habit garden

A self-hosted tracker for the habits you want to let go of – and the good ones you want to
build. Every habit you quit is a paper bonsai that grows in real time for as long as you stay
away from it. A slip makes the leaves fall and the tree starts again as a seed – your best
streak, achievements and garden stay. Every good habit is a plant you water with a daily check.

## What's inside

**Start page** – the app opens on a hub. Through open shōji doors you see your garden as it looks
right now: time of day, the real weather, every tree and decoration. When the app starts, the doors
slide open; *Enter the garden* (or a tap on the window) walks you in. Next to it, *Today* lists your
good habits with a *Water* button each, and what is waiting in the garden: a tricky hour coming up
(with your if-then plan), trees growing wild, a visitor with a wish, a reached savings goal, new
decorations, a stage that is close. Below, every tree with its running streak and the way to its
next stage – tap one for the workbench, or the little gate to see it in the garden. Wooden plaques
lead to the calendar, achievements, insights, herbarium and savings goals. `#garden`, `#trees` …
at the end of the address open that view directly.

![The start page: the garden through open shōji doors, today, and every tree](docs/home.jpg)

**33 growth stages** – fast at first (10 min, 30 min, 1 h, 2 h …) when quitting is hardest,
slower later (… 6 months, 1 year, 2 years, 3 years). Every stage changes something visible:
seed → hook → seed leaves → sapling → branches → layered leaf pads → surface roots → moss →
blossoms → deadwood → a paper crane → golden leaves. The pot is upgraded five times
(kraft cup → terracotta → slate → indigo glaze → celadon → black & gold).

**Garden** – a cut-paper diorama with all your trees. Tap *Arrange garden* to drag trees
and decorations around (further back = smaller), flip them, or put them away.

**55 achievements** in eight groups (streaks, growing, garden, care, resilience, time, money
kept, mastery). Each one unlocks something: around 40 garden decorations (stone lantern, red
bridge, pagoda, torii, koi pond, tea house, moon gate, lucky cat, paper crane, watering can,
iris bed, bird house, daruma, wind chime, paper parasol, moon rabbit …), streams, five horizons,
one of four extra leaf colours or a frame for your trees. Achievements are permanent – a slip
never takes them away.

**Good habits** – you don't only let go, you also build something: training, reading, early to
bed … *+ Plant → Grow* gives the habit its own plant – a moss ball (kokedama), bamboo or a lotus
in a water bowl. Each daily check waters it (*Water it – done today*, with a forgotten day
added afterwards in one tap) and it grows through 14 stages by the number of checks, up to
flowers and blossoms. Goals can be *every day* or *a few times a week*; the streak counts days
or weeks in a row. A plant never dies – left without water it only looks a little dry. Plants
stand on the shelf and in the garden next to your trees, have their own story with a calendar,
and can remind you on your phone at a chosen hour (only if it is not done yet).

![A good habit: the moss ball](docs/good.jpg)

**Shortcuts and NFC stickers** – check a plant off without opening the app. In the plant's story,
*Create a link* gives it a secret address (`/q/…`):
- **iPhone:** a shortcut with the action *Get Contents of URL* (method POST) – then
  *"Hey Siri, Reading done"*, a button on the home screen, or an NFC automation.
- **Android:** write the link onto an NFC sticker (e.g. with NFC Tools). Holding the phone to it
  opens a small page that checks the plant off.
- **Home Assistant, Stream Deck, curl:** `curl -X POST http://<nas-ip>:6620/q/<secret>` – the
  answer is one line of text.

The link works without the password – whoever has it can check off that one plant, nothing
else. *New link* retires the old one at once. Link previews in chats don't check anything off;
only a POST or a browser that runs the page does.

**Calendar** – a month view of every day: clean days, slips, which good habits were done,
achievements. Tap a day to see what happened (slip times and triggers, cravings ridden out, the
day of each streak, new stages, care, visitor orders); filter by one tree or plant.

![Calendar](docs/calendar.jpg)

**Year in review** – from December to the end of January a ribbon invites you to look back
(any time under *Insights*): pages to leaf through with your longest streak, money kept and
time reclaimed, slips, cravings ridden out and the quietest month, the whole year day by day, checks, achievements
and care – and a **time-lapse** of a tree growing from seed to today, with every shaping you
gave it and the seasons it went through. The time-lapse can be saved as a video (it shows the
tree, the stages and the dates, no names).

![Year in review](docs/review.jpg)

**SOS button** – when a craving hits, tap *Craving? Breathe with me* on the workbench (or
*SOS* in a tree's story). Ten quiet minutes with a breathing ring (in 4 · hold 4 · out 6), your
tree up close, your reason, how close the next stage is and what you have kept so far. *The
craving has passed* counts it as ridden out; *I gave in* opens the slip dialog, no judgement.
Ridden-out cravings show up in the tree's story, the calendar, the year in review and the weekly
look back – and two achievements wait for them.

<img src="docs/sos.jpg" width="380" alt="The SOS button">

**Herbarium** – a slip ends a streak, but it never erases it: every streak of a day or more is
pressed like a leaf and kept – the tree as it looked on its last day, with its length, stage
and dates. Open it from the workbench (*❧ Herbarium*) or from a tree's story, and filter by tree.

![The herbarium](docs/herbarium.jpg)

**If-then plans** – decide in advance what you will do when it gets hard: *If I get stressed
in the evening, then I go outside for ten minutes.* Up to three plans per tree, with ideas taken
from your own slip triggers. They are in the tree's story and on the SOS screen, right when
you need them.

**Tricky times** – Habitree looks at your slips of the last half year. If they cluster at one
time of day (and perhaps on certain weekdays), the tree's story says so (*Often hard: Fri, Sat ·
21:00–23:00*), the workbench shows a quiet note from half an hour before, and your phone gets
a heads-up with your plan. Tapping it opens the SOS screen for that tree. In discreet mode the
message carries neither the tree's name nor your plan.

![An if-then plan and the heads-up on the workbench](docs/plan.jpg)

**Trusted person** – add someone you can reach under ⚙ Settings → *When it gets hard*. The SOS
screen then has *Call* and *Write* buttons (SMS or WhatsApp, with a message you prepared), and
"I call …" becomes an idea for your plans. The number stays on your server.

**A short look back after a slip** – right after you log a slip, Habitree asks two gentle
questions: what was going on, and what would have helped? Your answers turn into a new if-then
plan with one tap. You can skip it, or switch it off for good.

![The SOS screen with the trusted person, and the look back after a slip](docs/lookback.jpg)

**Savings goals** – turn the money you keep into something to look forward to: *New
headphones, €250*. All goals draw from one savings jar – everything your trees have kept since
you planted them, minus what you have treated yourself to (a slip never takes money out). Each
goal shows how much is left and roughly when you will get there; your phone hears when one is
reached. Put the *wish lantern* in your garden: its paper fills with golden light as the next
goal comes closer, and a tap opens your goals.

![Savings goals and the savings jar](docs/goals.jpg)

**Weekly look back** – on Sunday evening your phone gets the week in numbers: days without a
slip, checks, new stages, achievements, cravings ridden out and money kept – never a habit
name. Switch it off or send it right away under ⚙ Settings.

**Sky and weather** – the garden follows the time of day: morning light, a warm sunset and, at
night, the moon in its real phase, stars and lit lanterns (the tea house glows too). Pick your
town under ⚙ Settings → *Sky and weather* and the real weather comes in: rain, drizzle, snow,
fog, thunderstorms with lightning, and trees that sway in strong wind – with matching garden
sounds. The weather comes from [Open-Meteo](https://open-meteo.com) (free, no account); only
the rough position of your town is sent, at most every 20 minutes. Without a town, sunrise and
sunset are estimated from your time zone.

![Sunset, a clear night with the moon, rain and snow](docs/sky.jpg)

**Festivals** – four times a year the collection holds seasonal decorations. They are packed
away when the festival ends (they stay where you put them) and come back the next year, and each
festival has an achievement that can only be earned while it is on:
- *New Year* (24 December – 7 January): kadomatsu, kagami mochi, wish plaques (ema) and a
  lantern string; on New Year's Eve from 6 pm until the end of 1 January paper fireworks rise
  over the horizon.
- *Cherry blossom* (25 March – 15 April): a picnic blanket and blossom lanterns, while petals
  drift through the garden.
- *Tanabata* (1 – 10 July): wish bamboo and paper streamers under the Milky Way.
- *Moon viewing* (15 September – 5 October): moon dumplings and pampas grass under a big
  harvest moon.

![New Year's Eve in the garden](docs/newyear.jpg)

![Cherry blossom, Tanabata and moon viewing](docs/festivals.jpg)

**Garden sounds** – quiet wind with gusts, a wind chime the gusts set ringing, a brook when the
garden has water, the knock of the shishi-odoshi if you placed one, birds by day in spring and
summer, crickets on summer nights. Made live in the browser (no audio files), off by default,
switched on per device with the speaker button; volume under ⚙ Settings.

**Workbench** – all trees stand on a wooden shelf; tap one and it hops onto the workbench,
where care, story and “I slipped” are one tap away. Swipe or use ← → to switch trees, and tap
the tree to hear what it has to say (how long until its next stage, your reason, money kept …).

**Frames** – give each tree and plant its own frame on the shelf and the workbench (*Edit* →
*Frame on the workbench*). The paper mat is there from the start; achievements unlock a wooden
frame, bamboo, shoji, black and vermilion lacquer, a hanging scroll, a round moon window and a
gold frame.

![Framed trees on the shelf, and a hanging scroll on the workbench](docs/frames.jpg)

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
your streaks are getting longer, and a tip for your biggest trigger. Pick a year or *All time*
above the charts.

**Statistics** – the top of *Insights* puts the main numbers of the chosen year next to the same
days of the year before: slips, days without a slip, average and longest streak, the last 30 days,
and cravings ridden out (or money kept). Below come slips per month, with last year as a line (or a
three-month average under *All time*); how long your streaks last – the share that made it to day
1, 3, 7, 14, 30 … (counted the Kaplan–Meier way, so a streak that is still running counts as far as
it got), with the typical length and, only when the numbers clearly show it, the riskiest days; the
week at a glance (weekday × time of day); and, with several trees, a table that puts them side by
side (tap a row to see only that tree). *Export* downloads every slip or every streak of the current
view as CSV, and the year in review counts the days without a slip.

![Main numbers next to last year, and slips per month](docs/stats.jpg)

![How long streaks last, and the week at a glance](docs/streaks.jpg)

**What it was** – for trees like fast food, alcohol or sweets, switch on *When I log a slip, ask
what it was* (*Edit* → *What it was*) and keep a short list of your own: McDonald's, chips, beer …
(ideas come from the tree's name). After a slip you tap what it was, or type something new, which
joins the list. Under *Insights* this adds up to a ranking with shares, a month-by-month chart, the
usual weekday and time of day for each thing, and a comparison with the year before (the same
stretch of the year while it is still running). Older slips can be filled in from the tree's story
(✎), the year in review names the top three, and *Export → Slips as CSV* downloads every slip of
the current view for Excel or LibreOffice – made in the browser, nothing is sent anywhere.

![What it was: ranking and month by month for one year](docs/what.jpg)

**Phone reminders** – via [ntfy](https://ntfy.sh): when a tree needs care, reaches a new
stage, an achievement unlocks, a visitor arrives or a good habit is still open at its reminder
hour, a heads-up before a time that is often hard, a savings goal is reached – and on Sunday
evening a look back at your week. Quiet hours, and a discreet mode that never shows habit names (on by default).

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
The backup includes good habits and their checks.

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
2. In the Docker app: **Project → Create**, name `habitree`, storage location `docker/habitree`,
   paste the content of [`docker-compose.yml`](docker-compose.yml) and replace `change-me` with
   your own password. Its line `./data:/data` keeps your garden in `docker/habitree/data` –
   keep it, or an update starts with an empty garden (see below).
3. Deploy, then open `http://<nas-ip>:6620`.

**Updating:** Docker → Project `habitree` → pull the image again / redeploy.
On the command line: `docker compose pull && docker compose up -d`.

**Build it yourself instead:** `docker compose -f docker-compose.build.yml up -d --build`

**Updating from the first version ("bonsai"):** stop and remove the old `bonsai` container,
then use its `data` folder for Habitree (copy `garden.json` into the new project's `data` folder).
Your habits are kept; achievements for your past streaks are unlocked automatically on first start.

**Your data** is `./data/garden.json` inside the project folder. Include it in your NAS backups.

**Your garden survives updates only with a folder of its own.** An update recreates the
container. Without a folder from the NAS (or a named volume) for `/data`, Docker kept the
garden inside the old container, and the new one starts empty. Habitree checks this when it
starts: a red note at the top of the page says so, with the steps to fix it, and the container
log shows a warning. As a second safety net, each browser keeps a copy of the last garden it
saw; when Habitree starts with a new, empty garden, it offers to bring it back.

Moving a container that has no folder yet: download a backup (⚙ Settings), set Habitree up as a
project as above (or give the container a NAS folder for `/data`), start it and restore the
backup – or answer "Bring it back" when the browser offers its copy.

## Phone reminders (ntfy)

1. Install the **ntfy** app (Android / iPhone).
2. In Habitree: **⚙ Settings → Reminders on your phone**, tick *Send notifications*, press
   *Random* for a hard-to-guess topic, check the address that should open when you tap a
   notification, then *Send a test*.
3. In the ntfy app: subscribe to the same server and topic.

With `https://ntfy.sh` it works everywhere without setup – anyone who knows the topic could
read the messages, which is why *Discreet* (no habit names) is on by default. The weekly look
back on Sunday evening (19:00, or a little earlier if your quiet hours start before that) only
ever contains numbers.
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
top stage, trees that need care, achievements, money kept, and how many good-habit plants
were watered today (`plantsDone`, e.g. `2/3`).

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
            - field: plantsDone
              label: Watered today
            - field: achievements
              label: Achievements
```

## Lab Dash

For [Lab Dash](https://github.com/AnthonyGress/lab-dash), the folder [`labdash/`](labdash/) holds the
logo ready to upload as a custom icon (`habitree.png`, 512 × 512, transparent corners) and a
short setup guide. For the tile's online dot, use `GET /api/health` as the health-check URL: it
answers `{"ok":true}` without a login and says nothing about your garden.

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
| `WEATHER_URL`, `GEOCODE_URL` | Open-Meteo | Weather and town search, e.g. a self-hosted Open-Meteo (`…/v1/forecast`, `…/v1/search`) |

If you want to reach it from outside your home network, put it behind a VPN
(Tailscale, WireGuard) or a reverse proxy with HTTPS, and set a password.

## Files

```
server.js            API + static server (built-in Node modules only)
public/game.js       rules shared by server and browser: stages, achievements, items
public/bonsai.js     procedural papercraft bonsai (33 stages, 5 pots)
public/plants.js     plants for good habits (moss ball, bamboo, lotus – 14 stages)
public/calendar.js   month calendar and day details
public/review.js     year in review and the time-lapse (with video export)
public/sound.js      garden sounds (Web Audio, generated live)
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

API: `GET /api/health` (no login), `GET /api/state`, `POST /api/habits`, `PUT/DELETE /api/habits/:id`,
`POST /api/good`, `PUT/DELETE /api/good/:id`, `POST /api/good/:id/check` (`{ day, done }`),
`POST /api/habits/:id/relapses`, `DELETE /api/habits/:id/relapses/:rid`, `PUT /api/garden`,
`PUT /api/habits/:id/style`, `POST /api/habits/:id/care`, `POST /api/orders`, `PUT /api/settings`,
`GET /api/backup`, `POST /api/restore` (`?dry=1` only checks the file), `GET /api/backups`,
`GET /api/backups/:name`, `POST /api/backups/:name/restore`, `GET /api/widget`.

**Translations:** every text in the code is English and goes through `t()`. To add a language,
copy `public/lang/de.js`, translate the values, and register it in `public/i18n.js`.
