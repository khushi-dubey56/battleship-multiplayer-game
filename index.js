const http = require("http");
const express = require("express");
const { Server } = require("socket.io");
const path = require("path");
const PORT = process.env.PORT || 7000;

const app = express();
const server = http.createServer(app);
const io = new Server(server);

let turn = {};
let shots = {};
let ships = {};
let hits = {};
let stop = {};

const FLEET = [2, 3, 3, 4, 5];

function isValidCell(cell) {
  return (
    Array.isArray(cell) &&
    cell.length === 2 &&
    Number.isInteger(cell[0]) &&
    Number.isInteger(cell[1]) &&
    cell[0] >= 0 &&
    cell[0] <= 9 &&
    cell[1] >= 0 &&
    cell[1] <= 9
  );
}
function isStraightline(ship) {
  const row = ship[0][0];
  const col = ship[0][1];
  let horizontal;

  if (ship[1][0] === row) {
    horizontal = true;
  } else if (ship[1][1] === col) {
    horizontal = false;
  } else {
    return false;
  }

  for (let i = 0; i < ship.length; i++) {
    const expectedRow = horizontal ? row : row + i;
    const expectedCol = horizontal ? col + i : col;
    if (ship[i][0] !== expectedRow || ship[i][1] !== expectedCol) {
      return false;
    }
  }
  return true;
}

// cheap checkss

function isValidPlacement(ships) {
  if (!Array.isArray(ships) || FLEET.length !== ships.length) {
    return false;
  }
  if (!ships.every((ship) => Array.isArray(ship))) {
    return false;
  }

  const lengths = ships.map((ship) => ship.length).sort((a, b) => a - b);

  for (let i = 0; i < lengths.length; i++) {
    if (lengths[i] !== FLEET[i]) {
      return false;
    }
  }
  if (!ships.every((ship) => ship.every((cell) => isValidCell(cell)))) {
    return false;
  }
  if (!ships.every((ship) => isStraightline(ship))) {
    return false;
  }

  // the overlap check
  const cellString = ships.flat().map(([row, col]) => `${row},${col}`);

  const uniqueCells = new Set(cellString);
  if (cellString.length !== uniqueCells.size) {
    return false;
  }
  return true;
}

function getPlayer(socket, room) {
  const player = Array.from(io.sockets.adapter.rooms.get(room) || []);
  if (socket.id === player[0]) return "player 1";
  if (socket.id === player[1]) return "player 2";
}

io.on("connection", (socket) => {
  let currentRoom;

  socket.on("join room", (room) => {
    const roomSize = io.sockets.adapter.rooms.get(room)?.size || 0;

    if (roomSize >= 2) {
      // check there the player is already in the room  then emit already in this room
      socket.emit("room is full");
      return;
    }
    if (socket.rooms.size > 1) {
      socket.emit("you are already in one room");
      return;
    }

    currentRoom = room;
    socket.join(currentRoom);

    if (roomSize == 0) {
      socket.emit("assigned player", "player 1");
    } else {
      socket.emit("assigned player", "player 2");
      turn[currentRoom] = "player 1";
    }

    io.to(currentRoom).emit("room joined", currentRoom);
  });

  socket.on("fire", (data) => {
    if (!data || !isValidCell([data.row, data.col])) {
      socket.emit("invalid shot");
      return;
    }

    const { row, col } = data;
    if (!currentRoom) return;

    if (stop[currentRoom]) {
      socket.emit("game finished");
      return;
    }

    const currentplayer = getPlayer(socket, currentRoom);

    if (turn[currentRoom] != currentplayer) {
      socket.emit("not your turn");
      return;
    }

    const opponent = currentplayer == "player 1" ? "player 2" : "player 1";

    const enemyships = ships[currentRoom]?.[opponent];
    const myShips = ships[currentRoom]?.[currentplayer];

    if (!enemyships || !myShips) {
      socket.emit("not ready");
      return;
    }

    if (!shots[currentRoom]) shots[currentRoom] = {};
    if (!shots[currentRoom][currentplayer])
      shots[currentRoom][currentplayer] = [];
    //empty list it is

    if (shots[currentRoom][currentplayer].includes(`${row},${col}`)) {
      socket.emit("already fired", { row, col });
      return;
    }
    shots[currentRoom][currentplayer].push(`${row},${col}`);

    const result = enemyships.some((ship) =>
      ship.some((cell) => row === cell[0] && col === cell[1]),
    );

    if (result) {
      if (!hits[currentRoom]) hits[currentRoom] = {};
      if (!hits[currentRoom][currentplayer])
        hits[currentRoom][currentplayer] = 0;
      hits[currentRoom][currentplayer] += 1;
    }

    io.to(currentRoom).emit("fire result", {
      row: row,
      col: col,
      by: currentplayer,
      hit: result,
    });

    const totalcells = enemyships.flat().length;
    if (result && hits[currentRoom][currentplayer] === totalcells) {
      io.to(currentRoom).emit("game over", currentplayer);
      stop[currentRoom] = true;
    }
    //  console.log(totalcells)

    turn[currentRoom] = opponent;
  });

  socket.on("place ships", (myships) => {
    if (!currentRoom) return;

    const player = getPlayer(socket, currentRoom);
    if (!player) return;

    if (ships[currentRoom]?.[player]) {
      socket.emit("invalid placement");
      return;
    }
    if (!isValidPlacement(myships)) {
      socket.emit("invalid placement");
      return;
    }

    if (!ships[currentRoom]) ships[currentRoom] = {};
    ships[currentRoom][player] = myships;
    socket.emit("ships accepted");
    //new
    if (ships[currentRoom]["player 1"] && ships[currentRoom]["player 2"]) {
      io.to(currentRoom).emit("game start", turn[currentRoom]);
    }
  });
  socket.on("disconnect", () => {
    if (!currentRoom) return;

    io.to(currentRoom).emit("opponent left");

    delete turn[currentRoom];
    delete ships[currentRoom];
    delete shots[currentRoom];
    delete hits[currentRoom];
    delete stop[currentRoom];

    io.in(currentRoom).socketsLeave(currentRoom);
  });
});

// app.use(express.static(path.resolve("./public")));
app.use(express.static(path.join(__dirname, "public")))



server.listen(PORT, () => {
  console.log(`server running at ${PORT}`);
});
