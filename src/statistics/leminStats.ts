import type { AntFarm, SimulationResult, TurnSnapshot } from '../types/lemin';

export interface LiveStatistics {
  totalAnts: number;
  totalRooms: number;
  totalTunnels: number;
  totalTurns: number;
  currentTurn: number;
  antsDelivered: number;
  antsRemaining: number;
  averageMovementsPerTurn: number;
  pathsUsedCount: number;
  movementsInCurrentTurn: number;
  deadEndCount: number;
}

export function computeLiveStatistics(
  farm: AntFarm,
  simulation: SimulationResult,
  currentTurn: number,
): LiveStatistics {
  const clampedTurn = Math.max(0, Math.min(currentTurn, simulation.snapshots.length - 1));
  const snapshot: TurnSnapshot | undefined = simulation.snapshots[clampedTurn];

  let deadEndCount = 0;
  for (const room of farm.roomList) {
    if (room.isDeadEnd) deadEndCount++;
  }

  return {
    totalAnts: farm.totalAnts,
    totalRooms: farm.roomList.length,
    totalTunnels: farm.tunnels.length,
    totalTurns: simulation.analysis.totalTurns,
    currentTurn: clampedTurn,
    antsDelivered: snapshot?.deliveredCount ?? 0,
    antsRemaining: snapshot?.remainingCount ?? farm.totalAnts,
    averageMovementsPerTurn: simulation.analysis.averageMovementsPerTurn,
    pathsUsedCount: simulation.analysis.pathsUsed.length,
    movementsInCurrentTurn: snapshot?.movements.length ?? 0,
    deadEndCount,
  };
}
