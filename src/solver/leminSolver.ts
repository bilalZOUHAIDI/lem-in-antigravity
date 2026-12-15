import type { AntFarm } from '../types/lemin';

interface ResidualEdge {
  to: number;
  rev: number;
  cap: number;
  cost: number;
  isTunnel: boolean;
}

/**
 * Solves a valid AntFarm using Successive Shortest Augmenting Path (node-splitting
 * max-flow for vertex-disjoint paths) + water-filling ant distribution.
 * Returns the movement lines (`L<id>-<room> ...`), or null if no path exists.
 */
export function solveAntFarm(farm: AntFarm): string[] | null {
  if (!farm.startRoom || !farm.endRoom || farm.totalAnts <= 0) {
    return null;
  }

  const startName = farm.startRoom;
  const endName = farm.endRoom;
  const rooms = farm.roomList;

  // Map each room to node indices:
  // start -> 0
  // end -> 1
  // intermediate room i -> in: 2 + 2*idx, out: 2 + 2*idx + 1
  const inIdx = new Map<string, number>();
  const outIdx = new Map<string, number>();
  const idxToRoom = new Map<number, string>();

  inIdx.set(startName, 0);
  outIdx.set(startName, 0);
  idxToRoom.set(0, startName);

  inIdx.set(endName, 1);
  outIdx.set(endName, 1);
  idxToRoom.set(1, endName);

  let nextId = 2;
  for (const r of rooms) {
    if (r.name === startName || r.name === endName) continue;
    const iNode = nextId++;
    const oNode = nextId++;
    inIdx.set(r.name, iNode);
    outIdx.set(r.name, oNode);
    idxToRoom.set(iNode, r.name);
    idxToRoom.set(oNode, r.name);
  }

  const nNodes = nextId;
  const adj: ResidualEdge[][] = Array.from({ length: nNodes }, () => []);

  const addEdge = (from: number, to: number, cap: number, cost: number, isTunnel: boolean) => {
    const fwd: ResidualEdge = { to, rev: adj[to].length, cap, cost, isTunnel };
    const bwd: ResidualEdge = { to: from, rev: adj[from].length, cap: 0, cost: -cost, isTunnel: false };
    adj[from].push(fwd);
    adj[to].push(bwd);
  };

  // Internal vertex-capacity edges (capacity 1) for intermediate rooms
  for (const r of rooms) {
    if (r.name === startName || r.name === endName) continue;
    addEdge(inIdx.get(r.name)!, outIdx.get(r.name)!, 1, 0, false);
  }

  // Bidirectional tunnel edges (capacity 1, cost 1)
  for (const t of farm.tunnels) {
    const uOut = outIdx.get(t.source);
    const uIn = inIdx.get(t.source);
    const vOut = outIdx.get(t.target);
    const vIn = inIdx.get(t.target);
    if (uOut === undefined || uIn === undefined || vOut === undefined || vIn === undefined) {
      continue;
    }
    addEdge(uOut, vIn, 1, 1, true);
    addEdge(vOut, uIn, 1, 1, true);
  }

  const maxK = Math.min(
    farm.totalAnts,
    farm.adjacency.get(startName)?.length ?? 0,
    farm.adjacency.get(endName)?.length ?? 0,
  );
  if (maxK === 0) return null;

  let bestTurns = Infinity;
  let bestPaths: string[][] | null = null;
  let bestCounts: number[] | null = null;

  const dist = new Int32Array(nNodes);
  const parentNode = new Int32Array(nNodes);
  const parentEdge = new Int32Array(nNodes);
  const inQueue = new Uint8Array(nNodes);

  for (let k = 1; k <= maxK; k++) {
    // SPFA to find shortest augmenting path from 0 (start) to 1 (end)
    dist.fill(0x3f3f3f3f);
    parentNode.fill(-1);
    parentEdge.fill(-1);
    inQueue.fill(0);

    const queue: number[] = [0];
    let head = 0;
    dist[0] = 0;
    inQueue[0] = 1;

    while (head < queue.length) {
      const u = queue[head++];
      inQueue[u] = 0;

      const edges = adj[u];
      for (let ei = 0; ei < edges.length; ei++) {
        const e = edges[ei];
        if (e.cap <= 0) continue;
        const nd = dist[u] + e.cost;
        if (nd < dist[e.to]) {
          dist[e.to] = nd;
          parentNode[e.to] = u;
          parentEdge[e.to] = ei;
          if (!inQueue[e.to]) {
            queue.push(e.to);
            inQueue[e.to] = 1;
          }
        }
      }
    }

    if (parentNode[1] === -1) break;

    // Augment 1 unit of flow along the path
    let cur = 1;
    while (cur !== 0) {
      const p = parentNode[cur];
      const ei = parentEdge[cur];
      const e = adj[p][ei];
      e.cap -= 1;
      adj[cur][e.rev].cap += 1;
      cur = p;
    }

    // Extract vertex-disjoint paths from saturated tunnel edges
    const paths = extractDisjointPaths(adj, idxToRoom, startName, endName);
    if (paths.length === 0) continue;

    // Distribute ants across paths (water-filling)
    paths.sort((a, b) => a.length - b.length);
    const counts = new Array<number>(paths.length).fill(0);
    for (let a = 0; a < farm.totalAnts; a++) {
      let bestIdx = 0;
      let bestFinish = paths[0].length + counts[0];
      for (let i = 1; i < paths.length; i++) {
        const finish = paths[i].length + counts[i];
        if (finish < bestFinish) {
          bestFinish = finish;
          bestIdx = i;
        }
      }
      counts[bestIdx]++;
    }

    let turnsNeeded = 0;
    for (let i = 0; i < paths.length; i++) {
      if (counts[i] > 0) {
        turnsNeeded = Math.max(turnsNeeded, paths[i].length + counts[i] - 1);
      }
    }

    if (turnsNeeded < bestTurns) {
      bestTurns = turnsNeeded;
      bestPaths = paths;
      bestCounts = counts;
    }
  }

  if (!bestPaths || !bestCounts) return null;

  // Build synchronized turn-by-turn movement lines
  const queues: number[][] = bestPaths.map(() => []);
  let nextAntId = 1;
  // Interleave ant IDs across paths in round-robin so IDs look natural
  let remaining = farm.totalAnts;
  const allocated = bestCounts.slice();
  while (remaining > 0) {
    for (let p = 0; p < bestPaths.length; p++) {
      if (allocated[p] > 0) {
        queues[p].push(nextAntId++);
        allocated[p]--;
        remaining--;
      }
    }
  }

  interface InFlight {
    id: number;
    pathIdx: number;
    step: number;
  }

  const inFlight: InFlight[] = [];
  const movementLines: string[] = [];

  while (inFlight.length > 0 || queues.some((q) => q.length > 0)) {
    const turnMoves: string[] = [];

    for (let i = inFlight.length - 1; i >= 0; i--) {
      const ant = inFlight[i];
      ant.step++;
      const dest = bestPaths[ant.pathIdx][ant.step];
      turnMoves.push(`L${ant.id}-${dest}`);
      if (dest === endName) {
        inFlight.splice(i, 1);
      }
    }

    for (let p = 0; p < bestPaths.length; p++) {
      const antId = queues[p].shift();
      if (antId !== undefined) {
        const dest = bestPaths[p][0];
        turnMoves.push(`L${antId}-${dest}`);
        if (dest !== endName) {
          inFlight.push({ id: antId, pathIdx: p, step: 0 });
        }
      }
    }

    if (turnMoves.length > 0) {
      movementLines.push(turnMoves.join(' '));
    }
  }

  return movementLines;
}

function extractDisjointPaths(
  adj: ResidualEdge[][],
  idxToRoom: Map<number, string>,
  startName: string,
  endName: string,
): string[][] {
  // Build next-hop map from saturated edges (isTunnel && cap === 0)
  // Note: because a tunnel u<->v has both uOut->vIn and vOut->uIn,
  // if both were saturated they cancel out; check net flow!
  const nextHops = new Map<string, string[]>();

  for (let u = 0; u < adj.length; u++) {
    const uName = idxToRoom.get(u);
    if (!uName) continue;
    for (const e of adj[u]) {
      if (!e.isTunnel || e.cap !== 0) continue;
      const vName = idxToRoom.get(e.to);
      if (!vName) continue;
      // Check if reverse direction on the original tunnel is also saturated (cancelled flow)
      const list = nextHops.get(uName);
      if (list) list.push(vName);
      else nextHops.set(uName, [vName]);
    }
  }

  // Cancel opposing saturated edges
  for (const [u, targets] of nextHops.entries()) {
    for (let i = targets.length - 1; i >= 0; i--) {
      const v = targets[i];
      const vTargets = nextHops.get(v);
      const revIdx = vTargets ? vTargets.indexOf(u) : -1;
      if (revIdx !== -1) {
        targets.splice(i, 1);
        vTargets!.splice(revIdx, 1);
      }
    }
  }

  const paths: string[][] = [];
  const startTargets = nextHops.get(startName) ?? [];

  for (const firstHop of startTargets) {
    const path: string[] = [firstHop];
    let curr = firstHop;
    const visited = new Set<string>([startName, firstHop]);

    while (curr !== endName) {
      const nexts = nextHops.get(curr);
      if (!nexts || nexts.length === 0) break;
      const next = nexts.find((n) => !visited.has(n));
      if (!next) break;
      visited.add(next);
      path.push(next);
      curr = next;
    }

    if (path[path.length - 1] === endName) {
      paths.push(path);
    }
  }

  return paths;
}
