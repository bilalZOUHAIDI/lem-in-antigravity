import type { AntFarm } from '../types/lemin';

/**
 * Iteratively prunes degree-1 non-start, non-end rooms to identify
 * both isolated leaves and dead-end branches.
 */
export function computeDeadEnds(farm: AntFarm): void {
  const remainingDegree = new Map<string, number>();
  const queue: string[] = [];

  for (const room of farm.roomList) {
    const deg = farm.adjacency.get(room.name)?.length ?? 0;
    remainingDegree.set(room.name, deg);
    if (!room.isStart && !room.isEnd && deg <= 1) {
      queue.push(room.name);
    }
  }

  const pruned = new Set<string>();
  let head = 0;
  while (head < queue.length) {
    const current = queue[head++];
    if (pruned.has(current)) continue;
    pruned.add(current);

    const neighbors = farm.adjacency.get(current) ?? [];
    for (const neighbor of neighbors) {
      if (pruned.has(neighbor)) continue;
      const room = farm.rooms.get(neighbor);
      if (!room || room.isStart || room.isEnd) continue;
      const nextDeg = (remainingDegree.get(neighbor) ?? 0) - 1;
      remainingDegree.set(neighbor, nextDeg);
      if (nextDeg <= 1) {
        queue.push(neighbor);
      }
    }
  }

  for (const room of farm.roomList) {
    room.isDeadEnd = pruned.has(room.name);
  }
}

/**
 * Computes initial 2D layout positions from input coordinates, preserving
 * relative geometry while scaling to a comfortable canvas coordinate space.
 * Falls back to a deterministic circular/grid layout if all coordinates are identical.
 */
export function computeInitialPositions(
  farm: AntFarm,
  targetSpan = 900,
): Map<string, { x: number; y: number }> {
  const positions = new Map<string, { x: number; y: number }>();
  const rooms = farm.roomList;
  if (rooms.length === 0) return positions;

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const r of rooms) {
    if (r.x < minX) minX = r.x;
    if (r.x > maxX) maxX = r.x;
    if (r.y < minY) minY = r.y;
    if (r.y > maxY) maxY = r.y;
  }

  const spanX = maxX - minX;
  const spanY = maxY - minY;
  const maxSpan = Math.max(spanX, spanY);

  if (maxSpan === 0) {
    // All rooms share the same coordinate; arrange in a deterministic circle
    const radius = Math.max(180, rooms.length * 16);
    rooms.forEach((r, idx) => {
      const angle = (2 * Math.PI * idx) / rooms.length;
      positions.set(r.name, {
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius,
      });
    });
    return positions;
  }

  // Scale proportionally so the graph is neither too cramped nor too spread out
  const desiredSpan = Math.min(2600, Math.max(targetSpan, Math.sqrt(rooms.length) * 140));
  const scale = desiredSpan / maxSpan;
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;

  for (const r of rooms) {
    positions.set(r.name, {
      x: (r.x - centerX) * scale,
      y: (r.y - centerY) * scale,
    });
  }

  return positions;
}

/**
 * Finds a shortest path between start and end via BFS (for reference when no movements exist).
 */
export function findShortestPath(farm: AntFarm): string[] | null {
  if (!farm.startRoom || !farm.endRoom) return null;
  if (farm.startRoom === farm.endRoom) return [farm.startRoom];

  const visited = new Set<string>([farm.startRoom]);
  const parent = new Map<string, string>();
  const queue: string[] = [farm.startRoom];
  let head = 0;

  while (head < queue.length) {
    const curr = queue[head++];
    if (curr === farm.endRoom) {
      const path: string[] = [];
      let node: string | undefined = curr;
      while (node !== undefined) {
        path.push(node);
        node = parent.get(node);
      }
      return path.reverse();
    }

    const neighbors = farm.adjacency.get(curr) ?? [];
    for (const next of neighbors) {
      if (!visited.has(next)) {
        visited.add(next);
        parent.set(next, curr);
        queue.push(next);
      }
    }
  }

  return null;
}
