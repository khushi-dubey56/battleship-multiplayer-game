# Battleship: Real-Time Multiplayer Game

A two-player Battleship game that runs in the browser. Players join a room, place their own fleet, and take turns firing at each other in real time over WebSockets.

**Live demo:** https://battleship-multiplayer-game-ak2c.onrender.com/

## Features

- Room-based matchmaking: several games can run at the same time, one per room
- Ship placement: click to place a 5-ship fleet (sizes 5, 4, 3, 3, 2), with a Rotate button
- Turn-based play with live hit and miss updates on two boards (your board and the enemy board), with "your turn / opponent's turn" messages
- Win detection with a centered win/lose popup, and a game lock so no moves are accepted after the game ends
- Opponent-disconnect handling: the other player is notified and the room is reset

## Tech stack

Node.js, Express, Socket.IO, vanilla JavaScript, HTML, CSS

## Run it locally

```bash
npm install
npm start
```

For auto-restart while editing, use `npm run dev` (needs nodemon).

Open `http://localhost:8000` in two browser tabs, click the same room in both, place your ships, and press **Ready** in both tabs.

## How it works

The server is the single source of truth. The browser only displays the game and sends what the player clicked. Every message from the client is validated on the server, because anyone can bypass the page and send raw socket events.

**Per-room state on the server:** `turn`, `ships`, `shots`, `hits` and `stop` (game finished), each keyed by room name.

**Firing a shot** (`fire` event), in order:

1. Validate the message: it must exist, and row and column must be whole numbers from 0 to 9
2. Reject if the game is already finished
3. Reject if it is not this player's turn
4. Reject if either player has not placed ships yet
5. Reject a repeated shot at the same cell
6. Detect a hit with nested `.some()` over the enemy fleet
7. Count hits, send the result to the room, and declare a winner when every ship cell is hit (the total is computed from the fleet, not hardcoded)
8. Pass the turn to the opponent

**Ship placement validation** (`place ships` event), cheapest checks first:

1. Input is an array of exactly 5 ships
2. Every ship is an array
3. Ship lengths match the fleet (2, 3, 3, 4, 5), in any order
4. Every cell is a pair of whole numbers from 0 to 9
5. Every ship is a straight, connected line
6. No two ships overlap (cells are turned into `"row,col"` strings and compared with a `Set`)

A player can place ships only once per game.

## Project structure

```
index.js          Express + Socket.IO server and all game rules
public/index.html Game page (boards, placement, status messages)
public/style.css  All styling (colors, layout, board look)
public/ocean.mp4  Background video
package.json      Dependencies and start scripts
```

## Known limitations

- Game state is kept in memory, so restarting the server clears all games
- A game ends when a player disconnects (no reconnecting)
- Two fixed rooms (Room 13 and Room 14)

## Possible next steps

- "You sunk my ship" detection that reveals a ship only when all of its cells are hit
- A reset button during ship placement
- Reconnect support using a stable player ID instead of the socket ID
- Persist state in Redis so games survive a restart