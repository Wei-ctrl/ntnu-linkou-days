# 回憶僑大 NTNU Linkou Days

A tiny multiplayer game about our days at NTNU's Linkou Campus, drawn in a chunky 8-bit handheld style.
Walk around the campus with friends, chat, play mini games, shop and dress up.

Made by 安偉朋, 張美芳, 李婷芬, 溫婷婷, 陳鳳儀, 陳貴香 and 余茂洪 (also in the game: SETTINGS > ABOUT US).

The campus is laid out after the real **NTNU Linkou Campus** (National Taiwan Normal University),
from its OpenStreetMap and Google Maps views. See [campus-map.jpg](campus-map.jpg) for the whole map.

All art, music and sound are generated in code. There are no image or audio files.

## Run it

You need [Node.js](https://nodejs.org) 18 or newer. There is nothing to install.

```powershell
cd E:\co-pilot\ntnu-linkou-days
node server.js
```

Open **http://localhost:3000**. Pass a port to use a different one: `node server.js 8080`.

On Windows you can also double-click **START GAME.bat**: it starts the server and opens the game.

### Single player without a server

Open **public/index.html** on its own (double-click it, or upload the `public` folder to any web host and open
its index.html). With no server to talk to, the game runs its own copy of the rules (`public/js/core.js`) in the
browser and you play single player, offline: the whole campus, shops, missions, the snake and all three mini
games on your own. Playing with friends, chat between players and the multiplayer rooms need the server.
If the page cannot reach a server within 3 seconds, it plays offline.

### The whole game in one file

```powershell
node tools/build-single.js https://your-multiplayer-address
```

This writes **dist/ntnu-linkou-days.html**: the page with the style sheet and every script inside it, about
550 KB. Send or upload that one file; it plays single player offline. The address is where the multiplayer
server runs (for example on Render, see Putting it online): the game then shows a **PLAY ONLINE WITH FRIENDS**
button on the title screen and in Settings that opens it. Leave the address out to use the one in
`public/index.html` (`<meta name="online-url" content="...">`), now **https://ntnu-linkou-days.onrender.com**;
an empty one means no button. Students
are saved per website, so a student made offline does not carry over to the online game.

### Play with friends

When the server starts, it prints a "Friends on your Wi-Fi" address such as
`http://192.168.1.23:3000`. Anyone on the same network can open that link to join.
Windows may ask whether Node can use the network. Allow it on **private** networks.

To test multiplayer by yourself, open two browser windows and pick different names.

## Controls

| Key | Action |
| --- | --- |
| Arrows / WASD | Walk (a quick tap turns on the spot) |
| Shift | Run |
| X / Esc | Close the help screen |
| Enter / T | Open chat (Enter or the SEND button sends; the log then hides) |
| P | Phone (the Mini Games app starts mini games from anywhere) |
| I | Backpack |
| M | Sound on/off |
| B | Get off a YouBike |
| H | Help |

On phones and tablets, a **joystick** appears in the lower-left corner. Put your thumb down anywhere there and drag:
the stick jumps to your thumb, a short drag **walks** and a longer drag **runs** (the knob turns gold). Let go to stop.
A chat button (**...**) sits in the bottom-right corner: tap it to open the chat, tap it again to close the chat and its log.

The **BAG** and **PHONE** buttons are in the top-left corner, one above the other, under the area name.

The **SETTINGS** button (top right, next to HELP) opens a panel with:

- **SOUND**: on or off (the M key does the same).
- **LANGUAGE**: English or 中文 (see Languages).
- **CHANGE ACCOUNT / LOG OUT**: goes back to the list of students. Press it twice (the first press asks); your progress is saved first.
- **ABOUT US**: the game's name and the developers.

### Phones: played sideways

On a phone the game is played in **landscape** (sideways). Held that way the screen shows about 30 tiles of campus
instead of about 7, the joystick sits under the left thumb and the buttons under the right, and Lunch Rush fits on one
screen without scrolling. If the phone is held upright, a "Turn your phone sideways to play." screen appears.

The portrait layout is still in `style.css`. To switch back, change `MOBILE_ORIENTATION` near the touch controls in
`public/js/game.js` from `'landscape'` to `'portrait'` (or `'any'` to allow both).

## What's on campus

Roughly 1 tile = 7 m, with north at the top. The forested hillside wraps around everything.

- **West**: the main gate on Ren'ai Rd (bus stop, gate stone, guard booth, car park), Xinliao Rd,
  the Lotus Pond, the Clock Tower, the Auditorium, scooter parking and the Parents' Dormitory
- **Centre**: Science Hall, Fulishe (the campus shop), Lequn Hall and
  Jingye Hall around the pedestrian plaza, the Administration Building, the Teacher Research Center,
  the Gymnasium and the SCTOP Building
- **North**: Pu Hall, Girls' Dorm 1, Boys' Dorms 1 and 2, Cheng Hall, Zheng Hall, the Student Cafeteria,
  the courtyard garden, the Library, the Health Center, the Guest House, tennis courts and the north bus stop
- **East**: volleyball and basketball courts, the lake with its pavilion, the swimming pool, and the
  400 m track with a football pitch and reviewing stand

You can walk into every building through its door. Buildings with more than one floor have **stairs** at the right
end of the hallway. Stairs **up** have green rails and a green arrow; stairs **down** have orange rails and an orange
arrow. On floors with both, they are split by a post with **UP** and **DN** signs: up is above the post, down below it.

| Building | Floors | Inside |
| --- | --- | --- |
| Lequn Hall | 3 | 1F: classroom 1-A and the science lab. 2F-3F: classrooms, a computer room, a biology lab, a study room |
| Jingye Hall | 3 | Lecture rooms, a language lab and a seminar room |
| Administration Building | 3 | Front desk, offices, meeting rooms, the director's office and the archives |
| Pu Hall, Girls' Dorm 1, Boys' Dorm 1, Boys' Dorm 2, Cheng Hall, Zheng Hall | 4 each | 1F: dorm lobby, TV lounge, laundry room. 2F-4F: dorm rooms (201, 202, 203...) |
| Fulishe | 1 | A mini convenience store (drink fridges, snack shelves, a till) and a small canteen |
| Auditorium | 1 | A stage with curtains and rows of seats. **Phones have no signal in here.** |
| Science Hall | 1 | Chemistry lab, physics lab, prep room |
| Health Center | 1 | Nurse room and waiting room |
| Library, Student Cafeteria, Gymnasium | 1 | Bookshelves and computers; lunch tables and the Lunch Rush kitchen; the gym court |
| Guest House, Swimming Pool, Guard Booth | 1 | Guest rooms; changing rooms; the guard's desk |

The **SCTOP Building**, the **Teacher Research Center** and the **Parents' Dormitory** are locked: walking into them shows
"The door is closed."

Teachers, students, the janitor, a crossing guard and Mochi the cat stand or wander around campus.
You can't talk to them. There are three mini games to play: Lunch Rush, Night Patrol and Class Rush.

## Mini game: Lunch Rush

Open your **phone** (P, or the PHONE button in the top-left corner) and go to **Mini Games > Lunch Rush**. You can play
from anywhere on campus. You can also walk into the Student Cafeteria kitchen (through the doorway at the east end of
the counter) and stand on the blinking **yellow mat**.

- Students line up at the counter. The one at the front orders **1 main dish (A-E)** and **3 side dishes (1-10)**,
  for example `B + 2, 4, 4`. Side dishes can repeat, and their order doesn't matter.
- Press the keys (A-E for mains, 1-9 and 0 for side dish 10) or tap the dish buttons. When the lunch box matches
  the order it's served automatically and the next student steps up.
- A wrong dish buzzes and freezes you for a moment.
- You have **60 seconds**. Your score is how many students you served.
- Playing on your own earns **2 coins per student served**, and your personal best is saved.

### Playing a friend

On the phone: **Mini Games > Lunch Rush > Multiplayer**.

- **Create room**: **set a bet** (10, 25, 50, 100, or type an amount up to what you have). You get a
  4-letter room code. Send it to your friend.
- **Join room**: type your friend's code. The phone shows the host and the bet; you need that many coins to join.
  The match starts with a 3-2-1 countdown as soon as you join.
- **Bets**: both players bet the same amount, and both bets are held when the match starts. The winner gets the loser's bet,
  a draw gives both back, and quitting (or closing the game) mid-match loses your bet to the other player.

Two counters share one line. Whoever finishes the lunch box first gets that student; the other box is cleared ("TOO SLOW!").
Most students served in 60 seconds wins.

The server sends the orders, checks every lunch box, keeps score and picks the winner. After a match both players can press
**REMATCH**. If someone leaves mid-match, the other player wins. Rooms nobody joins expire after 10 minutes.

## Mini game: Night Patrol

A hide and seek game. Open your phone and go to **Mini Games > Night Patrol**. You are taken to the Pedestrian Plaza, night falls
and the campus goes dark. Some students have sneaked off to **smoke** in quiet corners, and your job is to catch them.

- You carry a **flashlight**; lamp posts light up the paths. Everything else is dark.
- A lit cigarette glows and puffs smoke, so you can spot smokers from far away. An orange arrow at the edge of the screen
  points to the nearest one you can't see.
- **Walk right up to a smoker** (stand next to them) to catch them.
- They notice you a few tiles away if you come **from the front**, closer if you come **from the side**, and hardly at all
  if you sneak up **from behind**. **Running** (Shift) can be heard from far away (6 tiles all around).
- That **noticing area** is drawn on the ground around every smoker near you: orange squares while you walk (big in
  front of them, small behind), red and much bigger while you run. Step into it and the smoker runs.
- A spooked smoker runs off: a quick sprint first (faster than you can run), then they tire (still faster than you walk).
  You get an alert: **SMOKER FLEEING!** on screen, a sound, a red **!** over the runner and a red arrow at the edge of the
  screen pointing at them. Smokers never vanish: once you are out of earshot (more than 7 tiles away) they stop, catch
  their breath looking back the way you came, and light up again right there.
- On your own: **8 smokers, 3 minutes**. You earn **5 coins per catch** and **20 more** for catching all 8. Your best is saved.
  **END** stops the patrol early and you keep the coins for what you caught.

**Playing a friend**: **Mini Games > Night Patrol > Multiplayer**, then create a room with a bet or join one with a code
(rooms and bets work the same way as in Lunch Rush). You both hunt the **same 8 smokers** and can see each other's
flashlights; whoever catches more wins the bet. **LEAVE** mid-match loses your bet.

The server moves the smokers and decides every catch.

## Mini game: Class Rush

You overslept! Open your phone and go to **Mini Games > Class Rush**. You wake up in a random dorm room (2F-4F), and the
school day has **5 periods**.

- Each period names a class and its room, for example **CHEMISTRY: Chemistry Lab, Science Hall**. Get inside the room
  before the **bell** rings (the school chime plays when a period starts; the last 5 seconds tick).
- **Yellow arrows** show the way: a bouncing GO marker over the next door or staircase, or an arrow at the edge of the
  screen. When you reach the right floor, the classroom glows.
- The time for each period is worked out from the real route (through doors and up stairs), so it is tight but always
  possible if you run. Walking all the way is too slow.
- You can run everywhere, indoors too.
- **Room change!** Sometimes a class moves to another building halfway through a period, and the bell is reset.
- Classes are held in about 20 rooms: classrooms and labs in Lequn and Jingye Hall, the Science Hall labs, P.E. in the
  Gymnasium, Reading in the Library, Assembly in the Auditorium and Swimming in the pool's changing rooms.
- On your own: **4 coins** per class on time, **+1** for every 3 seconds to spare, **+10** for a perfect day (5/5). Your best
  is saved. **END** goes home early and you keep what you earned.

**Playing a friend**: **Mini Games > Class Rush > Multiplayer**, then create or join a room with a bet. You both wake up in the
same room and race to the same classes: **first** into the room gets **2 points**, second (still on time) gets **1**. A period
ends when you are both in class or the bell rings. Most points after 5 periods wins the bet.

## Phone and backpack

- The **phone** slides up from the bottom-right corner (P, or the PHONE button). Close it with the red **X** at its top
  right, P or Esc. It has four apps:
  - **Mini Games** lists the mini games (Lunch Rush, Night Patrol and Class Rush). **JOIN ROOM** works for any game; the phone
    shows which game the room plays.
  - **Missions**: goals that pay coins (see below). A red number on the app and on the PHONE button shows how many are
    ready to claim.
  - **Announcements**: the school notices you saved from the notice board. Open one to read it or to open the official page.
  - **NET**: a clothes shop (see below).
- The **backpack** (I, or the BAG button) shows your **coins**, the **STUDENT ID** button and the food and drinks you
  bought. Tap one, then **EAT** or **DRINK** (see Food and drink).

## Food and drink

- **Vending machines** sell drinks. There are two in the middle of campus, two in the Student Cafeteria and one in
  every dorm lounge. Walk into one to open it (a "WALK IN TO BUY" tag shows when you are next to it).
- The **Fulishe mini mart** sells snacks and drinks: walk into the cashier's counter, a shelf or a drink fridge.
- What you buy goes into your backpack. Open it, tap the food and press **EAT** or **DRINK**: everyone sees what you are
  eating in a bubble over your head.
- **Luosifen (螺螄粉)** is the most expensive snack, and it is smelly: after you eat it, a green cloud follows you
  around for about 25 seconds and everyone can see it.

| Where | Prices in coins |
| --- | --- |
| Drinks (vending machines and Fulishe) | Mineral Water 10, Green Tea 15, Soy Milk 15, Milk Tea 20, Cola 20, Sports Drink 20, Canned Coffee 25 |
| Snacks (Fulishe) | Tea Egg 15, Chocolate Bar 20, Potato Chips 25, Rice Ball 30, Instant Noodles 30, Pineapple Cake 35, Luosifen 60 |

## Student ID card

Press **STUDENT ID** in the backpack to see your crimson card: your student's picture, name, student number, account age (how
long ago you made the account) and coins, with a barcode and the date it was issued. **DOWNLOAD JPEG** saves the card
as a picture, with the game's link printed under it so friends can join you. The link is whatever address the game is
open at (on your own computer that is `http://localhost:3000/`; once the game is online it is the real address).

## Watch out: snakes

Once in a while (rarely: about once every 8 minutes you spend outside, never in your first 90 seconds and never
twice within 5 minutes) a **snake** appears on the campus and chases you.

**By the lake** a snake always comes: stay there for **7 seconds** and one comes out of the lakeside (every time,
no waiting between snakes). "By the lake" means in The Lake area or up to 3 tiles from it. Good for showing the game.

- A green **SNAKE!** alert, a hiss and a green arrow at the edge of the screen show where it is.
- It is faster than walking but slower than running (and much slower than a YouBike), and it can't go through doors.
  **Run into any building** and it gives up.
- If it reaches you it bites: three bites cost **20 coins** (or what you have, if less) and you wake up next to
  Nurse Lin in the **Health Center**.
- If it can't reach you for a while, it gets tired and slithers away. There are no snakes during Night Patrol or
  Class Rush, and it waits while you have a menu open.
- Other players see your snake chasing you.
- Mission **Snake Escape**: get away from one by running into a building.

The chance, the lake wait, speed, bites and fine are at the top of `public/js/snake.js`.
On a test copy you can call up a snake from the browser console with `BAO.snake()`.

## YouBikes and benches

- **YouBikes**: walk into one of the YouBike racks (by the main gate car park, by the dorms and by the volleyball courts)
  to take a bike. Riding is much faster than running, but only outside: ride into a building door and the bike is
  parked for you. Get off by walking into a rack again, pressing **B**, or tapping the **GET OFF** button that appears
  under the BAG button. YouBikes can't be taken during Night Patrol or Class Rush.
- **Benches**: walk into a bench to sit on it (a "WALK IN TO SIT" tag shows when you are right next to one). Walk
  away in any other direction to stand up. Benches are on campus and in dorm lobbies, the Health Center and the pool.
- Everyone sees who is riding and who is sitting.

## NET: the clothes shop

Open **Phone > NET** to spend your coins on clothes. Buy something once and you own it: wear it, take it off and put it
back on whenever you like. Everyone on campus sees what you are wearing.

| Kind | Items |
| --- | --- |
| Tops | School Uniform 60, Raincoat 70, Hoodie 80, Track Jacket 90, Sports Jersey 100, Lab Coat 120, Varsity Jacket 150 |
| Hats | Beanie 40, Straw Hat 60, Graduation Cap 200 |
| Extras | Glasses 50, Scarf 60, Sunglasses 80 |
| Ladies | Sundress 90, Sailor Uniform 110, Cardigan and Skirt 100, Qipao 180, Party Dress 160, Hair Bow 40, Flower Clip 35, Sun Hat 70, Beret 60, Pink Glasses 50, Earrings 45, Pearl Necklace 70 |

You can wear one top, one hat and one extra at a time. A top replaces your shirt colour; a hat replaces a cap hairstyle.
The **LADIES** tab has the dresses (a dress also changes your trousers into a skirt, or a long dress for the qipao),
hair accessories and jewellery. Anyone can wear anything.
What you own and wear is saved with your account.

## Missions

Missions teach you the game and send you all over campus. When you finish one, a small **MISSION COMPLETE!** popup
appears next to the PHONE button; open
**Phone > Missions** and press **CLAIM** to get its coins. Progress is saved with your account.

| Group | Missions |
| --- | --- |
| Getting started | Say Hello (chat), Check Your Bag, In a Hurry (run 30 steps), Up the Stairs (Lequn Hall 3F), Locked Out (find a locked door), New Look (buy clothes in NET), Pedal Power (ride a YouBike 50 tiles), Take a Break (sit on a bench), No Signal (open the phone in the Auditorium), Say Cheese (look at your student ID) |
| Food and drink | Thirsty? (drink something), Snack Time (eat a snack), Brave Eater (eat Luosifen, 15 coins) |
| Mini games | Lunch Shift (serve 10 students), Night Watch (catch 3 smokers), Good Student (3 classes on time), Friendly Match (play a friend) |
| Explore | Snake Escape (run into a building to get away from a snake), Campus Explorer (walk into every building, 50 coins), Dorm Tour (all six dorms), Fresh Air (the Lake, Athletic Field, Tennis Courts and Lotus Pond), Stay Informed (read the notice board), Bookmark It (save an announcement) |

Tap a mission to see its details; Campus Explorer and Dorm Tour list the places you still have to visit.

## The notice board

The school **notice board** hangs on the hallway wall of the **Administration Building 1F** (a "WALK IN TO READ" sign
floats over it when you are close). Walk into it to open the board: the announcements are pinned up as paper notes, one page at a time. The **left and
right arrow buttons** at the sides (or the arrow keys) turn the page; how many notes fit on a page depends on the screen.

- Tap a note to read it. **READ FULL ANNOUNCEMENT** opens the official announcement page in a new browser tab.
- **SAVE TO PHONE** keeps it in the phone's **Announcements** app (press it again to remove it).
- Esc or the X closes the board.

The notes come from **`public/js/announcements.js`**. It has five notices: the 115 academic year teaching calendar,
NTNU Moodle 3.7 (the online learning platform for courses), the NUPS student leave system, the dorm electricity bill lookup and the 2027 overseas admission quota lookup. Titles
with Chinese characters are shown in a Chinese font. Each notice looks like this:

```json
{
  "id": "notice-1",
  "title": "The heading shown on the board",
  "date": "2026-11-23",
  "tag": "NEWS",
  "summary": "One or two sentences shown when you open the note.",
  "url": "https://www.ntnu.edu.tw/..."
}
```

- `id` must be different for every notice and should not change later (saved copies on phones use it).
- `url` is the official announcement page; it must start with `http://` or `https://`. Leave it empty if there is none yet.
- The newest file is loaded every time someone opens the board, so you can edit it while the server is running.

## Languages

The game can be played in **English** or **Chinese (Traditional, 中文)**.

- When you create a student, pick its language under **LANGUAGE**. Each student remembers its own language.
- Change it any time in **SETTINGS**; everything switches at once.
- Everything changes with the language: the HUD and buttons, the help screen, the phone and its apps, missions, the
  mini games, building names, floor and room names, the name signs on the buildings and the room doors, the
  clothes, the class subjects and the server's messages.
- Some things stay as they are: the 回憶僑大 NTNU LINKOU DAYS logo, players' names and chat, the announcement titles
  (they are shown as the school wrote them), and small decorations such as the sums on the chalkboards and the
  canteen menu.

Chinese is drawn in the device's own font (the pixel font only has English letters), a little larger so it is easy to read.

Myanmar, Indonesian, Vietnamese and Malay are translated too (`public/js/lang/my.js`, `id.js`, `vi.js`, `ms.js`)
but **hidden**. To bring one back, remove `hidden: true` from it at the top of `public/js/i18n.js` and remove the
comment marks around its `<script>` line near the bottom of `public/index.html`.

## Accounts and coins

Progress is saved **in the browser** (localStorage), not on the server.

- The title screen lists the students saved in this browser. Pick one and press **CONTINUE**, press **X** to delete one
  (it asks first, and it can't be undone), or press **NEW ACCOUNT** to make another.
- A new account starts with **100 coins**. Earn more with tasks on your own (Lunch Rush, Night Patrol, Class Rush) or by winning
  multiplayer bets.
- An account remembers its look, coins, best scores, backpack, language and where you were standing.
- Because the save lives in each browser, a different browser or device has its own accounts, and a determined player could
  edit their own coins. Server-side accounts (for example with a Google login) would fix that later.

| Main dishes | Side dishes |
| --- | --- |
| A Chicken Leg, B Pork Chop, C Grilled Fish, D Braised Pork, E Fried Shrimp | 1 Cabbage, 2 Tomato Egg, 3 Braised Egg, 4 Bean Sprouts, 5 Broccoli, 6 Corn, 7 Carrot, 8 Potato Leaves, 9 Tempura, 10 Mapo Tofu |

## How the game works

- **Multiplayer**: everyone on the server sees each other walk around in real time, with chat bubbles (and what they are eating).
- **Your student is saved in your browser** (see Accounts and coins). The server only keeps track of who is online; if
  someone online already uses your name, you play as Name2 for that visit.
- The top-right corner shows how many players are online.

## Files

```
server.js          HTTP + WebSocket server; runs the rules in public/js/core.js for everyone online
public/js/core.js  the game rules: who is where, NPC wandering, rooms, the Night Patrol smokers, Class Rush
                   (used by server.js, and by the browser itself when there is no server: offline single player)
public/index.html  page layout and UI
tools/build-single.js  packs the game into one html file (dist/ntnu-linkou-days.html)
public/style.css   retro UI styling
public/js/world.js maps, objects, doors, NPCs (shared by the browser and the server)
public/js/art.js   every tile, building, sprite and icon, drawn pixel by pixel
public/js/audio.js chiptune sound effects and the background music loop
public/js/game.js  game loop, movement, camera, chat, networking
public/js/lunchrush.js  the Lunch Rush canteen mini game (single player and both multiplayer modes)
public/js/patrol.js     the Night Patrol mini game: darkness, flashlights, smokers, score and results
public/js/classrush.js  the Class Rush mini game: periods, arrows, glowing classrooms, results
public/js/phone.js the phone and its Mini Games app, including creating and joining rooms
public/js/bag.js   the backpack panel (coins, food and drinks, the STUDENT ID button)
public/js/shop.js  the vending machines and the Fulishe mini mart
public/js/idcard.js  the student ID card and its JPEG download
public/js/snake.js the snake that sometimes chases you outside
public/js/account.js  accounts saved in the browser: create, continue, delete, coins
public/js/missions.js the missions: what each one asks for, progress, claiming coins
public/js/notices.js  the notice board scene, page by page (reads public/js/announcements.js)
public/js/announcements.js  the school announcements pinned on the notice board
public/js/i18n.js  languages: T('English text') looks up the translation; place names and the page's own text too
public/js/lang/    one file per language ("English text": "translation"); zh.js is loaded, the others are hidden
```

## Customising

- **Change Lunch Rush**: the dish names, round length (`ROUND_MS`) and wrong-dish pause (`LOCK_MS`) are at the top of
  `public/js/lunchrush.js`; the dish pictures are `DISH` in `art.js`.
- **Change Class Rush**: the number of periods, how much slack the bell gives (`CR_SLACK`, `CR_EXTRA_MS`), the
  room-change chance (`CR_CHANGE_CHANCE`) and the list of classes (`CR_CLASSES`)
  are at the top of the Class Rush section in `server.js`. Coins are `REWARD`, `SPARE_PER_COIN` and `PERFECT` in
  `public/js/classrush.js`. Routes across maps come from `makeNav()` in `world.js`.
- **Change Night Patrol**: the number of smokers, round length, how far they see you (`NP_SEE_FRONT`, `NP_SEE_SIDE`,
  `NP_SEE_BACK`, `NP_SEE_RUN`) and how fast they run (`NP_SPRINT_MS`, `NP_FLEE_MS`) are at the top of the Night Patrol
  section in `server.js`. Coins per catch and the bonus are `REWARD` and `BONUS` in `public/js/patrol.js`, and `DARK`
  sets how dark the night is.
- **Add rooms or floors**: generated floors come from `floorMap()` and `building()` in `world.js`. Each floor is a list of
  rooms such as `R('class', 'Classroom 2-A', '2A')`; room kinds are listed in `furnish()`. A campus building leads into a
  map when it has `go: 'mapId'`, and is locked with `closed: 'The door is closed.'`.
- **Add a mini game spot**: `gameSpot(map, x, y, 'name')` in `world.js` makes stepping on that tile start the game.
- **Add or move NPCs**: edit `NPCS` in `public/js/world.js`. Set `wander` for how many tiles they can roam (0 = stand still).
- **Change the maps**: the campus is `buildCampus()` in `world.js`, and each interior has its own `build...()` function.
  Buildings are `bldg` objects with their own size, roof, colours, name sign and doors. Other objects are placed with
  `put(map, type, x, y)`, and the drawing for each type is in `ART` in `art.js`. If you move things around,
  raise `VERSION` in `world.js` so saved positions from the old layout are not reused.
- **Change the coin amounts**: starting coins are `START_COINS` in `public/js/account.js`; coins per student are `REWARD` in
  `public/js/lunchrush.js`; coins per smoker caught are `REWARD` in `public/js/patrol.js`; coins per class are `REWARD` in `public/js/classrush.js`; the bet choices are `BETS` in `public/js/phone.js`.
- **Change the missions**: they are listed in `build()` in `public/js/missions.js` (title, text, reward, and which
  event completes them). The events are sent from `game.js` with `Missions.track(...)`.
- **Change the clothes**: `CLOTHES` in `public/js/art.js` (name, price, colours and the pixels they change). If you add
  items, raise the matching count (`top`, `hat` or `acc`) in `LOOK_OPTS` in `world.js` so the server accepts them.
  `lady: true` lists an item under LADIES, `skirt: '#colour'` turns a top into a dress and `long: true` makes it a long one.
- **Change the food and drinks**: names, prices and which shop sells them are `FOODS` and `SHOPS` in `public/js/world.js`;
  the pictures are `FOOD_ART` in `public/js/art.js` (one entry per food id). Add the Chinese name to `public/js/lang/zh.js`.
- **Change the announcements**: edit `public/js/announcements.js` (see The notice board).
- **Change a translation**: find the English text in `public/js/lang/zh.js` and change the Chinese next to it. A text
  with no line there is shown in English. Words in `{braces}` (like `{name}` or `{n}`) are filled in by the game
  and must stay in the translation.
- **Reset your accounts**: delete them on the title screen, or clear the site's data in your browser.

## Putting it online

Any host that runs Node and supports WebSockets will work, such as Render, Railway or Fly.io.
Set the start command to `node server.js`. The server reads the port from the `PORT` environment variable.
