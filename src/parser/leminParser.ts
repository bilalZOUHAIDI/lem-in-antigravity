import type {
  AntFarm,
  ParsedMovementToken,
  ParsedTurn,
  ParseResult,
  Room,
  Tunnel,
  ValidationIssue,
} from '../types/lemin';
import { computeDeadEnds } from '../graph/graphModel';

const MOVEMENT_LINE_HINT = /^L\d*-/;

export function makeEdgeKey(a: string, b: string): string {
  return a < b ? `${a}\0${b}` : `${b}\0${a}`;
}

export function parseLemInInput(rawText: string): ParseResult {
  const lines = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const parseIssues: ValidationIssue[] = [];

  let totalAnts = 0;
  let antCountParsed = false;

  const rooms = new Map<string, Room>();
  const roomList: Room[] = [];
  const tunnels: Tunnel[] = [];
  const adjacency = new Map<string, string[]>();
  const seenEdges = new Set<string>();

  let startRoom: string | null = null;
  let endRoom: string | null = null;
  let pendingDirective: 'start' | 'end' | null = null;
  let pendingDirectiveLine = 0;

  let inMovementSection = false;
  let seenTunnel = false;
  const turns: ParsedTurn[] = [];

  for (let i = 0; i < lines.length; i++) {
    const lineNumber = i + 1;
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (trimmed === '') {
      continue;
    }

    if (trimmed === '##start') {
      if (inMovementSection) {
        parseIssues.push({
          severity: 'error',
          code: 'DIRECTIVE_IN_MOVEMENTS',
          message: '##start directive found inside movement section.',
          line: lineNumber,
        });
        continue;
      }
      if (pendingDirective !== null) {
        parseIssues.push({
          severity: 'error',
          code: 'DANGLING_DIRECTIVE',
          message: `Directive ##${pendingDirective} on line ${pendingDirectiveLine} was not followed by a room.`,
          line: pendingDirectiveLine,
        });
      }
      if (startRoom !== null) {
        parseIssues.push({
          severity: 'error',
          code: 'DUPLICATE_START',
          message: 'Multiple ##start directives found.',
          line: lineNumber,
        });
      }
      pendingDirective = 'start';
      pendingDirectiveLine = lineNumber;
      continue;
    }

    if (trimmed === '##end') {
      if (inMovementSection) {
        parseIssues.push({
          severity: 'error',
          code: 'DIRECTIVE_IN_MOVEMENTS',
          message: '##end directive found inside movement section.',
          line: lineNumber,
        });
        continue;
      }
      if (pendingDirective !== null) {
        parseIssues.push({
          severity: 'error',
          code: 'DANGLING_DIRECTIVE',
          message: `Directive ##${pendingDirective} on line ${pendingDirectiveLine} was not followed by a room.`,
          line: pendingDirectiveLine,
        });
      }
      if (endRoom !== null) {
        parseIssues.push({
          severity: 'error',
          code: 'DUPLICATE_END',
          message: 'Multiple ##end directives found.',
          line: lineNumber,
        });
      }
      pendingDirective = 'end';
      pendingDirectiveLine = lineNumber;
      continue;
    }

    // Comments (including other ## commands)
    if (trimmed.startsWith('#')) {
      continue;
    }

    // Detect transition to movement section if a movement line appears directly
    if (!inMovementSection && antCountParsed && MOVEMENT_LINE_HINT.test(trimmed)) {
      inMovementSection = true;
    }

    if (inMovementSection) {
      const turnNumber = turns.length + 1;
      const parts = trimmed.split(/\s+/);
      const tokens: ParsedMovementToken[] = [];

      for (const token of parts) {
        const match = /^L(\d+)-(.+)$/.exec(token);
        if (!match) {
          parseIssues.push({
            severity: 'error',
            code: 'INVALID_MOVEMENT_SYNTAX',
            message: `Invalid movement syntax "${token}" on line ${lineNumber} (expected L<ant_id>-<room>).`,
            line: lineNumber,
            turn: turnNumber,
          });
          continue;
        }
        const antId = Number(match[1]);
        const to = match[2];
        if (!Number.isInteger(antId) || antId <= 0) {
          parseIssues.push({
            severity: 'error',
            code: 'INVALID_ANT_ID',
            message: `Invalid ant ID in movement "${token}" on line ${lineNumber}.`,
            line: lineNumber,
            turn: turnNumber,
          });
          continue;
        }
        tokens.push({ antId, to, raw: token, lineNumber });
      }

      turns.push({
        turnNumber,
        lineNumber,
        rawLine: trimmed,
        tokens,
      });
      continue;
    }

    // 1. Ant count
    if (!antCountParsed) {
      if (!/^\d+$/.test(trimmed)) {
        parseIssues.push({
          severity: 'error',
          code: 'INVALID_ANT_COUNT',
          message: `Invalid number of ants "${trimmed}" on line ${lineNumber}. Expected a positive integer.`,
          line: lineNumber,
        });
        antCountParsed = true;
        continue;
      }
      totalAnts = Number(trimmed);
      if (!Number.isSafeInteger(totalAnts) || totalAnts <= 0) {
        parseIssues.push({
          severity: 'error',
          code: 'INVALID_ANT_COUNT',
          message: `Number of ants must be a positive integer (got ${trimmed} on line ${lineNumber}).`,
          line: lineNumber,
        });
      }
      antCountParsed = true;
      continue;
    }

    // 2. Room definition: <name> <x> <y>
    const spaceParts = trimmed.split(/\s+/);
    if (spaceParts.length === 3 && !seenTunnel) {
      const [name, xStr, yStr] = spaceParts;

      if (name.startsWith('L') || name.startsWith('#') || name.includes('-')) {
        parseIssues.push({
          severity: 'error',
          code: 'INVALID_ROOM_NAME',
          message: `Invalid room name "${name}" on line ${lineNumber}. Room names cannot start with 'L' or '#' or contain '-'.`,
          line: lineNumber,
        });
      }

      if (!/^-?\d+$/.test(xStr) || !/^-?\d+$/.test(yStr)) {
        parseIssues.push({
          severity: 'error',
          code: 'INVALID_COORDINATES',
          message: `Invalid coordinates for room "${name}" on line ${lineNumber}: (${xStr}, ${yStr}). Expected integers.`,
          line: lineNumber,
        });
        pendingDirective = null;
        continue;
      }

      const x = Number(xStr);
      const y = Number(yStr);

      if (rooms.has(name)) {
        parseIssues.push({
          severity: 'error',
          code: 'DUPLICATE_ROOM',
          message: `Duplicate room name "${name}" on line ${lineNumber}.`,
          line: lineNumber,
        });
        pendingDirective = null;
        continue;
      }

      const isStart = pendingDirective === 'start';
      const isEnd = pendingDirective === 'end';
      pendingDirective = null;

      if (isStart) startRoom = name;
      if (isEnd) endRoom = name;

      const room: Room = {
        name,
        x,
        y,
        isStart,
        isEnd,
        isDeadEnd: false,
        degree: 0,
      };
      rooms.set(name, room);
      roomList.push(room);
      adjacency.set(name, []);
      continue;
    }

    // 3. Tunnel definition: <roomA>-<roomB>
    if (spaceParts.length === 1 && trimmed.includes('-')) {
      if (pendingDirective !== null) {
        parseIssues.push({
          severity: 'error',
          code: 'DANGLING_DIRECTIVE',
          message: `Directive ##${pendingDirective} on line ${pendingDirectiveLine} was not followed by a room definition.`,
          line: pendingDirectiveLine,
        });
        pendingDirective = null;
      }

      seenTunnel = true;
      const dashIdx = trimmed.indexOf('-');
      const source = trimmed.slice(0, dashIdx);
      const target = trimmed.slice(dashIdx + 1);

      if (!source || !target || target.includes('-')) {
        parseIssues.push({
          severity: 'error',
          code: 'INVALID_TUNNEL_SYNTAX',
          message: `Invalid tunnel definition "${trimmed}" on line ${lineNumber}.`,
          line: lineNumber,
        });
        continue;
      }

      if (!rooms.has(source)) {
        parseIssues.push({
          severity: 'error',
          code: 'UNKNOWN_TUNNEL_ROOM',
          message: `Tunnel "${trimmed}" on line ${lineNumber} references unknown room "${source}".`,
          line: lineNumber,
        });
        continue;
      }
      if (!rooms.has(target)) {
        parseIssues.push({
          severity: 'error',
          code: 'UNKNOWN_TUNNEL_ROOM',
          message: `Tunnel "${trimmed}" on line ${lineNumber} references unknown room "${target}".`,
          line: lineNumber,
        });
        continue;
      }

      if (source === target) {
        parseIssues.push({
          severity: 'error',
          code: 'SELF_LOOP_TUNNEL',
          message: `Self-loop tunnel "${trimmed}" on line ${lineNumber} is not allowed.`,
          line: lineNumber,
        });
        continue;
      }

      const edgeKey = makeEdgeKey(source, target);
      if (seenEdges.has(edgeKey)) {
        parseIssues.push({
          severity: 'error',
          code: 'DUPLICATE_TUNNEL',
          message: `Duplicate tunnel "${trimmed}" on line ${lineNumber}.`,
          line: lineNumber,
        });
        continue;
      }

      seenEdges.add(edgeKey);
      const tunnel: Tunnel = {
        id: `${source}--${target}`,
        source,
        target,
      };
      tunnels.push(tunnel);
      adjacency.get(source)!.push(target);
      adjacency.get(target)!.push(source);
      continue;
    }

    // Unrecognized line
    parseIssues.push({
      severity: 'error',
      code: 'UNRECOGNIZED_LINE',
      message: `Unrecognized line ${lineNumber}: "${trimmed}".`,
      line: lineNumber,
    });
  }

  if (pendingDirective !== null) {
    parseIssues.push({
      severity: 'error',
      code: 'DANGLING_DIRECTIVE',
      message: `Directive ##${pendingDirective} on line ${pendingDirectiveLine} reached end of file without a room.`,
      line: pendingDirectiveLine,
    });
  }

  // Update degrees and dead-end flags
  for (const room of roomList) {
    room.degree = adjacency.get(room.name)?.length ?? 0;
  }

  const farm: AntFarm = {
    totalAnts,
    rooms,
    roomList,
    tunnels,
    adjacency,
    startRoom,
    endRoom,
  };

  computeDeadEnds(farm);

  return {
    farm,
    turns,
    parseIssues,
    hasMovements: turns.length > 0,
  };
}
