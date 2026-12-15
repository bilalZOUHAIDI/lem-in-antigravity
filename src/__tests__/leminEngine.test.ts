import { describe, expect, it } from 'vitest';
import { parseLemInInput } from '../parser/leminParser';
import { validateLemIn } from '../validation/leminValidator';
import { simulateLemIn } from '../simulation/leminSimulator';
import { computeLiveStatistics } from '../statistics/leminStats';
import { solveAntFarm } from '../solver/leminSolver';
import { LEMIN_EXAMPLES } from '../data/examples';

describe('Lem-in Core Engine', () => {
  it('parses, validates, and simulates a standard multi-path solution', () => {
    const sample = LEMIN_EXAMPLES[0].content;
    const parsed = parseLemInInput(sample);
    expect(parsed.parseIssues).toHaveLength(0);
    expect(parsed.farm.totalAnts).toBe(8);
    expect(parsed.farm.startRoom).toBe('start');
    expect(parsed.farm.endRoom).toBe('end');
    expect(parsed.farm.rooms.get('dead_a')?.isDeadEnd).toBe(true);
    expect(parsed.farm.rooms.get('dead_b')?.isDeadEnd).toBe(true);
    expect(parsed.farm.rooms.get('u1')?.isDeadEnd).toBe(false);

    const validation = validateLemIn(parsed);
    expect(validation.valid).toBe(true);
    expect(validation.errors).toHaveLength(0);

    const sim = simulateLemIn(parsed.farm, parsed.turns);
    expect(sim.analysis.allAntsDelivered).toBe(true);
    expect(sim.analysis.totalTurns).toBe(7);
    expect(sim.analysis.pathsUsed.length).toBe(2);

    const statsFinal = computeLiveStatistics(parsed.farm, sim, 7);
    expect(statsFinal.antsDelivered).toBe(8);
    expect(statsFinal.antsRemaining).toBe(0);
    expect(statsFinal.deadEndCount).toBe(2);
  });

  it('validates all built-in examples cleanly including 500 ants', () => {
    for (const ex of LEMIN_EXAMPLES) {
      const parsed = parseLemInInput(ex.content);
      const validation = validateLemIn(parsed);
      expect(validation.errors).toEqual([]);
      expect(validation.valid).toBe(true);

      const sim = simulateLemIn(parsed.farm, parsed.turns);
      expect(sim.analysis.allAntsDelivered).toBe(true);
    }
  });

  it('detects invalid ant count, missing start/end, and duplicate tunnels', () => {
    const bad = `0
##start
a 0 0
b 1 1
a-b
b-a
`;
    const parsed = parseLemInInput(bad);
    const validation = validateLemIn(parsed);
    const codes = validation.errors.map((e) => e.code);
    expect(codes).toContain('INVALID_ANT_COUNT');
    expect(codes).toContain('DUPLICATE_TUNNEL');
    expect(codes).toContain('MISSING_END');
  });

  it('detects room collisions, occupied room entry, double moves, unknown ants, and invalid tunnels', () => {
    const badMoves = `3
##start
s 0 0
a 1 0
b 2 0
##end
e 3 0
s-a
a-b
b-e

L1-a L2-a
L1-b L1-e
L3-b
L99-a
`;
    const parsed = parseLemInInput(badMoves);
    const validation = validateLemIn(parsed);
    const codes = validation.errors.map((e) => e.code);

    expect(codes).toContain('ROOM_COLLISION');
    expect(codes).toContain('ANT_MOVED_TWICE');
    expect(codes).toContain('INVALID_TUNNEL_USAGE');
    expect(codes).toContain('UNKNOWN_ANT_ID');
  });

  it('detects entering an occupied intermediate room when occupant does not vacate', () => {
    const occupied = `2
##start
s 0 0
a 1 0
##end
e 2 0
s-a
a-e

L1-a
L2-a
`;
    const parsed = parseLemInInput(occupied);
    const validation = validateLemIn(parsed);
    expect(validation.valid).toBe(false);
    expect(validation.errors.some((e) => e.code === 'OCCUPIED_ROOM')).toBe(true);
  });

  it('handles blank lines between tunnel groups without prematurely entering movement mode', () => {
    const withBlankLines = `4
##start
s 0 0
a 1 0
b 1 1
##end
e 2 0

s-a
a-e

s-b
b-e

L1-a L2-b
L1-e L2-e L3-a L4-b
L3-e L4-e
`;
    const parsed = parseLemInInput(withBlankLines);
    const validation = validateLemIn(parsed);
    expect(validation.errors).toEqual([]);
    expect(validation.valid).toBe(true);

    const sim = simulateLemIn(parsed.farm, parsed.turns);
    expect(sim.analysis.allAntsDelivered).toBe(true);
    expect(sim.analysis.totalTurns).toBe(3);
  });

  it('solves a map-only farm client-side and passes all validation rules', () => {
    const mapOnly = `12
##start
0 0 0
1 2 0
2 4 0
3 2 2
4 4 2
5 6 1
##end
6 8 1
0-1
1-2
2-5
5-6
0-3
3-4
4-5
1-3
2-4
`;
    const parsedMap = parseLemInInput(mapOnly);
    expect(parsedMap.hasMovements).toBe(false);

    const moveLines = solveAntFarm(parsedMap.farm);
    expect(moveLines).not.toBeNull();
    expect(moveLines!.length).toBeGreaterThan(0);

    const fullParsed = parseLemInInput(`${mapOnly}\n${moveLines!.join('\n')}`);
    const validation = validateLemIn(fullParsed);
    expect(validation.errors).toEqual([]);
    expect(validation.valid).toBe(true);

    const sim = simulateLemIn(fullParsed.farm, fullParsed.turns);
    expect(sim.analysis.allAntsDelivered).toBe(true);
  });
});
