/**
 * Exhaustive enumeration for Extended Tic-Tac-Toe (translation-normalized:
 * first X is always at (0,0)).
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

  let trMin = -Infinity;
  let trMax = Infinity;
  let tcMin = -Infinity;
  let tcMax = Infinity;

  for (const { r, c } of pieces) {
    trMin = Math.max(trMin, r - 2);
    trMax = Math.min(trMax, r);
    tcMin = Math.max(tcMin, c - 2);
    tcMax = Math.min(tcMax, c);
  }

  if (trMin > trMax || tcMin > tcMax) return null;
  return { trMin, trMax, tcMin, tcMax };
}

function isLocked(bounds) {
  return bounds.trMin === bounds.trMax && bounds.tcMin === bounds.tcMax;
}

function windowCount(bounds) {
  return (bounds.trMax - bounds.trMin + 1) * (bounds.tcMax - bounds.tcMin + 1);
}

function isValidPlacement(cells, r, c) {
  if (cells.has(key(r, c))) return false;
  const next = new Map(cells);
  next.set(key(r, c), "?");
  return getWindowBounds(next) !== null;
}

function getValidMoves(cells) {
  const pieces = [...cells.keys()].map(parseKey);
  let minR = 0;
  let maxR = 0;
  let minC = 0;
  let maxC = 0;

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
  } else if (pieces.length === 0) {
    minR = -2;
    maxR = 2;
    minC = -2;
    maxC = 2;
  }

  const moves = [];
  for (let r = minR; r <= maxR; r += 1) {
    for (let c = minC; c <= maxC; c += 1) {
      if (isValidPlacement(cells, r, c)) moves.push({ r, c });
    }
  }
  return moves;
}

function checkWinner(cells) {
  const entries = [...cells.entries()];
  for (const player of ["X", "O"]) {
    const positions = entries.filter(([, mark]) => mark === player).map(([k]) => parseKey(k));
    const seen = new Set(positions.map(({ r, c }) => key(r, c)));

    for (const { r, c } of positions) {
      const lines = [
        [
          [r, c],
          [r, c + 1],
          [r, c + 2],
        ],
        [
          [r, c],
          [r + 1, c],
          [r + 2, c],
        ],
        [
          [r, c],
          [r + 1, c + 1],
          [r + 2, c + 2],
        ],
        [
          [r, c],
          [r + 1, c - 1],
          [r + 2, c - 2],
        ],
      ];

      for (const line of lines) {
        if (line.every(([rr, cc]) => seen.has(key(rr, cc)))) return player;
      }
    }
  }
  return null;
}

function boardKey(cells, player) {
  const parts = [...cells.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, mark]) => `${k}:${mark}`);
  return `${player}|${parts.join(";")}`;
}

function canonicalBoardKey(cells, player) {
  const keys = [...cells.keys()].map(parseKey);
  let best = null;

  const transforms = [
    (r, c) => [r, c],
    (r, c) => [-c, r],
    (r, c) => [-r, -c],
    (r, c) => [c, -r],
    (r, c) => [r, -c],
    (r, c) => [-c, -r],
    (r, c) => [-r, c],
    (r, c) => [c, r],
  ];

  for (const tf of transforms) {
    const rotated = new Map();
    for (const [k, mark] of cells.entries()) {
      const { r, c } = parseKey(k);
      const [nr, nc] = tf(r, c);
      rotated.set(key(nr, nc), mark);
    }

    const xs = [...rotated.entries()].filter(([, m]) => m === "X").map(([k]) => parseKey(k));
    if (xs.length === 0) continue;
    xs.sort((a, b) => a.r - b.r || a.c - b.c);
    const anchor = xs[0];
    const normalized = new Map();
    for (const [k, mark] of rotated.entries()) {
      const { r, c } = parseKey(k);
      normalized.set(key(r - anchor.r, c - anchor.c), mark);
    }

    const candidate = boardKey(normalized, player);
    if (best === null || candidate < best) best = candidate;
  }

  return best;
}

function enumerateExtended(maxDepth = 9) {
  const root = new Map([[key(0, 0), "X"]]);
  const stats = {
    positionsByDepth: Array.from({ length: maxDepth + 1 }, () => new Set()),
    canonicalPositionsByDepth: Array.from({ length: maxDepth + 1 }, () => new Set()),
    games: 0,
    winsX: 0,
    winsO: 0,
    draws: 0,
    maxBranchByDepth: Array.from({ length: maxDepth + 1 }, () => 0),
    branchSumByDepth: Array.from({ length: maxDepth + 1 }, () => 0),
    branchCountByDepth: Array.from({ length: maxDepth + 1 }, () => 0),
  };

  function dfs(cells, player, depth) {
    stats.positionsByDepth[depth].add(boardKey(cells, player));
    stats.canonicalPositionsByDepth[depth].add(canonicalBoardKey(cells, player));

    const winner = checkWinner(cells);
    if (winner) {
      stats.games += 1;
      if (winner === "X") stats.winsX += 1;
      else stats.winsO += 1;
      return;
    }

    const bounds = getWindowBounds(cells);
    const locked = bounds && isLocked(bounds);
    const filled = cells.size;

    if (locked && bounds) {
      let empty = 0;
      for (let r = bounds.trMin; r <= bounds.trMin + 2; r += 1) {
        for (let c = bounds.tcMin; c <= bounds.tcMin + 2; c += 1) {
          if (!cells.has(key(r, c))) empty += 1;
        }
      }
      if (empty === 0) {
        stats.games += 1;
        stats.draws += 1;
        return;
      }
    }

    if (depth >= maxDepth) {
      stats.games += 1;
      stats.draws += 1;
      return;
    }

    const moves = getValidMoves(cells);
    stats.maxBranchByDepth[depth] = Math.max(stats.maxBranchByDepth[depth], moves.length);
    stats.branchSumByDepth[depth] += moves.length;
    stats.branchCountByDepth[depth] += 1;

    for (const { r, c } of moves) {
      const next = new Map(cells);
      next.set(key(r, c), player);
      dfs(next, player === "X" ? "O" : "X", depth + 1);
    }
  }

  dfs(root, "O", 1);
  return stats;
}

function enumerateClassic(maxDepth = 9) {
  const stats = {
    positionsByDepth: Array.from({ length: maxDepth + 1 }, () => new Set()),
    canonicalPositionsByDepth: Array.from({ length: maxDepth + 1 }, () => new Set()),
    games: 0,
    winsX: 0,
    winsO: 0,
    draws: 0,
    maxBranchByDepth: Array.from({ length: maxDepth + 1 }, () => 0),
    branchSumByDepth: Array.from({ length: maxDepth + 1 }, () => 0),
    branchCountByDepth: Array.from({ length: maxDepth + 1 }, () => 0),
  };

  function dfs(cells, player, depth) {
    stats.positionsByDepth[depth].add(boardKey(cells, player));
    stats.canonicalPositionsByDepth[depth].add(canonicalBoardKey(cells, player));

    const winner = checkWinner(cells);
    if (winner) {
      stats.games += 1;
      if (winner === "X") stats.winsX += 1;
      else stats.winsO += 1;
      return;
    }

    if (cells.size >= 9) {
      stats.games += 1;
      stats.draws += 1;
      return;
    }

    const moves = [];
    for (let r = 0; r < 3; r += 1) {
      for (let c = 0; c < 3; c += 1) {
        if (!cells.has(key(r, c))) moves.push({ r, c });
      }
    }

    stats.maxBranchByDepth[depth] = Math.max(stats.maxBranchByDepth[depth], moves.length);
    stats.branchSumByDepth[depth] += moves.length;
    stats.branchCountByDepth[depth] += 1;

    for (const { r, c } of moves) {
      const next = new Map(cells);
      next.set(key(r, c), player);
      dfs(next, player === "X" ? "O" : "X", depth + 1);
    }
  }

  dfs(new Map(), "X", 0);
  return stats;
}

function move2Analysis() {
  const root = new Map([[key(0, 0), "X"]]);
  const moves = getValidMoves(root);
  const transforms = [
    (r, c) => [r, c],
    (r, c) => [-c, r],
    (r, c) => [-r, -c],
    (r, c) => [c, -r],
    (r, c) => [r, -c],
    (r, c) => [-c, -r],
    (r, c) => [-r, c],
    (r, c) => [c, r],
  ];

  const classes = new Map();
  for (const { r, c } of moves) {
    let canonical = null;
    for (const tf of transforms) {
      const [nr, nc] = tf(r, c);
      const label = `${nr},${nc}`;
      if (canonical === null || label < canonical) canonical = label;
    }

    const cells = new Map(root);
    cells.set(key(r, c), "O");
    const bounds = getWindowBounds(cells);
    const meta = {
      example: `O at (${r},${c})`,
      canonical,
      windows: windowCount(bounds),
      locked: isLocked(bounds),
      rowSpan: Math.max(r, 0) - Math.min(r, 0),
      colSpan: Math.max(c, 0) - Math.min(c, 0),
    };

    if (!classes.has(canonical)) classes.set(canonical, { ...meta, count: 1, reps: [meta.example] });
    else {
      const entry = classes.get(canonical);
      entry.count += 1;
      entry.reps.push(meta.example);
    }
  }

  return { rawMoves: moves.length, classes: [...classes.values()] };
}

function classicMove2Classes() {
  const classes = new Map();
  const firstClasses = [
    { name: "center", moves: [[1, 1]] },
    { name: "corner", moves: [[0, 0]] },
    { name: "edge", moves: [[0, 1]] },
  ];

  for (const first of firstClasses) {
    const root = new Map([[key(first.moves[0][0], first.moves[0][1]), "X"]]);
    const moves = getValidMovesClassic(root);
    classes.set(first.name, moves.length);
  }

  return classes;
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

function move3ByMove2Class() {
  const move2 = move2Analysis();
  const out = [];

  for (const cls of move2.classes) {
    const [r, c] = cls.canonical.split(",").map(Number);
    const cells = new Map([
      [key(0, 0), "X"],
      [key(r, c), "O"],
    ]);
    const moves = getValidMoves(cells);
    const bounds = getWindowBounds(cells);

    const canonicalMove3 = new Set();
    const transforms = [
      (r, c) => [r, c],
      (r, c) => [-c, r],
      (r, c) => [-r, -c],
      (r, c) => [c, -r],
      (r, c) => [r, -c],
      (r, c) => [-c, -r],
      (r, c) => [-r, c],
      (r, c) => [c, r],
    ];

    for (const move of moves) {
      let best = null;
      for (const tf of transforms) {
        const rotated = new Map();
        for (const [k, mark] of cells.entries()) {
          const p = parseKey(k);
          const [nr, nc] = tf(p.r, p.c);
          rotated.set(key(nr, nc), mark);
        }
        const xs = [...rotated.entries()].filter(([, m]) => m === "X").map(([k]) => parseKey(k));
        xs.sort((a, b) => a.r - b.r || a.c - b.c);
        const anchor = xs[0];
        const [rr, cc] = tf(move.r, move.c);
        const norm = key(rr - anchor.r, cc - anchor.c);
        if (best === null || norm < best) best = norm;
      }
      canonicalMove3.add(best);
    }

    out.push({
      move2Canonical: cls.canonical,
      move2Windows: cls.windows,
      move2Locked: cls.locked,
      rawMove3: moves.length,
      classesMove3: canonicalMove3.size,
    });
  }

  return out;
}

const move2 = move2Analysis();
const move3 = move3ByMove2Class();
const extended = enumerateExtended(9);
const classic = enumerateClassic(9);

function avgBranch(stats, depth) {
  if (stats.branchCountByDepth[depth] === 0) return 0;
  return stats.branchSumByDepth[depth] / stats.branchCountByDepth[depth];
}

console.log("=== MOVE 2 (O response after X at origin) ===");
console.log(`Raw legal second moves: ${move2.rawMoves}`);
console.log(`D4 equivalence classes: ${move2.classes.length}`);
for (const cls of move2.classes.sort((a, b) => a.canonical.localeCompare(b.canonical))) {
  console.log(
    `- class ${cls.canonical}: ${cls.count} cells, windows=${cls.windows}, locked=${cls.locked}`
  );
}

console.log("\n=== MOVE 3 branching by move-2 class ===");
for (const row of move3.sort((a, b) => a.move2Canonical.localeCompare(b.move2Canonical))) {
  console.log(
    `- after O@${row.move2Canonical}: ${row.rawMove3} raw moves, ${row.classesMove3} symmetric classes, locked=${row.move2Locked}`
  );
}

console.log("\n=== CLASSIC MOVE 2 OPTIONS (depends on X opening) ===");
for (const [name, count] of classicMove2Classes()) {
  console.log(`- X ${name}: ${count} replies for O`);
}

console.log("\n=== FULL GAME TREE (depth-limited exhaustive, no symmetry reduction in tree) ===");
console.log(`Classic total games: ${classic.games}`);
console.log(`Extended total games:  ${extended.games}`);
console.log(`Ratio extended/classic: ${(extended.games / classic.games).toFixed(2)}x`);

console.log("\n=== POSITION COUNTS BY PLY ===");
console.log("ply | classic positions | ext positions | classic canonical | ext canonical");
for (let d = 0; d <= 9; d += 1) {
  console.log(
    `${String(d).padStart(3)} | ${String(classic.positionsByDepth[d].size).padStart(17)} | ${String(extended.positionsByDepth[d].size).padStart(13)} | ${String(classic.canonicalPositionsByDepth[d].size).padStart(17)} | ${extended.canonicalPositionsByDepth[d].size}`
  );
}

console.log("\n=== AVERAGE BRANCHING FACTOR BY PLY ===");
for (let d = 0; d <= 6; d += 1) {
  const c = avgBranch(classic, d);
  const e = avgBranch(extended, d);
  if (c || e) {
    console.log(
      `ply ${d}: classic avg=${c.toFixed(2)} max=${classic.maxBranchByDepth[d]} | extended avg=${e.toFixed(2)} max=${extended.maxBranchByDepth[d]}`
    );
  }
}

console.log("\n=== TERMINAL OUTCOMES IN FULL ENUMERATION ===");
console.log(
  `Classic: X wins=${classic.winsX}, O wins=${classic.winsO}, draws=${classic.draws}`
);
console.log(
  `Extended: X wins=${extended.winsX}, O wins=${extended.winsO}, draws=${extended.draws}`
);
