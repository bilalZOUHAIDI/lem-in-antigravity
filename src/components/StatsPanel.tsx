import React from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DeliveryPoint } from '../types/lemin';
import type { LiveStatistics } from '../statistics/leminStats';

interface StatsPanelProps {
  stats: LiveStatistics;
  deliverySeries: DeliveryPoint[];
}

export const StatsPanel: React.FC<StatsPanelProps> = ({ stats, deliverySeries }) => {
  const cards = [
    { label: 'Total Ants', value: stats.totalAnts, color: 'text-white' },
    { label: 'Delivered', value: stats.antsDelivered, color: 'text-emerald-400' },
    { label: 'Remaining', value: stats.antsRemaining, color: 'text-amber-400' },
    { label: 'Current Turn', value: `${stats.currentTurn}/${stats.totalTurns}`, color: 'text-sky-400' },
    { label: 'Rooms', value: stats.totalRooms, color: 'text-slate-200' },
    { label: 'Tunnels', value: stats.totalTunnels, color: 'text-slate-200' },
    {
      label: 'Avg Moves/Turn',
      value: stats.averageMovementsPerTurn.toFixed(2),
      color: 'text-slate-200',
    },
    { label: 'Paths Used', value: stats.pathsUsedCount, color: 'text-purple-400' },
  ];

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
        Live Statistics
      </h2>

      <div className="mt-3 grid grid-cols-2 gap-2">
        {cards.map((c) => (
          <div
            key={c.label}
            className="rounded-lg border border-slate-800/80 bg-slate-950/60 px-2.5 py-2"
          >
            <div className="text-[11px] text-slate-400">{c.label}</div>
            <div className={`mt-0.5 font-mono text-sm font-bold ${c.color}`}>
              {c.value}
            </div>
          </div>
        ))}
      </div>

      {/* Delivery Over Time Chart */}
      <div className="mt-4">
        <div className="mb-2 flex items-center justify-between text-[11px] text-slate-400">
          <span>Ants Delivered Over Time</span>
          <span className="font-mono text-emerald-400">
            {stats.totalAnts > 0
              ? `${Math.round((stats.antsDelivered / stats.totalAnts) * 100)}%`
              : '0%'}
          </span>
        </div>

        <div className="h-36 w-full rounded-lg border border-slate-800/80 bg-slate-950/60 p-2">
          {deliverySeries.length > 1 ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={deliverySeries}
                margin={{ top: 4, right: 6, left: -24, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="deliveryGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="turn"
                  tick={{ fill: '#64748b', fontSize: 10 }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  tick={{ fill: '#64748b', fontSize: 10 }}
                  tickLine={false}
                  axisLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '11px',
                    color: '#f1f5f9',
                  }}
                  formatter={(value) => [`${value} ants`, 'Delivered']}
                  labelFormatter={(label) => `Turn ${label}`}
                />
                <ReferenceLine
                  x={stats.currentTurn}
                  stroke="#38bdf8"
                  strokeDasharray="3 3"
                />
                <Area
                  type="monotone"
                  dataKey="cumulativeDelivered"
                  stroke="#10b981"
                  strokeWidth={2}
                  fill="url(#deliveryGrad)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-slate-500">
              Load a solution with turns to view delivery chart
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
