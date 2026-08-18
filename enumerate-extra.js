/**
 * Supplemental analysis: classic openings vs extended normalization.
 */

function key(r, c) {
  return `${r},${c}`;
}

function parseKey(k) {
  const [r, c] = k.split(",").map(Number);
  return { r, c };
}

function getWindowBounds(cells) {
  const pieces = [...cells.keys()].map(parseKey);
  if (pieces.length === 0) return null;
  let trMin = -Infinity, trMax = Infinity, tcMin = -Infinity, tcMax = Infinity;
  for (const { r, c } of pieces) {
    trMin = Math.max(trMin, r - 2);
    trMax = Math.min(trMax, r);
    tcMin = Math.max(tcMin, c - 2);
    tcMax = Math.min(tcMax, c);
  }
  if (trMin > trMax || tcMin > tcMax) return null;
  return { trMin, trMax, tcMin, tcMax };
}

function isValidPlacement(cells, r, c) {
  if (cells.has(key(r, c))) return false;
  const next = new Map(cells);
  next.set(key(r, c), "?");
  return getWindowBounds(next) !== null;
}

function getValidMovesExtended(cells) {
  const pieces = [...cells.keys()].map(parseKey);
  let minR = 0, maxR = 0, minC = 0, maxC = 0;
  for (const { r, c } of pieces) {
    minR = Math.min(minR, r - 3);
    maxR = Math.max(maxR, r + 3);
    minC = Math.min(minC, c - 3);
    maxC = Math.max(maxC, c + 3);
  }
  const bounds = getWindowBounds(cells);
  if (bounds) {
    minR = Math.min(minR, bounds.trMin - 2);
    maxR = Math.max(maxR, bounds.trMax + 4);
    minC = Math.min(minC, bounds.tcMin - 2);
    maxC = Math.max(maxC, bounds.tcMax + 4);
  }
  const moves = [];
  for (let r = minR; r <= maxR; r += 1) {
    for (let c = minC; c <= maxC; c += 1) {
      if (isValidPlacement(cells, r, c)) moves.push({ r, c });
    }
  }
  return moves;
}

function getValidMovesClassic(cells) {
  const moves = [];
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      if (!cells.has(key(r, c))) moves.push({ r, c });
    }
  }
  return moves;
}

function checkWinner(cells) {
  const entries = [...cells.entries()];
  for (const player of ["X", "O"]) {
    const positions = entries.filter(([, m]) => m === player).map(([k]) => parseKey(k));
    const seen = new Set(positions.map(({ r, c }) => key(r, c)));
    for (const { r, c } of positions) {
      const lines = [
        [[r, c], [r, c + 1], [r, c + 2]],
        [[r, c], [r + 1, c], [r + 2, c]],
        [[r, c], [r + 1, c + 1], [r + 2, c + 2]],
        [[r, c], [r + 1, c - 1], [r + 2, c - 2]],
      ];
      for (const line of lines) {
        if (line.every(([rr, cc]) => seen.has(key(rr, cc)))) return player;
      }
    }
  }
  return null;
}

function openingClass(r, c) {
  const isCenter = r === 1 && c === 1;
  const isCorner = (r === 0 || r === 2) && (c === 0 || c === 2);
  if (isCenter) return "center";
  if (isCorner) return "corner";
  return "edge";
}

function enumerateClassicByOpening() {
  const stats = {
    center: { games: 0, x: 0, o: 0, d: 0 },
    corner: { games: 0, x: 0, o: 0, d: 0 },
    edge: { games: 0, x: 0, o: 0, d: 0 },
  };

  function dfs(cells, player) {
    const winner = checkWinner(cells);
    if (winner) {
      const first = [...cells.entries()].find(([, m]) => m === "X");
      const cls = openingClass(parseKey(first[0]).r, parseKey(first[0]).c);
      stats[cls].games += 1;
      if (winner === "X") stats[cls].x += 1;
      else stats[cls].o += 1;
      return;
    }
    if (cells.size >= 9) {
      const first = [...cells.entries()].find(([, m]) => m === "X");
      const cls = openingClass(parseKey(first[0]).r, parseKey(first[0]).c);
      stats[cls].games += 1;
      stats[cls].d += 1;
      return;
    }
    for (const move of getValidMovesClassic(cells)) {
      const next = new Map(cells);
      next.set(key(move.r, move.c), player);
      dfs(next, player === "X" ? "O" : "X");
    }
  }

  dfs(new Map(), "X");
  return stats;
}

function mapClassicToExtendedCoords(cells) {
  const xs = [...cells.entries()].filter(([, m]) => m === "X").map(([k]) => parseKey(k));
  const anchor = xs[0];
  const mapped = new Map();
  for (const [k, mark] of cells.entries()) {
    const { r, c } = parseKey(k);
    mapped.set(key(r - anchor.r, c - anchor.c), mark);
  }
  return mapped;
}

function isValidExtendedBoard(cells) {
  return getWindowBounds(cells) !== null;
}

function countClassicGamesNotRealizableInExtended() {
  let bad = 0;
  let badX = 0;
  const examples = [];

  function dfs(cells, player) {
    if (!isValidExtendedBoard(mapClassicToExtendedCoords(cells))) {
      bad += 1;
      if (examples.length < 5) examples.push([...cells.entries()]);
      return;
    }

    const winner = checkWinner(cells);
    if (winner || cells.size >= 9) return;

    for (const move of getValidMovesClassic(cells)) {
      const next = new Map(cells);
      next.set(key(move.r, move.c), player);
      dfs(next, player === "X" ? "O" : "X");
    }
  }

  dfs(new Map(), "X");
  return { bad, examples };
}

function countExtendedPositionsAtDepth3() {
  const root = new Map([[key(0, 0), "X"]]);
  const positions = new Set();

  function dfs(cells, player, depth) {
    if (depth === 3) {
      positions.add(
        [...cells.entries()]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([k, m]) => `${k}:${m}`)
          .join(";")
      );
      return;
    }
    for (const move of getValidMovesExtended(cells)) {
      const next = new Map(cells);
      next.set(key(move.r, move.c), player);
      dfs(next, player === "X" ? "O" : "X", depth + 1);
    }
  }

  dfs(root, "O", 1);
  return positions.size;
}

const openings = enumerateClassicByOpening();
console.log("=== CLASSIC GAMES BY X OPENING TYPE ===");
for (const [name, s] of Object.entries(openings)) {
  console.log(`${name}: total=${s.games}, X=${s.x}, O=${s.o}, draw=${s.d}`);
}
console.log(`sum=${Object.values(openings).reduce((a, s) => a + s.games, 0)}`);

const bad = countClassicGamesNotRealizableInExtended();
console.log("\n=== CLASSIC PLAYOUTS INVALID UNDER EXTENDED RULES ===");
console.log(`Count: ${bad.bad}`);

console.log("\n=== EXTENDED POSITIONS AT DEPTH 3 ===");
console.log(countExtendedPositionsAtDepth3());

// Move-2 class human labels
const labels = {
  "-1,0": "adjacent on axis (chess-rook distance 1)",
  "-1,-1": "adjacent on diagonal (chess-king distance 1)",
  "-2,0": "two steps on axis",
  "-1,-2": "knight-like (2 in one axis, 1 in other)",
  "-2,-2": "opposite corner of a 3×3 (instant lock)",
};

console.log("\n=== MOVE-2 CLASS LABELS ===");
for (const [k, v] of Object.entries(labels)) console.log(`${k}: ${v}`);
