import type {
  AntFarm,
  DeliveryPoint,
  Movement,
  ParsedTurn,
  PathUsage,
  SimulationResult,
  TurnSnapshot,
} from '../types/lemin';
import { makeEdgeKey } from '../parser/leminParser';

export function simulateLemIn(farm: AntFarm, turns: ParsedTurn[]): SimulationResult {
  const startRoom = farm.startRoom ?? '';
  const endRoom = farm.endRoom ?? '';
  const totalAnts = Math.max(0, farm.totalAnts);

  const antPositions = new Array<string>(totalAnts + 1).fill(startRoom);
  const antTrails: string[][] = Array.from({ length: totalAnts + 1 }, () =>
    startRoom ? [startRoom] : [],
  );

  const usedEdges = new Set<string>();
  const roomVisits = new Map<string, number>();

  const initialOccupancy: Record<string, number> = {};
  if (startRoom && totalAnts > 0) {
    initialOccupancy[startRoom] = totalAnts;
  }

  const snapshots: TurnSnapshot[] = [
    {
      turnNumber: 0,
      movements: [],
      roomOccupancy: initialOccupancy,
      antPositions: antPositions.slice(),
      deliveredCount: 0,
      remainingCount: totalAnts,
    },
  ];

  const deliverySeries: DeliveryPoint[] = [
    {
      turn: 0,
      deliveredThisTurn: 0,
      cumulativeDelivered: 0,
      movementsInTurn: 0,
    },
  ];

  let cumulativeDelivered = 0;
  let totalMovements = 0;

  for (const turn of turns) {
    const movements: Movement[] = [];
    let deliveredThisTurn = 0;

    for (const token of turn.tokens) {
      const { antId, to, raw } = token;
      if (antId < 1 || antId > totalAnts || !farm.rooms.has(to)) {
        continue;
      }

      const from = antPositions[antId];
      movements.push({ antId, from, to, raw });
      totalMovements++;

      if (from && to) {
        usedEdges.add(makeEdgeKey(from, to));
      }

      if (to !== startRoom && to !== endRoom) {
        roomVisits.set(to, (roomVisits.get(to) ?? 0) + 1);
      }

      if (from !== endRoom && to === endRoom) {
        deliveredThisTurn++;
      }

      antPositions[antId] = to;
      antTrails[antId].push(to);
    }

    cumulativeDelivered += deliveredThisTurn;

    const roomOccupancy: Record<string, number> = {};
    for (let id = 1; id <= totalAnts; id++) {
      const r = antPositions[id];
      if (r) {
        roomOccupancy[r] = (roomOccupancy[r] ?? 0) + 1;
      }
    }

    snapshots.push({
      turnNumber: turn.turnNumber,
      movements,
      roomOccupancy,
      antPositions: antPositions.slice(),
      deliveredCount: cumulativeDelivered,
      remainingCount: totalAnts - cumulativeDelivered,
    });

    deliverySeries.push({
      turn: turn.turnNumber,
      deliveredThisTurn,
      cumulativeDelivered,
      movementsInTurn: movements.length,
    });
  }

  // Group ants by the exact path they took
  const pathGroups = new Map<string, { nodes: string[]; antIds: number[] }>();
  for (let id = 1; id <= totalAnts; id++) {
    const trail = antTrails[id];
    if (trail.length <= 1) continue;
    const key = trail.join('->');
    const existing = pathGroups.get(key);
    if (existing) {
      existing.antIds.push(id);
    } else {
      pathGroups.set(key, { nodes: trail, antIds: [id] });
    }
  }

  const pathsUsed: PathUsage[] = Array.from(pathGroups.entries())
    .map(([, group], idx) => ({
      id: `path-${idx + 1}`,
      nodes: group.nodes,
      length: Math.max(0, group.nodes.length - 1),
      antCount: group.antIds.length,
      antIds: group.antIds,
    }))
    .sort((a, b) => a.length - b.length || b.antCount - a.antCount);

  const bottleneckRooms = Array.from(roomVisits.entries())
    .map(([room, visits]) => ({ room, visits }))
    .sort((a, b) => b.visits - a.visits)
    .slice(0, 5);

  const totalTurns = turns.length;
  const averageMovementsPerTurn = totalTurns > 0 ? totalMovements / totalTurns : 0;

  return {
    snapshots,
    analysis: {
      pathsUsed,
      totalTurns,
      totalMovements,
      averageMovementsPerTurn,
      allAntsDelivered: totalAnts > 0 && cumulativeDelivered === totalAnts,
      deliveredAnts: cumulativeDelivered,
      remainingAnts: totalAnts - cumulativeDelivered,
      bottleneckRooms,
    },
    deliverySeries,
    usedEdges,
  };
}
