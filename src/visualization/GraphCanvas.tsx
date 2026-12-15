import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import cytoscape, { type Core, type ElementDefinition } from 'cytoscape';
import {
  Crosshair,
  Maximize2,
  RotateCcw,
  Route,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { AntFarm, SimulationResult, TurnSnapshot } from '../types/lemin';
import { computeInitialPositions, findShortestPath } from '../graph/graphModel';
import { makeEdgeKey } from '../parser/leminParser';
import type { AnimationFrameState } from '../playback/usePlayback';

interface GraphCanvasProps {
  farm: AntFarm;
  simulation: SimulationResult;
  currentTurn: number;
  isPlaying: boolean;
  animRef: React.MutableRefObject<AnimationFrameState>;
  highlightedPathId: string | null;
}

interface HoverTooltip {
  name: string;
  x: number;
  y: number;
  screenX: number;
  screenY: number;
  role: 'Start' | 'End' | 'Dead-End' | 'Intermediate';
  degree: number;
  antCount: number;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export const GraphCanvas: React.FC<GraphCanvasProps> = ({
  farm,
  simulation,
  currentTurn,
  isPlaying,
  animRef,
  highlightedPathId,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cyRef = useRef<Core | null>(null);

  const [showPaths, setShowPaths] = useState(true);
  const [selectedRoom, setSelectedRoom] = useState<string | null>(null);
  const [hoverInfo, setHoverInfo] = useState<HoverTooltip | null>(null);

  const initialPositions = useMemo(() => computeInitialPositions(farm), [farm]);
  const shortestPath = useMemo(() => findShortestPath(farm), [farm]);

  const currentSnapshot: TurnSnapshot | undefined = simulation.snapshots[currentTurn];
  const currentSnapshotRef = useRef(currentSnapshot);
  currentSnapshotRef.current = currentSnapshot;

  const simulationRef = useRef(simulation);
  simulationRef.current = simulation;

  const farmRef = useRef(farm);
  farmRef.current = farm;

  // Compute edges in the selected path (from Solution Analysis) or shortest path
  const activePathEdgeSet = useMemo(() => {
    const set = new Set<string>();
    if (highlightedPathId) {
      const found = simulation.analysis.pathsUsed.find((p) => p.id === highlightedPathId);
      if (found) {
        for (let i = 0; i < found.nodes.length - 1; i++) {
          set.add(makeEdgeKey(found.nodes[i], found.nodes[i + 1]));
        }
        return set;
      }
    }
    if (simulation.usedEdges.size > 0) {
      return simulation.usedEdges;
    }
    if (shortestPath && shortestPath.length > 1) {
      for (let i = 0; i < shortestPath.length - 1; i++) {
        set.add(makeEdgeKey(shortestPath[i], shortestPath[i + 1]));
      }
    }
    return set;
  }, [highlightedPathId, simulation, shortestPath]);

  // Initialize / rebuild Cytoscape instance when farm changes
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const elements: ElementDefinition[] = [];

    for (const room of farm.roomList) {
      const pos = initialPositions.get(room.name) ?? { x: 0, y: 0 };
      const roleClass = room.isStart
        ? 'room-start'
        : room.isEnd
          ? 'room-end'
          : room.isDeadEnd
            ? 'room-deadend'
            : 'room-normal';

      elements.push({
        group: 'nodes',
        data: {
          id: room.name,
          label: room.name,
          antCount: 0,
        },
        position: pos,
        classes: roleClass,
      });
    }

    for (const tunnel of farm.tunnels) {
      const key = makeEdgeKey(tunnel.source, tunnel.target);
      const isUsed = activePathEdgeSet.has(key);
      elements.push({
        group: 'edges',
        data: {
          id: tunnel.id,
          source: tunnel.source,
          target: tunnel.target,
          edgeKey: key,
        },
        classes: isUsed ? 'edge-used' : 'edge-normal',
      });
    }

    const isLargeGraph = farm.roomList.length > 120;

    const cy = cytoscape({
      container,
      elements,
      layout: { name: 'preset' },
      minZoom: 0.08,
      maxZoom: 4.5,
      wheelSensitivity: 0.25,
      style: [
        {
          selector: 'node',
          style: {
            'background-color': '#1e3a8a',
            'border-color': '#3b82f6',
            'border-width': 2,
            width: isLargeGraph ? 22 : 34,
            height: isLargeGraph ? 22 : 34,
            label: 'data(displayLabel)',
            color: '#e2e8f0',
            'font-family': 'JetBrains Mono, monospace',
            'font-size': isLargeGraph ? 9 : 11,
            'font-weight': 600,
            'text-valign': 'bottom',
            'text-margin-y': 5,
            'text-background-color': '#020617',
            'text-background-opacity': 0.78,
            'text-background-padding': '2px',
            'text-background-shape': 'roundrectangle',
            'transition-property': 'background-color, border-color, opacity',
            'transition-duration': 150,
          },
        },
        {
          selector: 'node.room-start',
          style: {
            'background-color': '#065f46',
            'border-color': '#10b981',
            'border-width': 3,
            width: isLargeGraph ? 28 : 42,
            height: isLargeGraph ? 28 : 42,
          },
        },
        {
          selector: 'node.room-end',
          style: {
            'background-color': '#7f1d1d',
            'border-color': '#ef4444',
            'border-width': 3,
            width: isLargeGraph ? 28 : 42,
            height: isLargeGraph ? 28 : 42,
          },
        },
        {
          selector: 'node.room-deadend',
          style: {
            'background-color': '#1e293b',
            'border-color': '#f59e0b',
            'border-style': 'dashed',
            'border-width': 1.5,
            width: isLargeGraph ? 18 : 26,
            height: isLargeGraph ? 18 : 26,
            opacity: 0.8,
          },
        },
        {
          selector: 'node.has-ants',
          style: {
            'border-width': 3,
            'border-color': '#38bdf8',
          },
        },
        {
          selector: 'node.room-start.has-ants',
          style: {
            'border-color': '#34d399',
          },
        },
        {
          selector: 'node.room-end.has-ants',
          style: {
            'border-color': '#f87171',
          },
        },
        {
          selector: 'edge',
          style: {
            width: isLargeGraph ? 1.5 : 2.2,
            'line-color': '#334155',
            'curve-style': 'straight',
            opacity: 0.65,
          },
        },
        {
          selector: 'edge.edge-used',
          style: {
            width: isLargeGraph ? 2.4 : 3.4,
            'line-color': '#0ea5e9',
            opacity: 0.9,
          },
        },
        {
          selector: 'node.highlighted, edge.highlighted',
          style: {
            'border-color': '#facc15',
            'line-color': '#facc15',
            opacity: 1,
            'z-index': 999,
          },
        },
        {
          selector: '.dimmed',
          style: {
            opacity: 0.18,
          },
        },
      ],
    });

    cyRef.current = cy;
    setSelectedRoom(null);

    if (farm.roomList.length > 0) {
      cy.fit(undefined, 48);
    }

    // Hover & click interactions
    cy.on('mouseover', 'node', (evt) => {
      const node = evt.target;
      const roomName = node.id();
      const room = farmRef.current.rooms.get(roomName);
      if (!room) return;

      const rendered = node.renderedPosition();
      const snap = currentSnapshotRef.current;
      const antCount = snap?.roomOccupancy[roomName] ?? 0;

      setHoverInfo({
        name: room.name,
        x: room.x,
        y: room.y,
        screenX: rendered.x,
        screenY: rendered.y,
        role: room.isStart
          ? 'Start'
          : room.isEnd
            ? 'End'
            : room.isDeadEnd
              ? 'Dead-End'
              : 'Intermediate',
        degree: room.degree,
        antCount,
      });
    });

    cy.on('mouseout', 'node', () => {
      setHoverInfo(null);
    });

    cy.on('tap', 'node', (evt) => {
      const roomId = evt.target.id();
      setSelectedRoom((prev) => (prev === roomId ? null : roomId));
    });

    cy.on('tap', (evt) => {
      if (evt.target === cy) {
        setSelectedRoom(null);
      }
    });

    return () => {
      cy.destroy();
      cyRef.current = null;
    };
  }, [farm, initialPositions]);

  // Update edge path highlighting when showPaths or highlightedPathId changes
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;

    cy.batch(() => {
      cy.edges().forEach((edge) => {
        const key = edge.data('edgeKey') as string;
        if (showPaths && activePathEdgeSet.has(key)) {
          edge.addClass('edge-used').removeClass('edge-normal');
        } else {
          edge.removeClass('edge-used').addClass('edge-normal');
        }
      });
    });
  }, [showPaths, activePathEdgeSet]);

  // Update room neighborhood highlighting when selectedRoom changes
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;

    cy.batch(() => {
      cy.elements().removeClass('highlighted dimmed');
      if (selectedRoom) {
        const node = cy.getElementById(selectedRoom);
        if (node.nonempty()) {
          cy.elements().addClass('dimmed');
          node.closedNeighborhood().removeClass('dimmed').addClass('highlighted');
        }
      }
    });
  }, [selectedRoom]);

  // Update room occupancy labels on turn change
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;

    const occupancy = currentSnapshot?.roomOccupancy ?? {};
    cy.batch(() => {
      cy.nodes().forEach((node) => {
        const name = node.id();
        const count = occupancy[name] ?? 0;
        node.data('antCount', count);
        node.data('displayLabel', count > 0 ? `${name} [${count}]` : name);
        if (count > 0) {
          node.addClass('has-ants');
        } else {
          node.removeClass('has-ants');
        }
      });
    });
  }, [currentSnapshot, farm]);

  // Draw animated ants on synchronized overlay canvas
  const drawOverlay = useCallback(() => {
    const canvas = overlayCanvasRef.current;
    const cy = cyRef.current;
    if (!canvas || !cy) return;

    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const targetW = Math.floor(rect.width * dpr);
    const targetH = Math.floor(rect.height * dpr);

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);

    const frame = animRef.current;
    const sim = simulationRef.current;
    const zoom = cy.zoom();
    const pan = cy.pan();

    // Helper to convert model coords to screen coords
    const toScreen = (mx: number, my: number) => ({
      x: mx * zoom + pan.x,
      y: my * zoom + pan.y,
    });

    if (frame.isAnimating && frame.toTurn < sim.snapshots.length) {
      const nextSnap = sim.snapshots[frame.toTurn];
      if (!nextSnap) return;

      const t = easeInOutCubic(Math.max(0, Math.min(1, frame.progress)));
      const showAntLabels = farmRef.current.totalAnts <= 35 && zoom >= 0.65;
      const radius = Math.max(4, Math.min(8, 5.5 * Math.sqrt(zoom)));

      for (const move of nextSnap.movements) {
        const fromNode = cy.getElementById(move.from);
        const toNode = cy.getElementById(move.to);
        if (fromNode.empty() || toNode.empty()) continue;

        const p1 = fromNode.position();
        const p2 = toNode.position();
        const s1 = toScreen(p1.x, p1.y);
        const s2 = toScreen(p2.x, p2.y);

        // Subtle glowing tunnel highlight for active movement
        ctx.beginPath();
        ctx.moveTo(s1.x, s1.y);
        ctx.lineTo(s2.x, s2.y);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
        ctx.lineWidth = Math.max(2, 3 * zoom);
        ctx.stroke();

        // Ant position
        const ax = s1.x + (s2.x - s1.x) * t;
        const ay = s1.y + (s2.y - s1.y) * t;

        // Outer glow
        ctx.beginPath();
        ctx.arc(ax, ay, radius + 3, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
        ctx.fill();

        // Ant body
        ctx.beginPath();
        ctx.arc(ax, ay, radius, 0, Math.PI * 2);
        ctx.fillStyle = '#facc15';
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = '#0f172a';
        ctx.stroke();

        if (showAntLabels) {
          ctx.font = '600 10px "JetBrains Mono", monospace';
          ctx.fillStyle = '#fef08a';
          ctx.textAlign = 'center';
          ctx.fillText(`L${move.antId}`, ax, ay - radius - 4);
        }
      }
    } else {
      // When paused at a turn > 0, draw static ant dots inside occupied intermediate rooms
      const snap = currentSnapshotRef.current;
      if (snap && snap.turnNumber > 0) {
        const radius = Math.max(3.5, Math.min(6.5, 4.5 * Math.sqrt(zoom)));
        for (const [roomName, count] of Object.entries(snap.roomOccupancy)) {
          if (count <= 0) continue;
          const room = farmRef.current.rooms.get(roomName);
          if (!room || room.isStart || room.isEnd) continue;
          const node = cy.getElementById(roomName);
          if (node.empty()) continue;
          const pos = node.position();
          const s = toScreen(pos.x, pos.y);

          ctx.beginPath();
          ctx.arc(s.x, s.y, radius, 0, Math.PI * 2);
          ctx.fillStyle = '#facc15';
          ctx.fill();
          ctx.lineWidth = 1.2;
          ctx.strokeStyle = '#0f172a';
          ctx.stroke();
        }
      }
    }
  }, [animRef]);

  // Animation loop + Cytoscape viewport sync
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;

    const handleRender = () => drawOverlay();
    cy.on('pan zoom position resize', handleRender);

    let rafId = 0;
    const loop = () => {
      drawOverlay();
      if (isPlaying) {
        rafId = requestAnimationFrame(loop);
      }
    };

    if (isPlaying) {
      rafId = requestAnimationFrame(loop);
    } else {
      drawOverlay();
    }

    return () => {
      cy.off('pan zoom position resize', handleRender);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isPlaying, currentTurn, drawOverlay]);

  const handleZoomIn = () => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.zoom({
      level: cy.zoom() * 1.25,
      renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 },
    });
  };

  const handleZoomOut = () => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.zoom({
      level: cy.zoom() * 0.8,
      renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 },
    });
  };

  const handleFit = () => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.fit(undefined, 48);
  };

  const handleResetLayout = () => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.batch(() => {
      cy.nodes().forEach((node) => {
        const pos = initialPositions.get(node.id());
        if (pos) node.position(pos);
      });
    });
    cy.fit(undefined, 48);
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-slate-950">
      {/* Subtle technical grid background */}
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, #334155 1px, transparent 0)',
          backgroundSize: '24px 24px',
        }}
      />

      {/* Cytoscape container */}
      <div ref={containerRef} className="h-full w-full" />

      {/* Synchronized 60fps Ant Animation Canvas */}
      <canvas
        ref={overlayCanvasRef}
        className="pointer-events-none absolute inset-0 h-full w-full"
      />

      {/* Legend */}
      <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-3 rounded-lg border border-slate-800/80 bg-slate-900/85 px-3 py-1.5 text-xs text-slate-300 backdrop-blur">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full border border-emerald-400 bg-emerald-800" />
          Start
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full border border-red-400 bg-red-900" />
          End
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full border border-blue-400 bg-blue-900" />
          Room
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full border border-dashed border-amber-400 bg-slate-800" />
          Dead-End
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-yellow-400" />
          Ant
        </span>
      </div>

      {/* Graph Controls Toolbar */}
      <div className="absolute top-3 right-3 flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/90 p-1 backdrop-blur">
        <button
          type="button"
          onClick={() => setShowPaths((v) => !v)}
          title="Toggle path highlighting"
          className={`flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium transition ${
            showPaths
              ? 'bg-sky-500/20 text-sky-300'
              : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
          }`}
        >
          <Route className="h-3.5 w-3.5" />
          Paths
        </button>
        <div className="h-4 w-px bg-slate-800" />
        <button
          type="button"
          onClick={handleZoomIn}
          title="Zoom in"
          className="rounded p-1.5 text-slate-300 transition hover:bg-slate-800 hover:text-white"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={handleZoomOut}
          title="Zoom out"
          className="rounded p-1.5 text-slate-300 transition hover:bg-slate-800 hover:text-white"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={handleFit}
          title="Fit graph to view"
          className="rounded p-1.5 text-slate-300 transition hover:bg-slate-800 hover:text-white"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={handleResetLayout}
          title="Reset room positions"
          className="rounded p-1.5 text-slate-300 transition hover:bg-slate-800 hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Selected Room Indicator */}
      {selectedRoom && (
        <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-lg border border-amber-500/40 bg-slate-900/90 px-3 py-1.5 text-xs text-amber-200 backdrop-blur">
          <Crosshair className="h-3.5 w-3.5 text-amber-400" />
          <span>
            Focused: <strong className="font-mono">{selectedRoom}</strong> (click background to clear)
          </span>
        </div>
      )}

      {/* Hover Tooltip */}
      {hoverInfo && (
        <div
          className="pointer-events-none absolute z-30 rounded-lg border border-slate-700 bg-slate-900/95 px-3 py-2 text-xs shadow-xl backdrop-blur"
          style={{
            left: Math.min(hoverInfo.screenX + 14, (containerRef.current?.clientWidth ?? 600) - 180),
            top: Math.max(8, hoverInfo.screenY - 12),
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono font-semibold text-white">{hoverInfo.name}</span>
            <span
              className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                hoverInfo.role === 'Start'
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : hoverInfo.role === 'End'
                    ? 'bg-red-500/20 text-red-300'
                    : hoverInfo.role === 'Dead-End'
                      ? 'bg-amber-500/20 text-amber-300'
                      : 'bg-blue-500/20 text-blue-300'
              }`}
            >
              {hoverInfo.role}
            </span>
          </div>
          <div className="mt-1 space-y-0.5 text-slate-400 font-mono">
            <div>
              Coords: ({hoverInfo.x}, {hoverInfo.y})
            </div>
            <div>Tunnels: {hoverInfo.degree}</div>
            <div>
              Ants inside:{' '}
              <span className="text-yellow-300 font-semibold">{hoverInfo.antCount}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
