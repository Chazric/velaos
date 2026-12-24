"use client";

import React, { useMemo, useState } from "react";
import { geoNaturalEarth1, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import worldAtlas from "world-atlas/countries-110m.json";
import { Globe, ArrowUpRight, Activity } from "lucide-react";

interface HubNode {
  id: string;
  city: string;
  region: string;
  coords: [number, number]; // [lon, lat]
  revenueK: number;
  efficiency: number;
  processedTx: number;
}

const GLOBAL_HUBS: HubNode[] = [
  { id: "ny", city: "New York", region: "North America", coords: [-74.0, 40.7], revenueK: 482, efficiency: 94, processedTx: 148 },
  { id: "mx", city: "Monterrey", region: "Latin America", coords: [-100.3, 25.6], revenueK: 196, efficiency: 88, processedTx: 64 },
  { id: "de", city: "Frankfurt", region: "Europe", coords: [8.68, 50.1], revenueK: 412, efficiency: 91, processedTx: 132 },
  { id: "fr", city: "Lyon", region: "Europe", coords: [4.83, 45.76], revenueK: 245, efficiency: 86, processedTx: 89 },
  { id: "ae", city: "Dubai", region: "Middle East", coords: [55.27, 25.2], revenueK: 368, efficiency: 83, processedTx: 94 },
  { id: "sg", city: "Singapore", region: "Asia-Pacific", coords: [103.8, 1.35], revenueK: 329, efficiency: 89, processedTx: 118 },
];

const TRADE_ROUTES: { from: string; to: string; label: string; volume: string }[] = [
  { from: "ny", to: "de", label: "NA ↔ EU Trade Route", volume: "$184K Processed" },
  { from: "de", to: "ae", label: "EU ↔ MEA Corridor", volume: "$126K Processed" },
  { from: "ae", to: "sg", label: "MEA ↔ APAC Settlement", volume: "$148K Processed" },
  { from: "ny", to: "mx", label: "NA ↔ LATAM Fleet Ops", volume: "$92K Processed" },
  { from: "fr", to: "ny", label: "SEPA ↔ USD Connect", volume: "$74K Processed" },
];

export default function WorldPerformanceMap({ compact = false }: { compact?: boolean }) {
  const [metric, setMetric] = useState<"revenue" | "efficiency">("revenue");
  const [regionFilter, setRegionFilter] = useState<string>("ALL");
  const [activeHub, setActiveHub] = useState<HubNode | null>(GLOBAL_HUBS[0]);

  const width = 960;
  const height = compact ? 340 : 410;

  const { countries, projection } = useMemo(() => {
    const proj = geoNaturalEarth1()
      .scale(compact ? 168 : 186)
      .translate([width / 2, height / 2 + 18]);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const topo = worldAtlas as any;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const geo = feature(topo, topo.objects.countries) as any;
    const pathGen = geoPath().projection(proj);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const paths = (geo.features || []).map((f: any, idx: number) => ({
      id: f.id || idx,
      d: pathGen(f) || "",
    }));
    return { countries: paths, projection: proj };
  }, [compact, height]);

  const filteredHubs = useMemo(
    () =>
      regionFilter === "ALL"
        ? GLOBAL_HUBS
        : GLOBAL_HUBS.filter((h) => h.region === regionFilter),
    [regionFilter]
  );

  const hubMap = useMemo(() => {
    const m = new Map<string, { hub: HubNode; xy: [number, number] }>();
    for (const h of GLOBAL_HUBS) {
      const xy = projection(h.coords);
      if (xy) m.set(h.id, { hub: h, xy });
    }
    return m;
  }, [projection]);

  const regionalSummary = useMemo(() => {
    const base = filteredHubs.reduce((s, h) => s + h.revenueK, 0);
    const avgEff = Math.round(
      filteredHubs.reduce((s, h) => s + h.efficiency, 0) / Math.max(1, filteredHubs.length)
    );
    return {
      q1: Math.round(base * 0.72),
      q2: Math.round(base * 0.86),
      q3: base,
      avgEff,
    };
  }, [filteredHubs]);

  return (
    <div className="velaos-card rounded-xl p-5 relative overflow-hidden">
      {/* Header + Interactive Filter Dropdowns */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3 relative z-10">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center text-[#00E5FF]">
            <Globe className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white">Regional Performance World Map</h2>
            <p className="text-[11px] text-slate-400">
              Live cross-border Trade Routes, Stripe Connect settlements &amp; regional operations
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={metric}
            onChange={(e) => setMetric(e.target.value as "revenue" | "efficiency")}
            aria-label="Metric Filter"
            className="px-3 py-1.5 rounded-lg bg-[#2E254B] border border-cyan-500/25 text-xs text-slate-200 focus:outline-none focus:border-[#00E5FF]"
          >
            <option value="revenue">Metric: Revenue Volume</option>
            <option value="efficiency">Metric: Operational Efficiency</option>
          </select>

          <select
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            aria-label="Region Filter"
            className="px-3 py-1.5 rounded-lg bg-[#2E254B] border border-cyan-500/25 text-xs text-slate-200 focus:outline-none focus:border-[#00E5FF]"
          >
            <option value="ALL">All Global Regions</option>
            <option value="North America">North America</option>
            <option value="Europe">Europe</option>
            <option value="Middle East">Middle East</option>
            <option value="Asia-Pacific">Asia-Pacific</option>
            <option value="Latin America">Latin America</option>
          </select>
        </div>
      </div>

      {/* Interactive Stylized World Map SVG */}
      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto select-none"
          role="img"
          aria-label="Global Regional Performance World Map"
        >
          <defs>
            <radialGradient id="mapGlow" cx="50%" cy="45%" r="65%">
              <stop offset="0%" stopColor="#7C8ED4" stopOpacity="0.88" />
              <stop offset="65%" stopColor="#6573BA" stopOpacity="0.86" />
              <stop offset="100%" stopColor="#5460A3" stopOpacity="0.92" />
            </radialGradient>
            <linearGradient id="arcGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#00E5FF" />
              <stop offset="50%" stopColor="#3B82F6" />
              <stop offset="100%" stopColor="#A855F7" />
            </linearGradient>
            <filter id="neonGlow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <rect width={width} height={height} fill="url(#mapGlow)" rx="12" />

          {/* World Landmasses */}
          <g>
            {countries.map((c: { id: string | number; d: string }) => (
              <path
                key={c.id}
                d={c.d}
                fill="#433572"
                stroke="#8D9BE0"
                strokeWidth={0.7}
                className="transition-colors hover:fill-[#514087]"
              />
            ))}
          </g>

          {/* Curved Animated Cross-Border Trade Route Arcs */}
          <g filter="url(#neonGlow)">
            {TRADE_ROUTES.map((route) => {
              const a = hubMap.get(route.from);
              const b = hubMap.get(route.to);
              if (!a || !b) return null;
              const [x1, y1] = a.xy;
              const [x2, y2] = b.xy;
              const mx = (x1 + x2) / 2;
              const my = Math.min(y1, y2) - Math.max(36, Math.hypot(x2 - x1, y2 - y1) * 0.18);
              const d = `M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`;
              return (
                <g key={`${route.from}-${route.to}`}>
                  <path d={d} fill="none" stroke="url(#arcGrad)" strokeOpacity={0.22} strokeWidth={2} />
                  <path
                    d={d}
                    fill="none"
                    stroke="url(#arcGrad)"
                    strokeWidth={1.8}
                    className="animated-arc"
                  />
                </g>
              );
            })}
          </g>

          {/* Glowing Hub Node Clusters */}
          <g>
            {filteredHubs.map((hub) => {
              const entry = hubMap.get(hub.id);
              if (!entry) return null;
              const [cx, cy] = entry.xy;
              const isSelected = activeHub?.id === hub.id;
              const color = metric === "revenue" ? "#00E5FF" : "#A855F7";
              return (
                <g
                  key={hub.id}
                  onClick={() => setActiveHub(hub)}
                  className="cursor-pointer"
                >
                  <circle cx={cx} cy={cy} r={8} fill={color} fillOpacity={0.22} className="node-pulse" />
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isSelected ? 6.5 : 5}
                    fill={color}
                    stroke="#0B101B"
                    strokeWidth={1.5}
                    filter="url(#neonGlow)"
                  />
                  <text
                    x={cx + 10}
                    y={cy + 3}
                    fill="#E2E8F0"
                    fontSize="10.5"
                    fontWeight="600"
                    className="pointer-events-none"
                  >
                    {hub.city}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>

        {/* Floating Glassmorphic Regional Summary Card (Bottom-Left) */}
        <div className="mt-3 sm:mt-0 sm:absolute sm:bottom-3 sm:left-3 w-full sm:w-64 rounded-xl bg-[#2E254B]/85 backdrop-blur-md border border-cyan-500/30 p-3.5 shadow-2xl">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#00E5FF]">
              Regional Summary
            </span>
            <span className="text-[10px] text-emerald-400 font-semibold flex items-center gap-0.5">
              <ArrowUpRight className="w-3 h-3" /> +18.4%
            </span>
          </div>
          <div className="grid grid-cols-4 gap-2 text-center">
            <div className="rounded-lg bg-[#332954]/90 p-1.5 border border-purple-300/20">
              <div className="text-[10px] text-slate-400">Q1</div>
              <div className="text-xs font-bold text-white">${regionalSummary.q1}K</div>
            </div>
            <div className="rounded-lg bg-[#332954]/90 p-1.5 border border-purple-300/20">
              <div className="text-[10px] text-slate-400">Q2</div>
              <div className="text-xs font-bold text-white">${regionalSummary.q2}K</div>
            </div>
            <div className="rounded-lg bg-[#332954]/90 p-1.5 border border-cyan-500/30">
              <div className="text-[10px] text-cyan-300">Q3</div>
              <div className="text-xs font-bold text-[#00E5FF]">${regionalSummary.q3}K</div>
            </div>
            <div className="rounded-lg bg-[#332954]/90 p-1.5 border border-purple-500/30">
              <div className="text-[10px] text-purple-300">Avg.</div>
              <div className="text-xs font-bold text-[#A855F7]">{regionalSummary.avgEff}%</div>
            </div>
          </div>
          {activeHub && (
            <div className="mt-2.5 pt-2 border-t border-purple-300/20 flex items-center justify-between text-[11px]">
              <span className="text-slate-300 font-medium flex items-center gap-1.5">
                <Activity className="w-3 h-3 text-[#00E5FF]" /> {activeHub.city} Hub
              </span>
              <span className="text-cyan-300 font-semibold">
                {metric === "revenue"
                  ? `$${activeHub.revenueK}K · ${activeHub.processedTx} Processed`
                  : `${activeHub.efficiency}% Efficiency`}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
