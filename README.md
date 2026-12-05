# Home Board

A shared board for the apartment that runs full screen on a Raspberry Pi and
looks like an iPad home screen: a big clock, widgets, and every app a swipe up away. The
wallpaper follows the real sky, so it's blue during the day, glows at sunset,
and turns to stars at night, with the widgets switching to dark mode after dark.

It has nine widgets, and a Sports page:

- **Calendar.** What's coming up: birthdays, holidays and appointments from your
  Google Calendars. Anyone can add an event on the board or from their phone and
  it goes straight into Google Calendar. It also counts down to the days the house
  is waiting for (finals, a break, the next semester, a trip), shared by every
  screen: the next one sits above the agenda as a big number (three across at the
  large size). Add one with **Count down to this** in the app, or tap the hourglass
  on any event; days that have been stay under **Been and gone** until someone
  removes them.
- **Unspeakable.** The house ledger of things that happened and are never to be
  mentioned again. Every entry sits under a censor bar on the board; tap one and
  it reads out for a few seconds, then blacks itself out again.
  The widget is built to be noticed: it wears one of three looks (a file under
  crime-scene tape, a classified dossier, or an evidence wall of pinned cards and
  red string), stamps SEALED on every screen when something new goes on the
  record, and tells anyone who taps it "Access denied", keeping a public count of
  the people it turned away.
- **Weather.** Today and the next four days, from [Open-Meteo](https://open-meteo.com) (free, no account).
- **Games.** Four in a Row, Reversi, and Dots and Boxes, for two people taking
  turns on the board or one person against the board, plus Blackjack against
  the dealer.
- **Lights.** The ceiling lights, through [Zigbee2MQTT](https://www.zigbee2mqtt.io)
  (set up as in [zigbee_ceiling](https://github.com/NLBoa/zigbee_ceiling)): tap a
  light to switch it, and set times for lights to go on and off by themselves.
- **Roommate Cup.** Roommate Games, the weekly competition at home. It keeps the
  catalog of games, picks each week's games, texts or emails everyone, and keeps
  score. The widget is a small scoreboard.
- **Grocery.** What to pick up at Lidl and Trader Joe's: scan a product's barcode
  or QR code with your phone, or search for it, and it goes on the list with its
  price, how many, and who's asking. The widget shows the total, split by store.
- **Spotify.** What's playing on the household's Spotify account: the cover in a
  circle with the song's name under it. It starts as a slim one-column widget that
  fits the gap beside the clock, and grows to show the artist, album and how far
  through the song it is.
- **Stocks.** The AI Index: the biggest listed AI companies (Nvidia, Microsoft,
  Alphabet, Amazon, Meta, Broadcom, TSMC, AMD, Oracle and Palantir) as one fund.
  A slim strip made for the column beside the clock, and only that size: how far
  the fund has moved today with an arrow, a small line of its day, and each
  company's own move, two at a time.

**Sports** follows Arsenal, Tottenham and Chelsea (Premier League, FA Cup, League
Cup and Champions League), Maryland soccer and Maryland basketball in the Big Ten,
and every Champions League match. It isn't a widget: swipe right on the first home page (or tap the little
football before the page dots) and the Sports page slides in, with the match
that matters most right now, what's coming up, the latest results and a table.
On a day one of the teams plays, a strip under the clock counts down to kickoff
to the second, then shows the score and the minute all through the match. Tap
any match for its match page: the score and who scored, the line-ups on a pitch
with goals, assists, cards and substitutions, the team stats and a timeline.
A basketball game's page is its box score instead: the score by half, every
player's line, and the team stats (before tip-off, both teams' seasons so far
and ESPN's chance of a win).
While a followed team is playing, the Sports app opens straight onto that match.

The home screen has pages you swipe between, like an iPad, and you can arrange
the widgets yourself. The menu button in the top-right corner switches the
theme (Auto, Light, Dark, **Blocks**, a blocky pixel world whose sky follows
the real time of day and whose land follows the real season, with farm animals
wandering by in the daytime and monsters at night, and rain or snow falling when
it really is raining or snowing at home, or **Glass**, an iPadOS-style look
with frosted cards over a soft purple wallpaper, Inter type and iOS-shaped
widgets), adds and removes widgets, and on the board itself exits full screen. Each screen remembers its own theme,
and Glass keeps its own widget arrangement, so switching back leaves the other
layout as it was.

Everything runs on what ships with Raspberry Pi OS: a small Python server
(standard library only) and plain HTML/CSS/JS. There's nothing to install
and no build step.

## Set it up on the Pi

You need Raspberry Pi OS **with desktop**, connected to your home Wi-Fi.

```bash
git clone <this repo> ~/Widget-Board     # or copy the folder over
cd ~/Widget-Board
cp config.example.json config.json       # optional, see "Settings" below
sudo ./pi/install.sh
sudo reboot
```

After the reboot, the board opens full screen by itself. The install script:

- runs the server on boot as a systemd service (`widget-board`), restarting it if it ever stops
- opens Chromium in kiosk mode (no tabs or address bar) when the desktop starts
- installs the color emoji font used for item icons
- turns off screen blanking so the board stays on
- sends sound to the screen's speakers over HDMI, for Zen mode's sounds (log in
  to the desktop before running it, so it can find the sound settings)
- sets up Zigbee for the Lights widget, if a Zigbee USB dongle is plugged in (see "Lights" below)

- adds **Widget Board** to the Pi's app menu, for reopening the board after you exit it

To get out of kiosk mode for maintenance, open the menu (top right) and tap
**Exit to desktop** twice. You can also press **Alt+F4** with a keyboard plugged in.
To bring the board back, pick **Widget Board** from the Pi's app menu, or reboot.

## Using it

- **On the board:** tap a widget to open its app, or swipe up for all of them. On a
  touchscreen an on-screen keyboard appears when you type. Changes show up on
  every screen instantly.
- **On your phone:** open Grocery on the board and scan the QR code under
  "Scan with your phone", or go to `http://<pi-ip>:8080`. You need to be on the
  same Wi-Fi.
- **Unspeakable:** tap + on the Unspeakable widget and write what happened, then
  **Seal**. Tap an entry to read it (it covers itself again after a few seconds),
  and × to strike it from the record (you can undo that too).
  The widget turns away a first tap; tap it twice to get in (the + always
  works). **Look on the board**, at the top of the app, changes the widget's look
  on every screen, from the board or a phone.
- **Calendar:** type what's happening, then fill in as much as you like:
  - **When** — a day button (Today, Tomorrow, the week ahead) or the date picker.
  - **Time** — leave it **All day** and pick how many days it runs, or set a start
    time and tap **30 min / 1 hr / 2 hr / 4 hr** (or set the end time yourself).
  - **Details** — a place and a note, both optional.
  - **Goes on** — which Google calendar it lands on, or **This board**. Only shown
    when more than one is available.
  - **Count down to this** — makes it a countdown instead: just a name and a day,
    shown in big numbers on the widget. The hourglass on an event does the same for
    something already on the calendar.

  Tap × to take an event off; **Undo** puts it back, on Google too. Events from
  calendars you can't write to (Holidays, Birthdays) have no × and say which
  calendar they came from. There's a QR code under "On your phone" for adding
  events from your phone.
- **Pages:** swipe left and right (or tap the dots at the bottom).
- **All apps:** swipe up anywhere on the home screen (the way you'd scroll down
  a page), or scroll down with a mouse. The pages lift away and every app rises
  under your finger, so an app you don't keep as a widget is still one swipe and
  a tap away, without a dock taking room on the screen. Swipe down, tap anywhere
  that isn't an app, or press Escape to go back.
- **Arranging the home screen:** press and hold a widget for half a second (or
  pick **Edit home screen** in the menu). Then drag any widget wherever you want
  it; the others move out of the way. To move it to another page, push it against
  the left or right side of the screen: the pages peek over, and after a moment
  it's carried across (or to a new page past the last one). To resize, pull the
  curved bracket in a widget's bottom-right corner: it stretches with your finger
  and snaps to the nearest size when you let go (Stocks comes in one size, so it
  has no bracket). Tap − to remove a widget, **Add
  widget** to add one, and **Done** when you're finished. Phones show the apps as
  icons rather than widgets, so there's nothing to arrange on one.
- **Games:** tap a game on the Games widget. Choose **2 players** to take turns
  on the board or **vs Computer** to play the board. A game in progress is kept
  (even through the nightly reload) until you start a new one.
- **Blackjack** is you against the dealer, so it has no sides to choose and no
  undo. **Hit** takes a card, **Stand** hands over to the dealer, who draws to 16
  and stands on all 17s. A blackjack is 21 on the first two cards. A session runs
  for twenty hands and keeps the score; **New game** starts a fresh one.
- **Lights:** tap a light on the widget to switch it on or off. Open the app for
  the rest:
  - **Schedules** — tap + and set a time, **Turn on** or **Turn off**, which
    lights (or **All lights**, which includes ones paired later), and the days it
    repeats. Pick no days and it runs once, then switches itself off. The switch
    on each schedule pauses it; tap a schedule to change or delete it.
  - **Turn off again** — a Turn off schedule can also keep the lights off: if
    someone switches one back on (to grab something at night, say), it goes off
    again after 15 min, 30 min or 1 hr, and its tile shows when ("Until 11:45 PM").
    Pick how long to keep watching (the choices show the end time, like 7:00 AM).
    A Turn on schedule for those lights ends the watching early, and so does
    pausing or changing the schedule.
  - **When it gets dark** — the row above the schedules. Switch it on and the
    lights come on by themselves once a day, the first time it gets dark between
    noon and the time you pick (9 PM to midnight). Switch them off again and they
    stay off. Tap it to choose how dark (**Before sunset**, **At sunset** or
    **After sunset**, with today's time for each) and which lights. The board
    works out sunset from `latitude` and `longitude` in `config.json`. With a
    Zigbee light sensor paired (any device that reports illuminance, like many
    motion sensors), you can pick it instead, so a stormy afternoon counts too.
    It has to read dim for a few minutes first, and if it stops reporting the
    sun takes over.
  - **Batteries** — battery-powered switches report their charge. At 30% or
    less, the light's tile shows a battery mark and the percentage, and the
    widget's header says so ("Porch battery low"), so there's time to change the
    batteries before the switch stops answering. ⋯ on a light shows its level and
    when it last reported.
  - **Swap On and Off** — tap ⋯ on a light. Use it if a light comes on when the
    board says Off (a switch paired or wired the other way round). Schedules
    follow the swap too.

  - **Pairing a new switch** — tap + on the Lights widget (or **Pair a Light** in
    the app), then hold the switch's
    button for about 30 seconds until its light blinks fast, and let go. The
    widget counts down the four minutes pairing stays open and shows how the
    switch is getting on; once it's ready, pairing stops and the light appears.
    Tap × to stop early. Pair one switch at a time.

  - **Naming a light** — tap ⋯ on it, tap its name, type, and tap **Done**
    (tapping outside the card keeps the old name). Right after pairing, the
    "added" message has a **Name it** button that does the same. Every screen
    shows the new name, and Zigbee2MQTT is renamed to match (`Kitchen Island`
    becomes `kitchen_island`).

  Until it's named, a light goes by its Zigbee2MQTT name (`bedroom_light` shows
  as **Bedroom**), and a new switch is "Light" plus the end of its address.

  - **Motion sensors** — under the lights in the app. Tap + next to **Motion
    Sensors**, then hold the sensor's pairing button (on some it's a pinhole)
    for about 5 seconds until its light blinks. Any Zigbee sensor that reports `occupancy` (or `presence`) works.
    Each sensor's tile says whether it sees someone now, or how long ago it
    last did, and warns when its battery is low. Tap it to:
    - rename it (the "added" message has **Name it** too);
    - switch on **Turn the screen off when nobody's around** and pick how long
      without motion first (10 min to 1 hr, 30 min to start with). The monitor
      goes dark, but the Pi and the board keep running, and it comes back on
      the moment a sensor sees someone. Tap the dark screen and it wakes too;
      that first tap only wakes it, so it can't switch a light by accident.
      With more than one sensor switched on, the screen stays on while any of
      them sees someone;
    - change the sensor's own settings, when Zigbee2MQTT says it has them: how
      long it waits before saying it's clear, sensitivity. A sensor on batteries
      only listens when it wakes, so wave at it if a change doesn't stick.

    **Test Screen Off** (next to + above the sensors, and in each sensor's
    card) switches the screen off for 5 seconds and back on, so you can check
    it works on the Pi. Under the button, the card says how the board does it
    (`wlopm` on Raspberry Pi OS's Wayland desktop, `xset` on an older X11 one),
    or what's missing. `sudo ./pi/install.sh` installs `wlopm`. If your monitor
    needs something else, put your own commands in `config.json`:
    `"screen": {"off": "...", "on": "..."}` (`"screen": false` turns it off).
- **Roommate Cup:** open it and tap **Roommates** to sign everyone up: a name and
  an email, a phone number, or both. There are no passwords, and screens only ever
  show part of each address and number.
  - **Games** is the catalog. A **General** game is one everyone's about as good
    at. A **Specialized** game is one that one roommate is clearly better at, and
    it stays tied to them. About 3 in every 4 games picked are General.
  - **Game Night** sets the day and time, when the games go out that day (8 AM to
    3 PM), and how many games a night (1 to 3). It runs every week until you pause it.
  - On game day, at that time, the board picks the games and sends each roommate an
    email and/or a text with a link that opens the results on their phone. **Pick
    Now** or **Pick Again** picks early or redraws the games nobody has played yet.
    **Send to Everyone** sends them again (at most every 10 minutes).
  - **Record Result:** tap everyone in the order they finished (leave out anyone
    who didn't play), and **Tied** to share the place above. Anyone can do it on the
    board or from the link on their phone.
  - **Points:** one for every roommate you finish ahead of. In a Specialized game,
    everyone who finishes ahead of its specialist gets **+1**. The top scorer of a
    finished game night gets a crown. Tap someone in the standings to see how they
    got their points.
  - Taking a roommate off removes their email and phone from the Pi straight away
    (**Undo** brings them back until the board restarts). Their past results stay.
- **Grocery:** on your phone, tap **Scan** (on the home screen or in the app) and
  point the camera at a barcode or QR code. Trader Joe's own products have 8-digit
  barcodes, Lidl's 13-digit ones, and newer packaging has a QR code; all of them
  work. The board looks the product up in [Open Food Facts](https://world.openfoodfacts.org)
  (free, no account) for its name and, when someone has reported one, a recent
  price from [Open Prices](https://prices.openfoodfacts.org). Check the price,
  how many, the store and **Who's asking?**, then **Add**; the scanner is ready
  for the next one. Your phone remembers who you are.
  - No barcode, or it isn't found? Start typing in the search bar and it predicts
    what you mean as you go ("marin" offers Marinara Sauce): things you've bought
    before first, then Trader Joe's and Lidl products, then everyday groceries.
    Tap one to add it, or press **Search** for everything online (pick **All**,
    **Trader Joe's** or **Lidl** to narrow it), or **Add "…" as typed**. Typing
    the barcode's digits works too.
  - Every item has a picture: the product's photo from Open Food Facts (kept on
    the Pi), or, if there isn't one, tap the camera on the item and take your own;
    it's remembered for next time. Until then it shows an illustration.
  - Tap an item to change its price, quantity, store or who asked, or to remove it.
    Tick it off as it goes in the cart; **Clear** empties the cart.
  - The panel on the right adds it up: the total, per store, and per person, so
    splitting the bill is easy. Anything scanned once is remembered on the Pi with
    its last price, so next time it fills itself in, even offline.
  - **Live scanning needs HTTPS.** Phone browsers only let a page use the camera
    when it's on `https://` (Tailscale can give the Pi an address like that; see
    `hostname`). On plain `http://` on the home Wi-Fi, **Scan** takes a photo
    instead and reads the code from it.
  - **Texts:** to get a free text when someone else adds to the list, tap **Add
    Your Number** on the Texts card and give your name, US number and carrier
    (T-Mobile, Verizon or Google Fi). A welcome text comes first, so you know it
    works. Adds are gathered until the list has been quiet for a minute (five
    minutes at most), so a basket of scans sends one text, and anything removed or
    bought by then is left out. Tap × next to a name to stop. Screens only show the
    last four digits. The Pi needs an email account to send these; see
    "Grocery: texts" below.
- **Blocks theme:**
  - **Clock:** drawn in blocks, so every digit has its own shape from across
    the room.
  - **Visitors:** a pig, cow, sheep, chicken or wolf wanders by in the
    daytime; a zombie, skeleton, spider or slime comes out at night. Tap one
    and it jumps; press and drag to pick it up and carry it somewhere else.
  - **Seasons:** the land follows the real season: blossom and flowers in
    spring, green in summer, orange trees, leaf piles and pumpkins in autumn,
    snow in winter. South of the equator it's the other way round.
  - **Falling weather:** rain or snow falls while it's actually raining or
    snowing at home (this needs your latitude and longitude in `config.json`).
    Otherwise petals blow past now and then in spring, and leaves in autumn.
  - **Still picture:** turn off **Moving scenery** in the menu.
- **Zen mode:** pick **Zen mode** in the menu, or **Zen** among the apps (swipe
  up). The widgets, clock and status bar fade away and the moving Blocks world
  is all there is, closer up, on any theme. The controls tuck themselves away a
  moment after you pick something (or tap **Hide controls**); tap anywhere to
  bring them back. In Zen you can:
  - **Pick a place:** a meadow dressed for the season, forest, snowy taiga,
    desert, cherry grove, jungle, savanna, swamp, badlands, mushroom isle,
    beach, mountains, ice fields, a cave, a lush cave, a fiery underworld or
    floating isles among the stars, each with its own trees, ground and plants.
  - **Change the mood:** **Rain**, **Snow**, a golden **Sunset**, or a
    **Starry night** with the odd shooting star. The sun moves there like a
    time-lapse. **Now** goes back to the real sky and weather.
  - **Call a visitor:** one of the animals (or a night creature) wanders in and
    stays a few minutes. Tap it and it jumps.
  - **Breathe:** a big pixel sun grows as you breathe in and shrinks as you
    breathe out, for 1, 3 or 5 minutes.
  - **Sounds:** rain, wind, a stream or a crackling campfire, made by the
    browser (no recordings), at Quiet, Normal or Loud. Off until you pick one.
    The screen's own volume buttons turn it up further.
  - **Leave** (or press Escape) brings the home screen back just as it was.
    The board's usual return to the home screen after 90 seconds doesn't
    apply in Zen; it stays until someone leaves it.
- **Menu (top right):** pick a theme, add or remove widgets, or edit the home
  screen. These choices are saved separately on each screen, so your phone can
  have its own theme. Phones don't show widgets, so their menu leaves those
  choices out.
- In kiosk mode, the board goes back to the home screen after 90 seconds
  untouched (two minutes from the Sports page), and it reloads itself once a
  night at 4am to stay fresh.

## Settings

`config.json` is optional; see `config.example.json` for the whole thing:

```json
{ "port": 8080, "latitude": 40.71, "longitude": -74.01, "units": "fahrenheit" }
```

Set your latitude and longitude to get the **weather** and to match the sky's
sunrise and sunset to yours. Without them, the Weather widget asks for them and
the board estimates sunrise and sunset from your timezone (up to an hour off).
`units` is `"fahrenheit"` or `"celsius"` (the default). The weather needs the Pi
to be online; it's fetched at most every 15 minutes and shared by every screen.
Restart after changing settings: `sudo systemctl restart widget-board`.

The ledger and any calendar events kept on the board itself are saved on the Pi in
`data/unspeakable.json` and `data/calendar.json`.
Light schedules, swapped switches and what each motion sensor does are in `data/lights.json`.

### Reaching the board when you're out

By default the board hands phones its address on the home Wi-Fi, so the QR code and
the link under **On your phone** only work at home. To use it from anywhere, put the
Pi and your phones on a [Tailscale](https://tailscale.com) network — it's free for
personal use, opens nothing on your router, and nothing is exposed to the internet:

1. On the Pi: `curl -fsSL https://tailscale.com/install.sh | sh` then `sudo tailscale up`.
2. Install Tailscale on each phone and sign in with the same account.
3. Note the name Tailscale gives the Pi (`tailscale status` shows it, something like
   `widget-board.tailnet-name.ts.net`) and put it in `config.json`:

   ```json
   { "hostname": "widget-board.tailnet-name.ts.net" }
   ```

4. Restart the server. The QR code and the address under **On your phone** now use
   that name, which works at home and on mobile data alike.

`hostname` takes a plain name, a `name:port`, or a full `http://`/`https://` address
(useful if something else is terminating TLS in front of the board). Anything it
can't read is ignored, and the board falls back to its Wi-Fi address.

**Don't put the board on a public address without putting a password in front of
it.** There are no accounts: anyone who can reach it can read and change the
grocery list and the ledger, and — if you've connected Google Calendar — read your
calendars and create or delete events. Tailscale avoids that because only your own
devices can reach the Pi at all. A public tunnel or a forwarded router port does
not, and needs authentication adding first.

Whatever you choose, give the Pi a fixed address on your router (a DHCP
reservation). Otherwise its Wi-Fi address can change and links saved on phones stop
working even at home.

### Google Calendar

The board can read *and* write your Google calendars. Connecting an account is a
one-off job on the Pi:

1. Go to the [Google Cloud console](https://console.cloud.google.com/), make a
   project, and under **APIs & Services** enable the **Google Calendar API**.
2. Under **APIs & Services → OAuth consent screen**, pick **External**, fill in
   the app name and your email, and add yourself as a **Test user**.
3. Under **Credentials**, create an **OAuth client ID** of type **Desktop app**.
   Copy the client ID and secret into `config.json`:

   ```json
   {
     "google": {
       "client_id": "000000000000-yourclient.apps.googleusercontent.com",
       "client_secret": "GOCSPX-yoursecret"
     }
   }
   ```

4. Restart the server, open the **Calendar** app *on the board itself* and tap
   **Connect Google Calendar**. Sign in, say yes, and Google sends you back to
   the board.

The board then shows every calendar on the account — your own, **Birthdays**,
**Holidays in …** — and new events go onto the one marked *New events here*
(change it with the **Goes on** buttons when adding an event). Deleting an event
on the board deletes it in Google.

Connecting has to happen on the board's screen, because Google sends you back to
`http://127.0.0.1:8080`, which only means "the Pi" on the Pi itself. Everything
after that works from any phone on the Wi-Fi. If you'd rather not use a keyboard
on the board, plug one in for the sign-in, or use VNC.

The sign-in is saved in `data/google.json`, readable only by the user the server
runs as. **Disconnect Google** in the app removes it; you can also revoke the
board from your [Google account's app list](https://myaccount.google.com/permissions).

### Stocks

The Stocks widget shows the **AI Index**: ten of the biggest listed AI companies
as one fund. It needs no account and no setup. (OpenAI and Anthropic are private
companies, so they can't be in it.)

- **The index is equal-weighted**: every company counts the same. It stands at
  100 at the previous close, so the big number is simply the average of the
  companies' own moves since then. A company whose price can't be read is left
  out rather than guessed, and if fewer than half can be read the widget says
  **No data** instead of showing a lopsided number.
- **Under the number** it says what the number is: **Today** while the US
  market is open, the trading day of the last close's move (**Fri close**) while
  it's closed, or **Offline** when the
  prices can't be reached and it's showing the last ones it read (for at most
  an hour).
- **To change the companies**, list their tickers in `config.json`; to turn the
  widget off, set it to `false`:

  ```json
  { "stocks": { "symbols": ["NVDA", "MSFT", "GOOGL", "AMZN", "META", "AVGO", "TSM", "AMD", "ORCL", "PLTR"] } }
  ```

A board that's already arranged gains the widget once, in the first free
one-column strip, which is the gap beside the clock if that's empty; nothing
else moves, and if you take it off it stays off (**Widgets → Stocks → Add**
brings it back). If it lands somewhere else, long-press it and drag it beside
the clock. New screens start with it there. It can't be resized.

In the **Glass** theme it doesn't take a square: it stands in the gap between
the time and the widget beside the clock, and that's the only place it goes
there (it can be taken off in edit mode, but not moved).

Prices come from Yahoo Finance's chart data, which is unofficial: if it changes
or goes away the widget says **No data** and nothing else is affected. The Pi
asks every two minutes while the market is open and every half hour when it's
closed, and nothing is saved to the SD card.

### Spotify

The Spotify widget shows what one Spotify account is playing (on any device:
a phone, a speaker, a laptop). It only reads; it never controls playback.

1. Go to the [Spotify developer dashboard](https://developer.spotify.com/dashboard),
   create an app, tick **Web API**, and add this **Redirect URI** (with your port
   if it isn't 8080):

   ```
   http://127.0.0.1:8080/api/spotify/done
   ```

2. Copy the app's **Client ID** into `config.json` (no secret needed):

   ```json
   { "spotify": { "client_id": "your client id" } }
   ```

3. Restart the server and tap **Connect** on the Spotify widget *on the board
   itself*. Sign in, say yes, and Spotify sends you back to the board.

Like Google, connecting has to happen on the board's own screen, because Spotify
only sends you back to `http://127.0.0.1`. While the app is in Spotify's
development mode, add the account under **User Management** in the dashboard.

The board asks Spotify what's playing every 5 seconds while something plays and
every 15 seconds otherwise, and covers are fetched by the Pi and kept in memory.
The sign-in is saved in `data/spotify.json`, readable only by the user the
server runs as. To disconnect or switch accounts, remove the app from your
[Spotify account's apps](https://www.spotify.com/account/apps/); the widget
then offers **Connect** again.

#### Without an account: read-only subscriptions

If you only want to *see* a calendar, use its **secret address in iCal format**
instead — no Google project, no sign-in:

```json
{
  "calendars": [
    { "name": "Holidays", "url": "https://calendar.google.com/calendar/ical/.../basic.ics", "color": "orange" }
  ]
}
```

Open Google Calendar on a computer, hover the calendar in the left sidebar →
**⋮ → Settings and sharing**, scroll to **Integrate calendar**, and copy
**Secret address in iCal format**. Treat those addresses like passwords: anyone
with one can read that calendar. `name` is optional (the calendar's own name is
used), `color` is one of `blue`, `purple`, `teal`, `pink`, `orange` or `green`,
and up to six are read. These are read-only; events added on the board go to
Google (if connected) or stay on the board.

`timezone` is an IANA name like `"Europe/London"`; without it the board uses the
Pi's own time zone, which is usually right. Calendars are read at most every 15
minutes, shared by every screen, and the next four months of birthdays, holidays
and repeating events are worked out on the Pi.

### Lights (Zigbee)

Nothing to configure. Plug the Zigbee USB dongle (e.g. a Sonoff ZBDongle-P) into
the Pi **before** running `sudo ./pi/install.sh`, and it also sets up everything
the lights need: Mosquitto (the message broker), Node.js, and
[Zigbee2MQTT](https://www.zigbee2mqtt.io) (which drives the dongle), all started
on boot. Plugged it in later? Run `sudo ./pi/zigbee.sh`. Then tap **+** on the
Lights widget (or **Pair a Light** in the app) and hold the switch's button.

Running the script again never replaces the Zigbee network, so paired switches
stay paired. It lives in `/opt/zigbee2mqtt/data` (keep a backup: it holds the
network key). **Switches already paired on a Mac** (the
[zigbee_ceiling](https://github.com/NLBoa/zigbee_ceiling) setup) can come along:
copy `configuration.yaml`, `database.db` and `coordinator_backup.json` from the
Mac's `~/zigbee2mqtt/data/` into `/opt/zigbee2mqtt/data/` on the Pi first, and the
script points them at the Pi's dongle without touching the network key.

Zigbee2MQTT's own page is at `http://<pi-address>:8099` (8080 is the board), if
you ever need its advanced settings. Schedules run on the Pi in its own time zone (`timezone`
above), so they work with every screen off.

Only if your broker is somewhere else, tell the board in `config.json`
(`"lights": false` turns the Lights widget off):

```json
{ "lights": { "mqtt_host": "localhost", "mqtt_port": 1883, "base_topic": "zigbee2mqtt", "username": "", "password": "" } }
```

### Grocery: currency and country

Prices are in US dollars unless you say otherwise (prices found online are only
used when they're in this currency). The search predicts from the Trader Joe's and
Lidl products sold in `country` (the United States unless you say otherwise),
which the Pi downloads from Open Food Facts once a week (about 5,000 names, under
1 MB, in `data/grocery-products.json`):

```json
{ "grocery": { "currency": "EUR", "country": "germany" } }
```

### Grocery: texts

Grocery texts are free because they go through the carrier's email-to-text gateway:
an email to `5551234567@tmomail.net` arrives on that T-Mobile phone as a text. So
the board only needs an email account to send from, with no texting account. Put
one under `grocery.texts.email`, or leave it out to use the Roommate Cup's:

```json
{
  "grocery": {
    "texts": {
      "email": { "host": "smtp.gmail.com", "port": 587, "username": "board@gmail.com",
                 "password": "app password", "from": "Home Board <board@gmail.com>" }
    }
  }
}
```

`"texts": false` turns them off. Only T-Mobile, Verizon and Google Fi are offered,
because they're the carriers whose gateways still take email (AT&T closed theirs in
2025). Numbers are kept in `data/grocery.json`. Gateways can be unreliable, so if
the welcome text never arrives, this route doesn't work for that number.

### Sports

Nothing to set up: the scores, line-ups and the Premier League and Champions
League tables come from ESPN's public scoreboard, and the Big Ten table from
[bigten.org](https://bigten.org/sports/msoc/standings) (ESPN has no college
tables). Neither needs an account. The Pi reads the schedules every hour and the
tables every few hours (and again just after a followed match ends); while a
followed match is on it checks the score every 30 seconds and keeps that match's
page fresh. Screens only ever ask the Pi.

Maryland basketball comes from the same place: its schedule, live scores and box
scores, and the Big Ten basketball table, are all ESPN's.

It follows Maryland's men's teams; to follow the women's soccer team instead
(`maryland`) or the women's basketball team (`basketball`), to leave basketball
out, or to turn Sports off:

```json
{ "sports": { "maryland": "women" } }
```

```json
{ "sports": { "basketball": "women" } }
```

```json
{ "sports": { "basketball": false } }
```

```json
{ "sports": false }
```

Match pages in the Premier League, FA Cup, League Cup and Champions League also
get what ESPN doesn't have from [FotMob](https://www.fotmob.com): the referee's
record (fouls and yellow cards a match against their league's average, red
cards, penalties), predicted line-ups until the real ones are out, who's injured
or suspended, every player's rating (tap a player for their match stats), both
teams' form, the head-to-head record, expected goals and FotMob's insights. The
Pi reads it only when it reads that match's page from ESPN, and keeps nothing on
the SD card. To leave FotMob out:

```json
{ "sports": { "fotmob": false } }
```

ESPN's scoreboard and FotMob's match details are both unofficial, so if either
changes, the page shows less rather than breaking.

### Roommate Cup: email and texts

Optional: without them the Cup still works, and nothing is sent. Add either or
both to `config.json`:

```json
{
  "roommate_games": {
    "country_code": "1",
    "email": { "host": "smtp.gmail.com", "port": 587, "username": "board@gmail.com",
               "password": "app password", "from": "Home Board <board@gmail.com>" },
    "sms": { "account_sid": "AC…", "auth_token": "…", "from": "+15550001111" }
  }
}
```

- **Email** works with any SMTP account. For Gmail, turn on 2-Step Verification
  and make an [App Password](https://myaccount.google.com/apppasswords); port 587
  uses STARTTLS and 465 uses SSL.
- **Texts** go through [Twilio](https://www.twilio.com): the Account SID, Auth
  Token and a Twilio phone number from its console. (The Cup doesn't use carriers'
  email-to-text gateways because they're unreliable and some have shut down. Only
  the free grocery texts do; see "Grocery: texts".)
- `country_code` is added to numbers typed without one, so `(555) 123-4567`
  becomes `+15551234567`.
- Set `hostname` (see "Reaching the board when you're out") so the link in the
  message works away from home. Otherwise it only works on the home Wi-Fi.

The board's log says when a send fails, and the app shows it under the games.

### The jukebox (hidden)

Plays the sound of any YouTube video out of the board, asked for from a phone.
There is no widget, no app and nothing in any menu; it doesn't exist at all until
you turn it on:

```json
{ "jukebox": true }
```

Restart the server, then on a phone (on the Wi-Fi, or over Tailscale):

1. Tap **the date above the clock** five times, within three seconds.
2. Paste a YouTube link and tap **Play**. **Stop** ends it; the slider sets the volume.

Only the board plays. A phone — including the one doing the asking — never makes a
sound, so nobody can tell where it came from. Links in any of the usual shapes work
(`youtu.be/...`, `watch?v=...`, Shorts, music.youtube.com), and a `t=` in the link
starts it there.

Worth knowing before you rely on it:

- **The board has to be allowed to start sound by itself.** `pi/kiosk.sh` passes
  `--autoplay-policy=no-user-gesture-required` for exactly this. If you launch
  Chromium some other way, add it, or nothing will play and the phone will say the
  board blocked it.
- Some videos are blocked from playing outside YouTube by their owner; those won't
  play, and the phone says so.
- **The knock is the only lock**, and it only keeps the jukebox from being found by
  accident. Anyone who reads this repo or the board's JavaScript can find the way
  in, and then anyone who can reach the board can play whatever they like on it.
  That's fine while only the house can reach it — a Wi-Fi network or a Tailscale
  tailnet you control. Don't leave it on if you ever put the board on a public
  address.
- Nothing is saved: a reboot forgets whatever was playing.

### The intercom

Talk out of the board's speakers from your phone, live, from anywhere on
Tailscale. It's an app on phones only: the board's own screen never shows it, and
it doesn't exist until you turn it on:

```json
{ "intercom": true }
```

**It needs the board's https address.** Phones only let a page use the microphone
over `https://`, so on the plain `http://` address the app says so (with the https link)
and the Talk button stays off. Tailscale gives the Pi a real certificate:

1. Set up Tailscale first (see "Reaching the board when you're out").
2. In the Tailscale admin console, under **DNS**, turn on **MagicDNS** and **HTTPS
   Certificates**.
3. On the Pi: `sudo tailscale serve --bg 8080`. The board is now also at
   `https://<the Pi's name>.<your tailnet>.ts.net/` (`tailscale serve status` shows it).
4. Put that address in `config.json`, so the QR code and phone links use it:

   ```json
   { "hostname": "https://widget-board.tailnet-name.ts.net" }
   ```

5. Restart the server, and restart the kiosk (or reboot): `pi/kiosk.sh` starts
   Chromium with `WebRtcHideLocalIpsWithMdns` turned off, which lets a phone that's
   away from home reach the board's browser at its Tailscale address.

Then, on a phone with Tailscale on:

1. Open the https address and tap **Intercom** on the home screen.
2. Optionally say who you are (the board shows it), tap the big microphone button
   and allow the microphone.
3. **Mute** and **Hang up** are there while you're live; the slider sets how loud
   the board plays you.

The sound goes straight from the phone to the board's browser (WebRTC, on the Wi-Fi
or across Tailscale), never through any outside server. The Pi's server only passes
on the two messages they need to find each other.

Worth knowing:

- **It only goes one way.** The board never turns on a microphone, and the server
  refuses a call in which the board would send sound back. It's a loudspeaker for
  the house, not a way to listen in on the room.
- **The room can see it and stop it.** While someone's talking, a banner across the
  top of the board says who, with an **End** button.
- One call at a time. A call stops after 15 minutes, and the moment the phone
  locks, switches apps or leaves the app, so a microphone is never left open in
  a pocket. While you're talking the app keeps your phone from locking by itself.
- The screen comes on for a call (if the board switches it off for want of motion),
  because most monitors are silent while they're off.
- **Don't call from the same room as the board:** the phone hears the board and it
  howls.
- `tailscale serve` hands every phone on to the server from the Pi's own address.
  The server tells them apart by the headers it adds, so things only the board's own
  screen may do (connecting Google or Spotify, Exit to desktop) still can't be done
  from a phone through it.
- **There's no lock:** anyone who can open the board on their phone can talk out
  of it. Only turn it on while only the house can reach the board.
- Nothing is saved.

## Updating

```bash
cd ~/Widget-Board && git pull
sudo systemctl restart widget-board
```

The board notices the restart and reloads itself.

## Developing

```bash
python3 run.py                 # http://localhost:8080 (add ?kiosk=1 for kiosk behaviour)
npm test                       # Python + JS tests (no packages needed)
```

Add `?at=19:30` to the URL to preview the board at another time of day, and
`?critter=now` (or `?critter=stay`) to bring a Blocks critter out straight away
(or keep it on screen, for measuring). `?critter=spider` (or any critter's name)
brings out that one and keeps it there. `?season=winter` dresses the Blocks land
for another season, and `?weather=rain`, `snow` or `none` sets what's falling
instead of the real weather. `?glass=live` gives the Glass theme a real
`backdrop-filter` blur instead of its pre-made one, to compare on the Pi.

The rules for working on the board (Pi performance limits, the 1920×1080
layout, text sizes, contrast, touch targets) are in [CLAUDE.md](CLAUDE.md).
Claude Code follows them automatically, and they're worth a read for people too.

Project layout:

```
run.py                  start the server
board/                  server: JSON stores, HTTP API + live updates, weather,
                        Google Calendar (OAuth + API), iCalendar parsing, QR codes,
                        lights (Zigbee2MQTT over a built-in MQTT client) and their schedules,
                        the Roommate Cup and its emails and texts (notify.py),
                        the grocery list, its product lookups (products.py), the stores'
                        product list for predictions and the pictures (grocery_images.py),
                        and the sports scores, tables and match pages (sports.py),
                        the AI Index's prices (stocks.py) and the countdowns (countdown.py)
web/
  index.html            the board: a 1920×1080 canvas (phones get a one-column layout)
  css/tokens.css        colours, type sizes and the Light / Dark / Blocks / Glass themes
  css/scene.css         the Blocks scenery (pixel art), critters and falling weather
  css/apple.css         the Glass theme's cards, clock, app library and fonts
  fonts/inter/          Inter (SIL Open Font License), used by the Glass theme
  js/main.js            starts everything
  js/services/          the only code that talks to the server or localStorage
  js/apps/<id>/         one folder per app: meta.js, widget.js, app.js, index.js
  js/widget-layout.js   where widgets go, how big they are, and how a drag or resize
                        moves the others (pure, tested)
  js/pager.js           swiping between pages; home-editor.js: edit mode
  js/scene/             Blocks critters, seasonal land and falling weather (art, what
                        they do, the low-rate ticker); js/block-text.js: the Blocks clock;
                        js/block-font.js: the same digits as a font, for every Blocks number
  js/menu.js            the top-right menu
  js/sky.js             sun position and the wallpaper colours
  js/apple-wallpaper.js the Glass wallpaper and the copy of it its cards show;
                        glass.js lines that copy up behind each card
pi/                     Raspberry Pi install script, kiosk launcher, service file,
                        dev.sh for trying changes on the Pi
tests/                  unit tests (Python unittest + node --test)
```

### Adding an app

Make a folder `web/js/apps/<id>/` like `unspeakable/`:

- `meta.js` exports `id`, `name`, `description`, `widgetSize` (the size it starts
  at), `widgetSizes` (every size it can be resized to: `mini`, `small`,
  `medium`, `large`), `iconBackground` and `iconGlyph`. The widget has to look
  right at each size it lists; style them from `.widget--mini`, `.widget--small`,
  `.widget--medium` and `.widget--large` (see CLAUDE.md).
- `widget.js` exports `createWidget(context)`, which returns `{ node, destroy }`.
  `destroy()` must undo every subscription, timer and observer the widget made.
- `app.js` (optional) exports `mount(root, context)` for a full-screen app.
  Apps with one are in the app library (swipe up on the home screen).
- `index.js` re-exports all of that.

Add its styles in `web/css/apps/<id>.css`, link that file in `index.html`, and
list the app in `web/js/apps/index.js`. It then shows up in **Add widget**.

### Trying your changes on the Pi

`pi/dev.sh` copies this folder, uncommitted changes and all, to the Pi and runs it
there as a test board on port 8081, next to the real one. It goes over SSH, so with
Tailscale (see "Reaching the board when you're out") it works from anywhere.

Once, before the first time:

1. Put your laptop on the Pi's Tailscale network: sign in to Tailscale with the
   account the Pi uses, or have its owner invite you. `tailscale status` should list
   the Pi as `roommates`.
2. On the Pi, turn SSH on: `sudo raspi-config nonint do_ssh 0`.
3. On your laptop, tell the script the Pi's user name and give the Pi your SSH key,
   so it stops asking for the password:

   ```bash
   echo 'export WIDGET_BOARD_PI=<user>@roommates' >> ~/.zshrc && source ~/.zshrc
   ssh-keygen -t ed25519            # only if you don't have a key yet
   ssh-copy-id "$WIDGET_BOARD_PI"
   ```

Then, from this folder:

```bash
pi/dev.sh          # copy this folder over and (re)start the test board
pi/dev.sh logs     # follow its log (Ctrl+C to stop following)
pi/dev.sh stop     # stop it
```

Open `http://roommates:8081` on anything that's on Tailscale. On the Pi's own screen,
exit to the desktop and open `http://localhost:8081/?kiosk=1` in Chromium.

The test board uses the real board's `config.json`, except that it never switches
the monitor off or on, and keeps its own data in `~/widget-board-dev` on the Pi. So
it starts with an empty grocery list and ledger, isn't signed in to Google or Spotify,
and has no Roommate Cup, grocery texts or light schedules to run. It can still switch
the real lights. It stops when the Pi restarts; the real board doesn't notice any of
it.

### Checking the Blocks scenery on the Pi

The moving scenery is built to cost almost nothing. It only moves things that
are already drawn, so nothing is repainted, and it stops completely while an app
is open. How often it ticks:

| What's moving | Ticks per second |
|---|---|
| Clouds | 1 |
| Snow, or a gust of petals or leaves | 4 |
| Rain, or a visiting critter | 8 |

On a laptop that's under 1% of one core even in rain. To check on the Pi itself:

1. Leave the board on Blocks for an hour, then run `vcgencmd get_throttled`
   (should print `throttled=0x0`) and `vcgencmd measure_temp`, and compare the
   temperature with an hour on Light. Do one of the hours with `?weather=rain`
   in the address, the busiest case.
2. Run `top` and watch the `chromium` processes for a few minutes on Blocks and
   on Light. They should be within a few percent of each other.
3. If either looks worse, turn off **Moving scenery** in the menu: Blocks then
   costs the same as Light.

### Checking the Glass theme on the Pi

Glass doesn't blur live: a real `backdrop-filter` re-blurs every card on every
frame of a page swipe. In Chrome with the GPU off and the CPU slowed 4× it
dropped about a quarter of the frames while switching pages, against one frame
for the pre-made copy (and none for Dark). To see it on the Pi, open the board
with `?glass=live` and swipe between pages, then without it. If live blur looks
smooth there you can keep the parameter, but the copy looks the same.

## Troubleshooting

- **The board doesn't open after reboot.** Check that the server is up with
  `systemctl status widget-board`. If it is, run `~/Widget-Board/pi/kiosk.sh`
  from a terminal on the Pi to see any errors. On desktops that ignore
  `~/.config/autostart`, add the line `~/Widget-Board/pi/kiosk.sh &` to
  `~/.config/labwc/autostart`.
- **Emoji show as boxes.** Run `sudo apt install fonts-noto-color-emoji`.
- **Phones can't connect.** They must be on the same Wi-Fi, and some guest
  networks block devices from seeing each other. Try the IP address the
  board shows under "On your phone". To use the board away from home, see
  "Reaching the board when you're out".
- **A phone that was away shows "Offline".** It reconnects by itself when the
  screen comes back on or the Wi-Fi returns — give it a second. If it doesn't,
  the board's address has probably changed; see the DHCP reservation note above.
- **The screen still goes to sleep.** Turn off Screen Blanking in
  Raspberry Pi Configuration → Display. (A motion sensor set to switch the
  screen off does that on purpose; it comes back on for motion or a tap.)
- **Test Screen Off says the desktop needs wlopm.** Run `sudo apt install wlopm`
  (or `sudo ./pi/install.sh` again), then try the test again.
- **The test worked but the monitor shows "No signal" instead of going dark.**
  Some monitors do that before they go to sleep; most settle after a few
  seconds. If yours never sleeps, set your own `screen` commands in
  `config.json` (for example with `ddcutil`, if the monitor supports it).
- **The Weather widget says to add your location.** Put `latitude` and
  `longitude` in `config.json` (see Settings) and restart the server.
- **"Can't reach the weather service."** The Pi is offline, or Open-Meteo is
  down. The board keeps showing the last forecast for up to 6 hours.
- **A calendar says "Couldn't read this calendar."** The address is wrong or has
  been reset. Copy **Secret address in iCal format** again (it must end in
  `.ics`) and restart the server. The Calendar app lists each calendar and
  whether it's syncing.
- **"Google turned the board away."** The sign-in was revoked or expired. Tap
  **Disconnect Google**, then **Connect Google Calendar** again. While the OAuth
  consent screen is still in *Testing*, Google expires the board's sign-in after
  a week — publish the consent screen to stop that.
- **Connect Google Calendar says it must be done on the board.** The sign-in has
  to start from the Pi's own screen; a phone can't complete Google's redirect.
- **The Lights widget says "Can't reach the lights".** Zigbee isn't set up yet:
  plug in the dongle and run `sudo ./pi/zigbee.sh`. If it was working, check
  `systemctl status mosquitto zigbee2mqtt`. The board keeps retrying.
- **Pairing finds nothing.** Hold the switch's button for the full ~30 seconds
  until it blinks fast, and keep it near the Pi. `journalctl -u zigbee2mqtt -f`
  shows what Zigbee2MQTT sees.
- **A light says "No response", or lights don't switch.** Zigbee2MQTT is stopped
  or the switch has no power. The Zigbee2MQTT web page shows which.
- **A light shows On when it's off.** Tap ⋯ on it in the Lights app and turn on
  **Swap On and Off**.
- **Calendar events are an hour out.** Set `timezone` in `config.json` to your
  IANA time zone, or fix the Pi's with `sudo raspi-config`.

Anyone on your Wi-Fi can open and edit the list and the ledger, and switch the
lights. There are no accounts. Only the board's own screen can use Exit to desktop.
