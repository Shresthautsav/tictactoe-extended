const CELL_SIZE = 56;
const GRID_GAP = 0;
const GRID_PADDING = 24;
const INITIAL_RADIUS = 8;
const VIEW_PADDING = 4;

const state = {
  board: new Map(),
  moves: [],
  currentPlayer: "X",
  gameOver: false,
  winner: null,
  winningLine: null,
  message: "",
  messageType: "",
};

const viewport = document.getElementById("viewport");
const gridLayer = document.getElementById("gridLayer");
const overlayLayer = document.getElementById("overlayLayer");
const turnDisplay = document.getElementById("turnDisplay");
const moveCount = document.getElementById("moveCount");
const gameMessage = document.getElementById("gameMessage");

function key(row, col) {
  return `${row},${col}`;
}

function parseKey(cellKey) {
  const [row, col] = cellKey.split(",").map(Number);
  return { row, col };
}

function getPieces() {
  return state.moves.map(({ row, col }) => ({ row, col }));
}

function getWindowBounds(pieces) {
  if (pieces.length === 0) {
    return null;
  }

  let trMin = -Infinity;
  let trMax = Infinity;
  let tcMin = -Infinity;
  let tcMax = Infinity;

  for (const { row, col } of pieces) {
    trMin = Math.max(trMin, row - 2);
    trMax = Math.min(trMax, row);
    tcMin = Math.max(tcMin, col - 2);
    tcMax = Math.min(tcMax, col);
  }

  if (trMin > trMax || tcMin > tcMax) {
    return null;
  }

  return { trMin, trMax, tcMin, tcMax };
}

function isLocked(bounds) {
  return bounds.trMin === bounds.trMax && bounds.tcMin === bounds.tcMax;
}

function isValidMove(row, col, pieces) {
  if (state.board.has(key(row, col))) {
    return false;
  }

  if (pieces.length === 0) {
    return true;
  }

  const candidate = [...pieces, { row, col }];
  return getWindowBounds(candidate) !== null;
}

function getRenderBounds(pieces) {
  let minRow = -INITIAL_RADIUS;
  let maxRow = INITIAL_RADIUS;
  let minCol = -INITIAL_RADIUS;
  let maxCol = INITIAL_RADIUS;

  for (const { row, col } of pieces) {
    minRow = Math.min(minRow, row - VIEW_PADDING);
    maxRow = Math.max(maxRow, row + VIEW_PADDING);
    minCol = Math.min(minCol, col - VIEW_PADDING);
    maxCol = Math.max(maxCol, col + VIEW_PADDING);
  }

  const windowBounds = getWindowBounds(pieces);
  if (windowBounds) {
    minRow = Math.min(minRow, windowBounds.trMin - VIEW_PADDING);
    maxRow = Math.max(maxRow, windowBounds.trMax + 2 + VIEW_PADDING);
    minCol = Math.min(minCol, windowBounds.tcMin - VIEW_PADDING);
    maxCol = Math.max(maxCol, windowBounds.tcMax + 2 + VIEW_PADDING);
  }

  return { minRow, maxRow, minCol, maxCol };
}

function isLockedBoardFull(pieces, bounds) {
  if (!bounds || !isLocked(bounds)) {
    return false;
  }

  for (let row = bounds.trMin; row <= bounds.trMin + 2; row += 1) {
    for (let col = bounds.tcMin; col <= bounds.tcMin + 2; col += 1) {
      if (!state.board.has(key(row, col))) {
        return false;
      }
    }
  }

  return true;
}

function findWinningLine(board) {
  const cells = [...board.entries()];
  const byPlayer = { X: [], O: [] };

  for (const [cellKey, mark] of cells) {
    byPlayer[mark].push(parseKey(cellKey));
  }

  for (const player of ["X", "O"]) {
    const positions = byPlayer[player];
    const seen = new Set(positions.map(({ row, col }) => key(row, col)));

    for (const { row, col } of positions) {
      const lines = [
        [
          { row, col },
          { row, col: col + 1 },
          { row, col: col + 2 },
        ],
        [
          { row, col },
          { row: row + 1, col },
          { row: row + 2, col },
        ],
        [
          { row, col },
          { row: row + 1, col: col + 1 },
          { row: row + 2, col: col + 2 },
        ],
        [
          { row, col },
          { row: row + 1, col: col - 1 },
          { row: row + 2, col: col - 2 },
        ],
      ];

      for (const line of lines) {
        if (line.every(({ row: r, col: c }) => seen.has(key(r, c)))) {
          return { player, line };
        }
      }
    }
  }

  return null;
}

function cellCenter(row, col, renderBounds) {
  const x =
    GRID_PADDING +
    (col - renderBounds.minCol) * (CELL_SIZE + GRID_GAP) +
    CELL_SIZE / 2;
  const y =
    GRID_PADDING +
    (row - renderBounds.minRow) * (CELL_SIZE + GRID_GAP) +
    CELL_SIZE / 2;
  return { x, y };
}

function setMessage(text, type = "") {
  state.message = text;
  state.messageType = type;
  gameMessage.textContent = text;
  gameMessage.className = `game-message${type ? ` game-message-${type}` : ""}`;
}

function renderWinningLine(renderBounds) {
  if (!state.winningLine || state.winningLine.length !== 3) {
    return;
  }

  const cols = renderBounds.maxCol - renderBounds.minCol + 1;
  const rows = renderBounds.maxRow - renderBounds.minRow + 1;
  const width = GRID_PADDING * 2 + cols * CELL_SIZE;
  const height = GRID_PADDING * 2 + rows * CELL_SIZE;

  const [start, , end] = state.winningLine;
  const from = cellCenter(start.row, start.col, renderBounds);
  const to = cellCenter(end.row, end.col, renderBounds);
  const color = state.winner === "X" ? "#ff6b6b" : "#4dabf7";

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "win-line-svg");
  svg.setAttribute("width", String(width));
  svg.setAttribute("height", String(height));
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);

  const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
  line.setAttribute("x1", String(from.x));
  line.setAttribute("y1", String(from.y));
  line.setAttribute("x2", String(to.x));
  line.setAttribute("y2", String(to.y));
  line.setAttribute("stroke", color);
  line.setAttribute("stroke-width", "5");
  line.setAttribute("stroke-linecap", "round");

  svg.appendChild(line);
  overlayLayer.appendChild(svg);
}

function render() {
  const pieces = getPieces();
  const bounds = getWindowBounds(pieces);
  const renderBounds = getRenderBounds(pieces);

  gridLayer.innerHTML = "";
  overlayLayer.innerHTML = "";

  const rows = renderBounds.maxRow - renderBounds.minRow + 1;
  const cols = renderBounds.maxCol - renderBounds.minCol + 1;

  gridLayer.style.gridTemplateColumns = `repeat(${cols}, ${CELL_SIZE}px)`;
  gridLayer.style.gridTemplateRows = `repeat(${rows}, ${CELL_SIZE}px)`;

  for (let row = renderBounds.minRow; row <= renderBounds.maxRow; row += 1) {
    for (let col = renderBounds.minCol; col <= renderBounds.maxCol; col += 1) {
      const cellKey = key(row, col);
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "cell";
      cell.dataset.row = String(row);
      cell.dataset.col = String(col);
      cell.setAttribute("aria-label", `Cell row ${row}, column ${col}`);

      const mark = state.board.get(cellKey);
      if (mark) {
        cell.classList.add("taken");
        cell.innerHTML = `<span class="mark-${mark.toLowerCase()}">${mark}</span>`;
        cell.disabled = true;
      } else if (state.gameOver) {
        cell.classList.add("inactive");
        cell.disabled = true;
      }

      cell.addEventListener("click", () => handleMove(row, col));
      gridLayer.appendChild(cell);
    }
  }

  renderWinningLine(renderBounds);

  if (state.gameOver) {
    turnDisplay.textContent = "—";
    turnDisplay.className = "status-value turn-indicator";
  } else {
    turnDisplay.textContent = state.currentPlayer;
    turnDisplay.className = `status-value turn-indicator player-${state.currentPlayer.toLowerCase()}`;
  }

  moveCount.textContent = String(state.moves.length);

  if (state.message) {
    setMessage(state.message, state.messageType);
  } else {
    gameMessage.textContent = "";
    gameMessage.className = "game-message";
  }

  if (pieces.length > 0) {
    focusAroundPieces(pieces, renderBounds, bounds);
  }
}

function focusAroundPieces(pieces, renderBounds, windowBounds) {
  let focusRow = pieces[pieces.length - 1].row;
  let focusCol = pieces[pieces.length - 1].col;

  if (windowBounds && isLocked(windowBounds)) {
    focusRow = windowBounds.trMin + 1;
    focusCol = windowBounds.tcMin + 1;
  }

  const cellTop =
    GRID_PADDING + (focusRow - renderBounds.minRow) * (CELL_SIZE + GRID_GAP);
  const cellLeft =
    GRID_PADDING + (focusCol - renderBounds.minCol) * (CELL_SIZE + GRID_GAP);

  const targetTop = cellTop - viewport.clientHeight / 2 + CELL_SIZE / 2;
  const targetLeft = cellLeft - viewport.clientWidth / 2 + CELL_SIZE / 2;

  viewport.scrollTo({
    top: Math.max(0, targetTop),
    left: Math.max(0, targetLeft),
    behavior: pieces.length <= 2 ? "smooth" : "auto",
  });
}

function handleMove(row, col) {
  if (state.gameOver) {
    return;
  }

  const cellKey = key(row, col);
  const pieces = getPieces();

  if (state.board.has(cellKey)) {
    setMessage("That cell is already taken.", "error");
    render();
    return;
  }

  if (!isValidMove(row, col, pieces)) {
    setMessage(
      "Invalid placement — all pieces must fit inside the same 3×3 square.",
      "error"
    );
    render();
    return;
  }

  const player = state.currentPlayer;

  state.board.set(cellKey, player);
  state.moves.push({ row, col, player });

  const winResult = findWinningLine(state.board);
  if (winResult) {
    state.gameOver = true;
    state.winner = winResult.player;
    state.winningLine = winResult.line;
    setMessage(`Player ${winResult.player} wins!`, "win");
  } else {
    const updatedPieces = getPieces();
    const updatedBounds = getWindowBounds(updatedPieces);
    if (isLockedBoardFull(updatedPieces, updatedBounds)) {
      state.gameOver = true;
      setMessage("Draw — the board is full with no winner.", "draw");
    } else {
      state.currentPlayer = player === "X" ? "O" : "X";
      state.message = "";
      state.messageType = "";
    }
  }

  render();
}

function resetGame() {
  state.board = new Map();
  state.moves = [];
  state.currentPlayer = "X";
  state.gameOver = false;
  state.winner = null;
  state.winningLine = null;
  state.message = "";
  state.messageType = "";
  viewport.scrollTo({ top: 0, left: 0 });
  render();
}

document.getElementById("resetBtn").addEventListener("click", resetGame);

render();
