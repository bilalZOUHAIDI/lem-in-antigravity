import type { ParseResult, ValidationIssue, ValidationResult } from '../types/lemin';
import { makeEdgeKey } from '../parser/leminParser';

export function validateLemIn(parsed: ParseResult): ValidationResult {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  for (const issue of parsed.parseIssues) {
    if (issue.severity === 'error') {
      errors.push(issue);
    } else {
      warnings.push(issue);
    }
  }

  const { farm, turns } = parsed;

  if (farm.totalAnts <= 0 && !parsed.parseIssues.some((i) => i.code === 'INVALID_ANT_COUNT')) {
    errors.push({
      severity: 'error',
      code: 'MISSING_ANT_COUNT',
      message: 'Missing or invalid number of ants.',
    });
  }

  if (!farm.startRoom) {
    errors.push({
      severity: 'error',
      code: 'MISSING_START',
      message: 'Missing ##start room definition.',
    });
  }

  if (!farm.endRoom) {
    errors.push({
      severity: 'error',
      code: 'MISSING_END',
      message: 'Missing ##end room definition.',
    });
  }

  if (farm.startRoom && farm.endRoom && farm.startRoom === farm.endRoom) {
    errors.push({
      severity: 'error',
      code: 'SAME_START_END',
      message: `Start and end cannot be the same room ("${farm.startRoom}").`,
    });
  }

  // If the map itself is fundamentally broken (no start/end or invalid ant count), skip movement simulation validation
  if (!farm.startRoom || !farm.endRoom || farm.totalAnts <= 0) {
    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  // Build fast edge lookup
  const edgeSet = new Set<string>();
  for (const tunnel of farm.tunnels) {
    edgeSet.add(makeEdgeKey(tunnel.source, tunnel.target));
  }

  // Track each ant's current room (1-based indexing)
  const antLocation = new Array<string>(farm.totalAnts + 1).fill(farm.startRoom);

  // Track intermediate room occupancy: roomName -> antId
  const roomOccupant = new Map<string, number>();

  for (const turn of turns) {
    const movedAntsThisTurn = new Set<number>();
    const enteringIntermediate = new Map<string, number>();
    const usedTunnelsThisTurn = new Map<string, number>();
    const leavingRoomsThisTurn = new Set<string>();

    // First pass: check syntax/ant IDs/duplicate moves/destination existence/source tunnel
    for (const token of turn.tokens) {
      const { antId, to, lineNumber } = token;

      if (antId < 1 || antId > farm.totalAnts) {
        errors.push({
          severity: 'error',
          code: 'UNKNOWN_ANT_ID',
          message: `Turn ${turn.turnNumber}: Unknown ant ID L${antId} (valid range: L1–L${farm.totalAnts}).`,
          line: lineNumber,
          turn: turn.turnNumber,
        });
        continue;
      }

      if (movedAntsThisTurn.has(antId)) {
        errors.push({
          severity: 'error',
          code: 'ANT_MOVED_TWICE',
          message: `Turn ${turn.turnNumber}: Ant L${antId} moved more than once in the same turn.`,
          line: lineNumber,
          turn: turn.turnNumber,
        });
        continue;
      }
      movedAntsThisTurn.add(antId);

      if (!farm.rooms.has(to)) {
        errors.push({
          severity: 'error',
          code: 'UNKNOWN_DESTINATION_ROOM',
          message: `Turn ${turn.turnNumber}: Ant L${antId} moves to unknown room "${to}".`,
          line: lineNumber,
          turn: turn.turnNumber,
        });
        continue;
      }

      const currentRoom = antLocation[antId];
      if (currentRoom === farm.endRoom) {
        errors.push({
          severity: 'error',
          code: 'MOVED_AFTER_END',
          message: `Turn ${turn.turnNumber}: Ant L${antId} already reached ##end ("${farm.endRoom}") and cannot move to "${to}".`,
          line: lineNumber,
          turn: turn.turnNumber,
        });
        continue;
      }

      if (currentRoom === to) {
        errors.push({
          severity: 'error',
          code: 'NO_OP_MOVE',
          message: `Turn ${turn.turnNumber}: Ant L${antId} is already in room "${to}".`,
          line: lineNumber,
          turn: turn.turnNumber,
        });
        continue;
      }

      const edgeKey = makeEdgeKey(currentRoom, to);
      if (!edgeSet.has(edgeKey)) {
        errors.push({
          severity: 'error',
          code: 'INVALID_TUNNEL_USAGE',
          message: `Turn ${turn.turnNumber}: Ant L${antId} cannot move from "${currentRoom}" to "${to}" — no tunnel connects them (ant does not occupy a room adjacent to "${to}").`,
          line: lineNumber,
          turn: turn.turnNumber,
        });
        continue;
      }

      const prevTunnelAnt = usedTunnelsThisTurn.get(edgeKey);
      if (prevTunnelAnt !== undefined) {
        errors.push({
          severity: 'error',
          code: 'TUNNEL_CONFLICT',
          message: `Turn ${turn.turnNumber}: Tunnel "${currentRoom}-${to}" used by both L${prevTunnelAnt} and L${antId} in the same turn.`,
          line: lineNumber,
          turn: turn.turnNumber,
        });
      } else {
        usedTunnelsThisTurn.set(edgeKey, antId);
      }

      if (currentRoom !== farm.startRoom && currentRoom !== farm.endRoom) {
        leavingRoomsThisTurn.add(currentRoom);
      }

      if (to !== farm.startRoom && to !== farm.endRoom) {
        const existingEnter = enteringIntermediate.get(to);
        if (existingEnter !== undefined) {
          errors.push({
            severity: 'error',
            code: 'ROOM_COLLISION',
            message: `Turn ${turn.turnNumber}: Two ants (L${existingEnter} and L${antId}) enter intermediate room "${to}" in the same turn.`,
            line: lineNumber,
            turn: turn.turnNumber,
          });
        } else {
          enteringIntermediate.set(to, antId);
        }
      }
    }

    // Second pass: check entering an intermediate room that remains occupied
    for (const [roomName, enteringAntId] of enteringIntermediate.entries()) {
      const currentOccupant = roomOccupant.get(roomName);
      if (currentOccupant !== undefined && !leavingRoomsThisTurn.has(roomName)) {
        errors.push({
          severity: 'error',
          code: 'OCCUPIED_ROOM',
          message: `Turn ${turn.turnNumber}: Ant L${enteringAntId} enters intermediate room "${roomName}", which is still occupied by L${currentOccupant}.`,
          line: turn.lineNumber,
          turn: turn.turnNumber,
        });
      }
    }

    // Apply valid-enough state transitions so subsequent turns can still be validated accurately
    for (const token of turn.tokens) {
      const { antId, to } = token;
      if (antId < 1 || antId > farm.totalAnts || !farm.rooms.has(to)) continue;
      const from = antLocation[antId];
      if (from === farm.endRoom) continue;
      if (!edgeSet.has(makeEdgeKey(from, to))) continue;

      if (roomOccupant.get(from) === antId) {
        roomOccupant.delete(from);
      }
      antLocation[antId] = to;
      if (to !== farm.startRoom && to !== farm.endRoom) {
        roomOccupant.set(to, antId);
      }
    }
  }

  if (turns.length > 0) {
    let delivered = 0;
    for (let id = 1; id <= farm.totalAnts; id++) {
      if (antLocation[id] === farm.endRoom) delivered++;
    }
    if (delivered < farm.totalAnts) {
      warnings.push({
        severity: 'warning',
        code: 'INCOMPLETE_DELIVERY',
        message: `Only ${delivered} of ${farm.totalAnts} ants reached ##end ("${farm.endRoom}") after ${turns.length} turns.`,
      });
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}
