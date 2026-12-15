export interface Room {
  name: string;
  x: number;
  y: number;
  isStart: boolean;
  isEnd: boolean;
  isDeadEnd: boolean;
  degree: number;
}

export interface Tunnel {
  id: string;
  source: string;
  target: string;
}

export interface Movement {
  antId: number;
  from: string;
  to: string;
  raw: string;
}

export interface ParsedMovementToken {
  antId: number;
  to: string;
  raw: string;
  lineNumber: number;
}

export interface ParsedTurn {
  turnNumber: number;
  lineNumber: number;
  rawLine: string;
  tokens: ParsedMovementToken[];
}

export interface AntFarm {
  totalAnts: number;
  rooms: Map<string, Room>;
  roomList: Room[];
  tunnels: Tunnel[];
  adjacency: Map<string, string[]>;
  startRoom: string | null;
  endRoom: string | null;
}

export interface ValidationIssue {
  severity: 'error' | 'warning';
  code: string;
  message: string;
  line?: number;
  turn?: number;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
}

export interface ParseResult {
  farm: AntFarm;
  turns: ParsedTurn[];
  parseIssues: ValidationIssue[];
  hasMovements: boolean;
}

export interface TurnSnapshot {
  turnNumber: number;
  movements: Movement[];
  /** Room name -> count of ants in that room at the end of this turn */
  roomOccupancy: Record<string, number>;
  /** Ant ID (1-based) -> room name at the end of this turn */
  antPositions: string[];
  deliveredCount: number;
  remainingCount: number;
}

export interface PathUsage {
  id: string;
  nodes: string[];
  length: number; // number of edges (hops)
  antCount: number;
  antIds: number[];
}

export interface DeliveryPoint {
  turn: number;
  deliveredThisTurn: number;
  cumulativeDelivered: number;
  movementsInTurn: number;
}

export interface SolutionAnalysis {
  pathsUsed: PathUsage[];
  totalTurns: number;
  totalMovements: number;
  averageMovementsPerTurn: number;
  allAntsDelivered: boolean;
  deliveredAnts: number;
  remainingAnts: number;
  bottleneckRooms: { room: string; visits: number }[];
}

export interface SimulationResult {
  snapshots: TurnSnapshot[];
  analysis: SolutionAnalysis;
  deliverySeries: DeliveryPoint[];
  usedEdges: Set<string>;
}
