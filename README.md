# Brightleaf Academy Online

A tiny multiplayer RPG set on a school campus, drawn in a chunky 8-bit handheld style.
Walk around the campus with friends and chat.

The campus is laid out after the real **NTNU Linkou Campus** (National Taiwan Normal University),
from its OpenStreetMap and Google Maps views. See [campus-map.jpg](campus-map.jpg) for the whole map.

All art, music and sound are generated in code. There are no image or audio files.

## Run it

You need [Node.js](https://nodejs.org) 18 or newer. There is nothing to install.

```powershell
cd E:\co-pilot\brightleaf-online
node server.js
```

Open **http://localhost:3000**. Pass a port to use a different one: `node server.js 8080`.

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
| Enter / T | Open chat |
| 1-5 | Emotes: ! ? heart note drop |
| P | Phone (the Tasks app starts mini games from anywhere) |
| I | Backpack |
| M | Sound on/off |
| H | Help |

On phones and tablets, an on-screen D-pad appears, with a B button that toggles running and a chat button.

## What's on campus

Roughly 1 tile = 7 m, with north at the top. The forested hillside wraps around everything.

- **West**: the main gate on Ren'ai Rd (bus stop, gate stone, guard booth, car park), Xinliao Rd,
  the Lotus Pond, the Clock Tower, the Auditorium, scooter parking and the Parents' Dormitory
- **Centre**: Science Hall, the Overseas Student Education Building (post office), Lequn Hall and
  Jingye Hall around the pedestrian plaza, the Administration Building, the Teacher Research Center,
  the Gymnasium and the SCTOP Building
- **North**: Pu Hall, Girls' Dorm 1, Boys' Dorms 1 and 2, Cheng Hall, Zheng Hall, the Student Cafeteria,
  the courtyard garden, the Library, the Health Center, the Guest House, tennis courts and the north bus stop
- **East**: volleyball and basketball courts, the lake with its pavilion, the swimming pool, and the
  400 m track with a football pitch and reviewing stand

You can walk into four buildings:

- **Lequn Hall**: a classroom, the science lab, lockers and a trophy case
- **Library**: bookshelves, reading tables and computers
- **Student Cafeteria**: serving counter and lunch tables
- **Gymnasium**: court, bleachers and scoreboard

Teachers, students, the janitor, a crossing guard and Mochi the cat stand or wander around campus.
You can't talk to them: the only thing to play right now is the Lunch Rush mini game.

## Mini game: Lunch Rush

Open your **phone** (P, or the PHONE button in the bottom-right corner) and go to **Tasks > Lunch Rush**. You can play
from anywhere on campus. You can also walk into the Student Cafeteria kitchen (through the doorway at the east end of
the counter) and stand on the blinking **yellow mat**.

- Students line up at the counter. The one at the front orders **1 main dish (A-E)** and **3 side dishes (1-10)**,
  for example `B + 2, 4, 4`. Side dishes can repeat, and their order doesn't matter.
- Press the keys (A-E for mains, 1-9 and 0 for side dish 10) or tap the dish buttons. When the lunch box matches
  the order it's served automatically and the next student steps up.
- A wrong dish buzzes and freezes you for a moment.
- You have **60 seconds**. Your score is how many students you served. Your personal best is saved (single player).

### Playing a friend

On the phone: **Tasks > Lunch Rush > Multiplayer**.

- **Create room**: pick a mode and you get a 4-letter room code. Send it to your friend.
- **Join room**: type your friend's code. The match starts with a 3-2-1 countdown as soon as you join.

| Mode | How it works |
| --- | --- |
| **1 Two lines** | Two counters, two lines. You both get the same orders in the same sequence. Most students served in 60 seconds wins. |
| **2 One line** | Two counters share one line. Whoever finishes the lunch box first gets that student; the other box is cleared ("TOO SLOW!"). |

The server sends the orders, checks every lunch box, keeps score and picks the winner. After a match both players can press
**REMATCH**. If someone leaves mid-match, the other player wins. Rooms nobody joins expire after 10 minutes.

## Phone and backpack

- The **phone** slides up from the bottom-right corner. For now it has one app, **Tasks**, which lists the mini games.
- The **backpack** has 12 slots and is saved on the server with your student. Nothing in the game hands out items yet, so it
  starts empty.

| Main dishes | Side dishes |
| --- | --- |
| A Chicken Leg, B Pork Chop, C Grilled Fish, D Braised Pork, E Fried Shrimp | 1 Cabbage, 2 Tomato Egg, 3 Braised Egg, 4 Bean Sprouts, 5 Broccoli, 6 Corn, 7 Carrot, 8 Potato Leaves, 9 Tempura, 10 Mapo Tofu |

## How the game works

- **Multiplayer**: everyone on the server sees each other walk around in real time, with chat bubbles and emotes.
- **Your student is saved** by name in `data/players.json` (look, position, best scores and backpack). A name is tied to the
  browser that first used it, so other players can't take over your student by typing your name.
- The top-right corner shows how many players are online.

## Files

```
server.js          HTTP + WebSocket server, game state, NPC wandering, saving
public/index.html  page layout and UI
public/style.css   retro UI styling
public/js/world.js maps, objects, doors, NPCs (shared by the browser and the server)
public/js/art.js   every tile, building, sprite and icon, drawn pixel by pixel
public/js/audio.js chiptune sound effects and the background music loop
public/js/game.js  game loop, movement, camera, chat, networking
public/js/lunchrush.js  the Lunch Rush canteen mini game (single player and both multiplayer modes)
public/js/phone.js the phone and its Tasks app, including creating and joining rooms
public/js/bag.js   the backpack panel
```

## Customising

- **Change Lunch Rush**: the dish names, round length (`ROUND_MS`) and wrong-dish pause (`LOCK_MS`) are at the top of
  `public/js/lunchrush.js`; the dish pictures are `DISH` in `art.js`.
- **Add a mini game spot**: `gameSpot(map, x, y, 'name')` in `world.js` makes stepping on that tile start the game.
- **Add or move NPCs**: edit `NPCS` in `public/js/world.js`. Set `wander` for how many tiles they can roam (0 = stand still).
- **Change the maps**: the campus is `buildCampus()` in `world.js`, and each interior has its own `build...()` function.
  Buildings are `bldg` objects with their own size, roof, colours, name sign and doors. Other objects are placed with
  `put(map, type, x, y)`, and the drawing for each type is in `ART` in `art.js`. If you move things around,
  raise `VERSION` in `world.js` so saved positions from the old layout are not reused.
- **Reset all saved players**: stop the server and delete the `data` folder.

## Putting it online

Any host that runs Node and supports WebSockets will work, such as Render, Railway or Fly.io.
Set the start command to `node server.js`. The server reads the port from the `PORT` environment variable.
