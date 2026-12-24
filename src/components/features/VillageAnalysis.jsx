import React, { useEffect, useMemo, useState, useCallback } from "react";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import {
  ArrowTrendingUpIcon,
  ArrowTrendingDownIcon,
  MagnifyingGlassIcon,
  HomeIcon,
  BuildingOfficeIcon,
} from "@heroicons/react/24/outline";
import {
  getVillageDistricts,
  getVillagesForDistrict,
  getVillageYearWise,
  getDistrictAggregate,
  computeYearOverYear,
  VILLAGE_INDICATORS,
} from "../../services/villageService";

const CHART_GRID = "#e2e8f0";
const CHART_TICK = "#64748b";

const INDICATOR_COLORS = {
  lfpr: "#0ea5e9",
  wpr: "#10b981",
  est: "#8b5cf6",
};

const TooltipCard = ({ title, rows }) => (
  <div className="bg-white border border-slate-200 rounded-xl shadow-soft px-4 py-3 text-sm">
    <p className="font-semibold text-slate-800 mb-1.5">{title}</p>
    {rows.map((row, idx) => (
      <div key={idx} className="flex items-center gap-3 text-xs">
        <span
          className="w-2.5 h-2.5 rounded-full flex-shrink-0"
          style={{ backgroundColor: row.color }}
        />
        <span className="text-slate-500 flex-1">{row.label}</span>
        <span className="font-semibold text-slate-800 tabular-nums">
          {row.value}
        </span>
      </div>
    ))}
  </div>
);

const VillageAnalysis = () => {
  const [districts, setDistricts] = useState([]);
  const [districtLoading, setDistrictLoading] = useState(true);
  const [selectedDistrict, setSelectedDistrict] = useState("");
  const [villages, setVillages] = useState([]);
  const [villagesLoading, setVillagesLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedVillage, setSelectedVillage] = useState(null);
  const [villageData, setVillageData] = useState(null);
  const [districtAvg, setDistrictAvg] = useState(null);
  const [selectedIndicator, setSelectedIndicator] = useState("lfpr");
  const [compareDistrict, setCompareDistrict] = useState(true);
  const [loading, setLoading] = useState(false);

  // Load districts on mount
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setDistrictLoading(true);
      const list = await getVillageDistricts();
      if (cancelled) return;
      setDistricts(list);
      setDistrictLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Load villages when a district is selected
  useEffect(() => {
    let cancelled = false;
    if (!selectedDistrict) {
      setVillages([]);
      setSelectedVillage(null);
      setVillageData(null);
      setDistrictAvg(null);
      return;
    }

    setVillagesLoading(true);
    setSelectedVillage(null);
    setVillageData(null);
    setDistrictAvg(null);
    setSearchQuery("");

    (async () => {
      const list = await getVillagesForDistrict(selectedDistrict);
      if (cancelled) return;
      setVillages(list);
      setVillagesLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedDistrict]);

  // Load year-wise data for the selected village + district aggregate
  useEffect(() => {
    let cancelled = false;
    if (!selectedVillage) {
      setVillageData(null);
      return;
    }

    setLoading(true);
    (async () => {
      const [village, district] = await Promise.all([
        getVillageYearWise(selectedVillage.code),
        getDistrictAggregate(selectedDistrict),
      ]);
      if (cancelled) return;
      setVillageData(village);
      setDistrictAvg(district);
      setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedVillage, selectedDistrict]);

  const filteredVillages = useMemo(() => {
    if (!searchQuery.trim()) return villages;
    const q = searchQuery.toLowerCase();
    return villages.filter((v) => v.name.toLowerCase().includes(q));
  }, [villages, searchQuery]);

  const indicatorMeta = useMemo(
    () =>
      VILLAGE_INDICATORS.find((i) => i.key === selectedIndicator) ||
      VILLAGE_INDICATORS[0],
    [selectedIndicator],
  );

  // Chart data: village series optionally merged with district average
  const chartData = useMemo(() => {
    if (!villageData) return [];
    const merged = villageData.series.map((point) => {
      const out = { ...point };
      VILLAGE_INDICATORS.forEach((ind) => {
        out[`village_${ind.key}`] = point[ind.key];
      });
      return out;
    });

    if (compareDistrict && districtAvg) {
      return merged.map((point, idx) => {
        const distPoint = districtAvg.series[idx];
        VILLAGE_INDICATORS.forEach((ind) => {
          point[`district_${ind.key}`] = distPoint[ind.key];
        });
        return point;
      });
    }

    return merged;
  }, [villageData, districtAvg, compareDistrict]);

  const yoy = useMemo(
    () =>
      villageData
        ? computeYearOverYear(villageData.series, selectedIndicator)
        : [],
    [villageData, selectedIndicator],
  );

  const trendSummary = useMemo(() => {
    if (yoy.length === 0) return null;
    const first = yoy[0];
    const last = yoy[yoy.length - 1];
    if (first.value == null || last.value == null) return null;
    const delta = Math.round((last.value - first.value) * 100) / 100;
    const pct =
      first.value !== 0 ? Math.round((delta / first.value) * 10000) / 100 : null;
    return { first, last, delta, pct };
  }, [yoy]);

  const handleVillageSelect = useCallback((v) => {
    setSelectedVillage(v);
  }, []);

  const resetAll = useCallback(() => {
    setSelectedDistrict("");
    setSelectedVillage(null);
    setVillageData(null);
    setDistrictAvg(null);
    setSearchQuery("");
  }, []);

  return (
    <div className="card p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Year-wise change at the village level
          </h1>
          <p className="text-sm text-slate-500 mt-1 max-w-3xl">
            Drill down from district to village and compare how labour-force,
            employment and establishment indicators change across survey years.
            Village series are plotted against the district average as a
            baseline.
          </p>
        </div>

        <div className="grid lg:grid-cols-4 gap-6">
          {/* Sidebar: pickers */}
          <div className="lg:col-span-1 space-y-4">
            {/* District */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <label className="block text-xs font-medium text-slate-500 mb-1.5">
                District
              </label>
              <select
                value={selectedDistrict}
                onChange={(e) => setSelectedDistrict(e.target.value)}
                disabled={districtLoading}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-trac-400 focus:ring-1 focus:ring-trac-100"
              >
                <option value="">
                  {districtLoading ? "Loading districts..." : "Select a district"}
                </option>
                {districts.map((d) => (
                  <option key={d.slug} value={d.slug}>
                    {d.name}
                  </option>
                ))}
              </select>

              {/* Village search */}
              <div className="mt-4">
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                  Village
                </label>
                <div className="relative">
                  <MagnifyingGlassIcon className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={villagesLoading ? "Loading villages..." : "Search villages..."}
                    disabled={!selectedDistrict || villagesLoading}
                    className="w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 py-2 text-sm focus:border-trac-400 focus:ring-1 focus:ring-trac-100 disabled:bg-slate-50 disabled:text-slate-400"
                  />
                </div>
              </div>

              <div className="mt-3 max-h-64 overflow-y-auto pr-1 space-y-1">
                {villagesLoading ? (
                  <div className="text-center py-6">
                    <div className="w-6 h-6 border-2 border-trac-500 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                    <p className="text-xs text-slate-400">Loading villages…</p>
                  </div>
                ) : filteredVillages.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6">
                    {selectedDistrict
                      ? "No villages match your search"
                      : "Select a district first"}
                  </p>
                ) : (
                  filteredVillages.slice(0, 200).map((v) => {
                    const active = selectedVillage?.code === v.code;
                    return (
                      <button
                        key={v.code}
                        onClick={() => handleVillageSelect(v)}
                        className={`w-full text-left px-3 py-2 rounded-lg text-xs border transition-colors ${
                          active
                            ? "bg-trac-50 border-trac-500 text-trac-700"
                            : "border-slate-100 hover:border-slate-300 hover:bg-slate-50 text-slate-700"
                        }`}
                      >
                        {v.name}
                      </button>
                    );
                  })
                )}
                {!villagesLoading &&
                  filteredVillages.length > 200 && (
                    <p className="text-[10px] text-slate-400 text-center pt-1">
                      Showing first 200 of {filteredVillages.length} — refine
                      your search.
                    </p>
                  )}
              </div>
            </div>

            {/* Indicator + compare */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                  Indicator
                </label>
                <div className="space-y-1.5">
                  {VILLAGE_INDICATORS.map((ind) => (
                    <button
                      key={ind.key}
                      onClick={() => setSelectedIndicator(ind.key)}
                      className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs border transition-colors ${
                        selectedIndicator === ind.key
                          ? "border-trac-500 bg-trac-50 text-trac-700"
                          : "border-slate-100 hover:bg-slate-50 text-slate-600"
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                        style={{ backgroundColor: INDICATOR_COLORS[ind.key] }}
                      />
                      <span className="truncate">{ind.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <label className="text-xs text-slate-500">
                  Compare with district avg
                </label>
                <button
                  onClick={() => setCompareDistrict((c) => !c)}
                  className={`relative w-9 h-5 rounded-full transition-colors ${
                    compareDistrict ? "bg-trac-500" : "bg-slate-200"
                  }`}
                  aria-pressed={compareDistrict}
                >
                  <span
                    className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all ${
                      compareDistrict ? "left-4" : "left-0.5"
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>

          {/* Main panel */}
          <div className="lg:col-span-3 space-y-5">
            {!villageData ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
                <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <HomeIcon className="w-7 h-7 text-slate-400" />
                </div>
                <h3 className="text-base font-semibold text-slate-900 mb-1">
                  {loading ? "Loading village data…" : "Select a village"}
                </h3>
                <p className="text-sm text-slate-500 max-w-md mx-auto">
                  Choose a district and a village from the panel to view its
                  year-wise indicator series and how it changes between survey
                  years.
                </p>
              </div>
            ) : (
              <>
                {/* Selected village summary */}
                <div className="bg-white rounded-2xl border border-slate-200 p-6">
                  <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <HomeIcon className="w-5 h-5 text-trac-500" />
                        <h2 className="text-xl font-bold text-slate-900">
                          {villageData.village}
                        </h2>
                      </div>
                      <p className="text-sm text-slate-500">
                        <BuildingOfficeIcon className="w-3.5 h-3.5 inline-block mr-1 -mt-0.5 text-slate-400" />
                        {villageData.district} district ·{" "}
                        {villageData.villageCode}
                      </p>
                    </div>
                    <button
                      onClick={resetAll}
                      className="text-xs font-medium text-slate-500 hover:text-trac-600 transition-colors"
                    >
                      ← Change selection
                    </button>
                  </div>

                  {trendSummary && (
                    <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3">
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                        <p className="text-[11px] text-slate-500 font-medium">
                          {indicatorMeta.label}
                        </p>
                        <p className="text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                          {trendSummary.first.value}
                          <span className="text-xs text-slate-400 ml-1">
                            {indicatorMeta.unit}{" "}
                            <span className="text-slate-500">
                              {trendSummary.first.year}
                            </span>
                          </span>
                        </p>
                      </div>
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                        <p className="text-[11px] text-slate-500 font-medium">
                          Latest value
                        </p>
                        <p className="text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                          {trendSummary.last.value}
                          <span className="text-xs text-slate-400 ml-1">
                            {indicatorMeta.unit}{" "}
                            <span className="text-slate-500">
                              {trendSummary.last.year}
                            </span>
                          </span>
                        </p>
                      </div>
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                        <p className="text-[11px] text-slate-500 font-medium">
                          Total change
                        </p>
                        <p
                          className={`text-lg font-bold tabular-nums mt-0.5 flex items-center gap-1 ${
                            trendSummary.delta >= 0
                              ? "text-emerald-600"
                              : "text-red-600"
                          }`}
                        >
                          {trendSummary.delta >= 0 ? "+" : ""}
                          {trendSummary.delta}
                          {indicatorMeta.unit}
                          {trendSummary.delta >= 0 ? (
                            <ArrowTrendingUpIcon className="w-4 h-4" />
                          ) : (
                            <ArrowTrendingDownIcon className="w-4 h-4" />
                          )}
                        </p>
                      </div>
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                        <p className="text-[11px] text-slate-500 font-medium">
                          % change overall
                        </p>
                        <p
                          className={`text-lg font-bold tabular-nums mt-0.5 ${
                            trendSummary.pct >= 0
                              ? "text-emerald-600"
                              : "text-red-600"
                          }`}
                        >
                          {trendSummary.pct >= 0 ? "+" : ""}
                          {trendSummary.pct}%
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Year-wise line chart */}
                <div className="bg-white rounded-2xl border border-slate-200 p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h3 className="text-base font-semibold text-slate-900">
                        Year-wise series
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {indicatorMeta.label} ({indicatorMeta.unit}) for{" "}
                        {villageData.village}
                      </p>
                    </div>
                    {compareDistrict && districtAvg && (
                      <span className="text-xs text-slate-400">
                        vs {districtAvg.district} average
                      </span>
                    )}
                  </div>

                  <ResponsiveContainer width="100%" height={320}>
                    <LineChart
                      data={chartData}
                      margin={{ top: 10, right: 16, left: 0, bottom: 4 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke={CHART_GRID}
                      />
                      <XAxis
                        dataKey="year"
                        tick={{ fill: CHART_TICK, fontSize: 12 }}
                        axisLine={{ stroke: CHART_GRID }}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fill: CHART_TICK, fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                        width={48}
                      />
                      <Tooltip
                        content={({ active, payload, label }) => {
                          if (!active || !payload?.length) return null;
                          const rows = payload.map((p) => ({
                            label: p.name,
                            value: p.value?.toFixed(2),
                            color: p.color,
                          }));
                          return (
                            <TooltipCard
                              title={`${villageData.village} · ${label}`}
                              rows={rows}
                            />
                          );
                        }}
                      />
                      <Legend />
                      <Line
                        type="monotone"
                        dataKey={`village_${selectedIndicator}`}
                        name={villageData.village}
                        stroke={INDICATOR_COLORS[selectedIndicator]}
                        strokeWidth={3}
                        dot={{ r: 5, fill: INDICATOR_COLORS[selectedIndicator] }}
                        activeDot={{ r: 7 }}
                      />
                      {compareDistrict && districtAvg && (
                        <Line
                          type="monotone"
                          dataKey={`district_${selectedIndicator}`}
                          name={`${districtAvg.district} avg`}
                          stroke="#94a3b8"
                          strokeWidth={2}
                          strokeDasharray="6 3"
                          dot={{ r: 4, fill: "#94a3b8" }}
                          activeDot={{ r: 6 }}
                        />
                      )}
                    </LineChart>
                  </ResponsiveContainer>
                </div>

                {/* Year-over-year difference chart */}
                <div className="bg-white rounded-2xl border border-slate-200 p-6">
                  <div className="mb-4">
                    <h3 className="text-base font-semibold text-slate-900">
                      Year-over-year difference
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Absolute change in {indicatorMeta.label} between
                      consecutive survey years for {villageData.village}.
                    </p>
                  </div>

                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart
                      data={yoy.filter((d) => d.delta != null)}
                      margin={{ top: 10, right: 16, left: 0, bottom: 4 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke={CHART_GRID}
                        vertical={false}
                      />
                      <XAxis
                        dataKey="year"
                        tick={{ fill: CHART_TICK, fontSize: 12 }}
                        axisLine={{ stroke: CHART_GRID }}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fill: CHART_TICK, fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                        width={48}
                      />
                      <Tooltip
                        content={({ active, payload, label }) => {
                          if (!active || !payload?.length) return null;
                          const p = payload[0].payload;
                          return (
                            <TooltipCard
                              title={`${villageData.village} · ${label} diff`}
                              rows={[
                                {
                                  label: "Change",
                                  value: `${p.delta >= 0 ? "+" : ""}${p.delta.toFixed(2)}${indicatorMeta.unit}`,
                                  color: INDICATOR_COLORS[selectedIndicator],
                                },
                                {
                                  label: "% change",
                                  value:
                                    p.pctChange != null
                                      ? `${p.pctChange >= 0 ? "+" : ""}${p.pctChange.toFixed(2)}%`
                                      : "n/a",
                                  color: p.delta >= 0 ? "#10b981" : "#ef4444",
                                },
                              ]}
                            />
                          );
                        }}
                      />
                      <ReferenceLine y={0} stroke="#94a3b8" />
                      <Bar
                        dataKey="delta"
                        name="Difference"
                        radius={[4, 4, 0, 0]}
                        isAnimationActive={false}
                      >
                        {yoy
                          .filter((d) => d.delta != null)
                          .map((d, idx) => (
                            <Cell
                              key={idx}
                              fill={
                                d.delta >= 0
                                  ? "#10b981"
                                  : "#ef4444"
                              }
                              fillOpacity={0.85}
                            />
                          ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {/* Year-over-year table */}
                <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-100">
                    <h3 className="text-sm font-semibold text-slate-700 uppercase tracking-wide">
                      Year-wise values
                    </h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-100">
                      <thead className="bg-slate-50">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                            Year
                          </th>
                          {VILLAGE_INDICATORS.map((ind) => (
                            <th
                              key={ind.key}
                              className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider"
                            >
                              {ind.label}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-slate-100">
                        {villageData.series.map((point) => (
                          <tr key={point.year} className="hover:bg-slate-50">
                            <td className="px-6 py-3 whitespace-nowrap text-sm font-medium text-slate-900">
                              {point.year}
                            </td>
                            {VILLAGE_INDICATORS.map((ind) => (
                              <td
                                key={ind.key}
                                className="px-6 py-3 whitespace-nowrap text-right text-sm text-slate-700 tabular-nums"
                              >
                                {point[ind.key] != null
                                  ? point[ind.key].toFixed(2)
                                  : "—"}
                                {ind.unit ? ` ${ind.unit}` : ""}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default VillageAnalysis;