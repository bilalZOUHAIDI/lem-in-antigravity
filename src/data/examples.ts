export interface LemInExample {
  id: string;
  name: string;
  description: string;
  content: string;
}

function generateLargeAntFarmExample(): string {
  // 500 ants across 4 parallel disjoint paths of length 4..6 plus cross-links and dead ends
  const lines: string[] = ['500', '# Large 500-ant benchmark with 4 parallel corridors and dead-ends'];
  lines.push('##start', 'start 0 30');

  const paths: string[][] = [
    ['a1', 'a2', 'a3', 'a4'],
    ['b1', 'b2', 'b3', 'b4', 'b5'],
    ['c1', 'c2', 'c3', 'c4', 'c5'],
    ['d1', 'd2', 'd3', 'd4', 'd5', 'd6'],
  ];

  paths.forEach((p, rowIdx) => {
    const y = rowIdx * 20;
    p.forEach((name, colIdx) => {
      lines.push(`${name} ${(colIdx + 1) * 20} ${y}`);
    });
  });

  // Add some dead-end rooms and extra rooms
  lines.push('dead1 20 -20', 'dead2 40 -35', 'dead3 60 85');
  lines.push('##end', 'end 160 30');

  // Tunnels
  for (const p of paths) {
    lines.push(`start-${p[0]}`);
    for (let i = 0; i < p.length - 1; i++) {
      lines.push(`${p[i]}-${p[i + 1]}`);
    }
    lines.push(`${p[p.length - 1]}-end`);
  }

  // Cross-links & dead-ends
  lines.push('a1-dead1', 'dead1-dead2', 'd2-dead3', 'b2-c2');
  lines.push('');

  // Generate valid synchronized movements for 500 ants across the 4 disjoint paths
  const fullPaths = paths.map((p) => [...p, 'end']);
  // Distribute 500 ants proportionally: 140, 125, 125, 110
  const quotas = [140, 125, 125, 110];
  interface ActiveAnt {
    id: number;
    pathIdx: number;
    step: number;
  }

  const queues: number[][] = [[], [], [], []];
  let nextAnt = 1;
  for (let p = 0; p < 4; p++) {
    for (let k = 0; k < quotas[p]; k++) {
      queues[p].push(nextAnt++);
    }
  }

  const inFlight: ActiveAnt[] = [];
  while (inFlight.length > 0 || queues.some((q) => q.length > 0)) {
    const moves: string[] = [];
    // Advance existing ants
    for (let i = inFlight.length - 1; i >= 0; i--) {
      const ant = inFlight[i];
      ant.step++;
      const dest = fullPaths[ant.pathIdx][ant.step];
      moves.push(`L${ant.id}-${dest}`);
      if (dest === 'end') {
        inFlight.splice(i, 1);
      }
    }
    // Launch one ant per path if available
    for (let p = 0; p < 4; p++) {
      const id = queues[p].shift();
      if (id !== undefined) {
        const dest = fullPaths[p][0];
        moves.push(`L${id}-${dest}`);
        inFlight.push({ id, pathIdx: p, step: 0 });
      }
    }
    if (moves.length > 0) {
      lines.push(moves.join(' '));
    }
  }

  return lines.join('\n');
}

export const LEMIN_EXAMPLES: LemInExample[] = [
  {
    id: 'parallel-paths',
    name: 'Parallel Paths & Dead Ends (8 Ants)',
    description: 'Two disjoint paths of different lengths, a cycle, and a dead-end branch.',
    content: `# Standard Lem-in example with two paths, a cycle, and dead-ends
8
##start
start 0 50
# Upper short path
u1 40 10
u2 80 10
# Lower longer path
d1 35 90
d2 70 90
d3 105 90
# Dead-end branch
dead_a 40 140
dead_b 75 160
##end
end 140 50
start-u1
u1-u2
u2-end
start-d1
d1-d2
d2-d3
d3-end
# Cross link creating a cycle
u1-d1
# Dead-end branch
d1-dead_a
dead_a-dead_b

L1-u1 L2-d1
L1-u2 L3-u1 L2-d2 L4-d1
L1-end L3-u2 L5-u1 L2-d3 L4-d2 L6-d1
L3-end L5-u2 L7-u1 L2-end L4-d3 L6-d2
L5-end L7-u2 L8-u1 L4-end L6-d3
L7-end L8-u2 L6-end
L8-end`,
  },
  {
    id: 'diamond-bottleneck',
    name: 'Diamond Bottleneck (6 Ants)',
    description: 'Illustrates how room capacity forces ants to queue or split around a shared hub.',
    content: `6
##start
hub_start 0 50
alpha 40 20
beta 40 80
junction 80 50
gamma 120 25
delta 120 75
##end
hub_end 160 50
hub_start-alpha
hub_start-beta
alpha-junction
beta-junction
junction-gamma
junction-delta
gamma-hub_end
delta-hub_end

L1-alpha
L1-junction L2-alpha
L1-gamma L2-junction L3-alpha
L1-hub_end L2-delta L3-junction L4-alpha
L2-hub_end L3-gamma L4-junction L5-alpha
L3-hub_end L4-delta L5-junction L6-alpha
L4-hub_end L5-gamma L6-junction
L5-hub_end L6-delta
L6-hub_end`,
  },
  {
    id: 'large-500',
    name: '500 Ants Stress Test',
    description: 'Large 500-ant simulation across 4 parallel corridors to test performance.',
    content: generateLargeAntFarmExample(),
  },
];
