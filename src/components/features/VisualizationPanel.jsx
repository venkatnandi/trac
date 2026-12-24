import React, { useEffect, useMemo, useState } from "react";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  ArrowTrendingUpIcon,
  ArrowTrendingDownIcon,
  CheckIcon,
} from "@heroicons/react/24/outline";
import {
  getIndicatorDistrictData,
  getAvailableSourceYears,
  getIndicatorData,
} from "../../services/dataService";
import { useIndicatorData } from "../../hooks/useIndicatorData";
import { geographyOptions } from "../../config/categories";
import DataTable from "./DataTable";
import InteractiveMap from "./InteractiveMap";
import toast from "react-hot-toast";

// Category color mapping to hex values
const categoryColorMap = {
  "bg-red-500": "#ef4444",
  "bg-pink-500": "#ec4899",
  "bg-blue-500": "#3b82f6",
  "bg-green-500": "#22c55e",
  "bg-purple-500": "#a855f7",
  "bg-orange-500": "#f97316",
  "bg-yellow-500": "#eab308",
  "bg-teal-500": "#14b8a6",
  "bg-indigo-500": "#6366f1",
  "bg-cyan-500": "#06b6d4",
  "bg-amber-500": "#f59e0b",
  "bg-fuchsia-500": "#d946ef",
  "bg-emerald-500": "#10b981",
};

const VisualizationPanel = ({
  category,
  selectedIndicators,
  filters,
  viewMode,
  onGeographyChange,
}) => {
  const primaryIndicator = selectedIndicators[0];

  // Get category color for charts
  const categoryHexColor = categoryColorMap[category?.color] || "#3b82f6";

  const { stateMap: primaryMap, stats: nationalStats } = useIndicatorData(
    primaryIndicator,
    filters.source,
    filters.sourceYear,
    { residence: filters.residence },
  );
  const { stateMap: ruralMap } = useIndicatorData(
    primaryIndicator,
    filters.source,
    filters.sourceYear,
    { residence: "rural" },
  );
  const { stateMap: urbanMap } = useIndicatorData(
    primaryIndicator,
    filters.source,
    filters.sourceYear,
    { residence: "urban" },
  );

  // Only treat as district view when a real state code is selected (not the generic 'state' or 'india' values)
  const isDistrictView =
    filters.geography &&
    filters.geography !== "india" &&
    filters.geography !== "state";
  const [districtValueMap, setDistrictValueMap] = useState(null);
  const [hasDistrictData, setHasDistrictData] = useState(true);

  // Compare view state
  const [selectedStates, setSelectedStates] = useState([
    "andhra-pradesh",
    "bihar",
    "gujarat",
    "maharashtra",
    "tamil-nadu",
    "uttar-pradesh",
  ]);
  const [sortBy, setSortBy] = useState("value");

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      if (!isDistrictView || !primaryIndicator) {
        setDistrictValueMap(null);
        setHasDistrictData(true);
        return;
      }
      try {
        const map = await getIndicatorDistrictData(
          primaryIndicator,
          filters.geography,
          filters.source,
          filters.sourceYear,
          { residence: filters.residence },
        );
        if (!cancelled) {
          setDistrictValueMap(map);
          // Check if we actually have district data
          setHasDistrictData(Object.keys(map).length > 0);
        }
      } catch {
        if (!cancelled) {
          setDistrictValueMap({});
          setHasDistrictData(false);
        }
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [
    isDistrictView,
    primaryIndicator,
    filters.geography,
    filters.residence,
    filters.source,
    filters.sourceYear,
  ]);

  // Combined state dataset for the current residence filter + optional rural/urban values
  const indicatorData = useMemo(() => {
    if (!primaryIndicator) return null;

    if (isDistrictView) {
      // If we have district data, use it
      if (
        hasDistrictData &&
        districtValueMap &&
        Object.keys(districtValueMap).length > 0
      ) {
        return districtValueMap;
      }
      // Otherwise, fall back to state-level data for the selected state
      // This allows indicators without district data to still show state value
      const stateData = primaryMap?.[filters.geography];
      if (stateData) {
        // Return state-level data in a format that can be displayed
        return { [filters.geography]: stateData };
      }
      return districtValueMap || null;
    }

    const out = {};
    const keys = new Set([
      ...Object.keys(primaryMap || {}),
      ...Object.keys(ruralMap || {}),
      ...Object.keys(urbanMap || {}),
    ]);

    for (const stateCode of keys) {
      const base =
        primaryMap?.[stateCode] ||
        ruralMap?.[stateCode] ||
        urbanMap?.[stateCode];
      if (!base) continue;
      out[stateCode] = {
        ...base,
        value: primaryMap?.[stateCode]?.value ?? null,
        rural: ruralMap?.[stateCode]?.value ?? null,
        urban: urbanMap?.[stateCode]?.value ?? null,
      };
    }

    return out;
  }, [
    primaryIndicator,
    primaryMap,
    ruralMap,
    urbanMap,
    isDistrictView,
    districtValueMap,
    hasDistrictData,
    filters.geography,
  ]);

  const ruralUrbanData = useMemo(() => {
    if (!indicatorData || isDistrictView) return [];

    const values = Object.values(indicatorData);
    const ruralValues = values
      .map((state) => state.rural)
      .filter((v) => typeof v === "number" && Number.isFinite(v));
    const urbanValues = values
      .map((state) => state.urban)
      .filter((v) => typeof v === "number" && Number.isFinite(v));

    if (ruralValues.length === 0 || urbanValues.length === 0) return [];

    const ruralAvg =
      ruralValues.reduce((sum, v) => sum + v, 0) / ruralValues.length;
    const urbanAvg =
      urbanValues.reduce((sum, v) => sum + v, 0) / urbanValues.length;

    // Use category color with darker/lighter variants
    const baseColor = categoryHexColor;
    const lighterColor = baseColor + "99"; // Add transparency for lighter variant

    return [
      {
        name: "Rural",
        value: Math.round(ruralAvg * 10) / 10,
        color: baseColor,
      },
      {
        name: "Urban",
        value: Math.round(urbanAvg * 10) / 10,
        color: lighterColor,
      },
    ];
  }, [indicatorData, isDistrictView, categoryHexColor]);

  const handleStateToggle = (stateValue) => {
    setSelectedStates((prev) => {
      if (prev.includes(stateValue)) {
        return prev.filter((s) => s !== stateValue);
      } else if (prev.length < 10) {
        return [...prev, stateValue];
      }
      return prev;
    });
  };

  const compareData = useMemo(() => {
    if (viewMode !== "compare") return [];
    if (!indicatorData || isDistrictView) return [];

    const data = Object.values(indicatorData)
      .filter((state) => selectedStates.includes(state.stateCode))
      .filter(
        (state) =>
          typeof state.value === "number" && Number.isFinite(state.value),
      )
      .map((state) => ({
        ...state,
        displayName: state.state,
      }));

    if (sortBy === "value") {
      return data.sort((a, b) => b.value - a.value);
    } else {
      return data.sort((a, b) => a.state.localeCompare(b.state));
    }
  }, [indicatorData, selectedStates, sortBy, isDistrictView, viewMode]);

  // Trend view data - fetches real data for each available source/year
  const [trendData, setTrendData] = useState([]);
  const [trendLoading, setTrendLoading] = useState(false);

  useEffect(() => {
    if (viewMode !== "trend" || !primaryIndicator) {
      setTrendData([]);
      return;
    }
    let cancelled = false;
    const run = async () => {
      setTrendLoading(true);
      try {
        const combos = await getAvailableSourceYears(primaryIndicator);
        if (cancelled) return;
        const results = [];
        for (const combo of combos) {
          try {
            const map = await getIndicatorData(
              primaryIndicator,
              combo.source,
              combo.year,
              { residence: filters.residence },
            );
            if (cancelled) return;
            let value = null;
            if (!filters.geography || filters.geography === "india") {
              // national average across all states
              const vals = Object.values(map)
                .map((s) => s?.value)
                .filter((v) => typeof v === "number" && Number.isFinite(v));
              if (vals.length > 0) {
                value =
                  Math.round(
                    (vals.reduce((a, b) => a + b, 0) / vals.length) * 10,
                  ) / 10;
              }
            } else {
              value = map?.[filters.geography]?.value ?? null;
            }
            if (value !== null) {
              results.push({
                year: combo.year,
                source: combo.source,
                label: `${combo.source} ${combo.year}`,
                value,
              });
            }
          } catch {
            /* skip failed combo */
          }
        }
        if (!cancelled) {
          results.sort(
            (a, b) =>
              parseInt(a.year.split("-")[0]) - parseInt(b.year.split("-")[0]),
          );
          setTrendData(results);
        }
      } finally {
        if (!cancelled) setTrendLoading(false);
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [primaryIndicator, viewMode, filters.geography, filters.residence]);

  const trendStats = useMemo(() => {
    if (viewMode !== "trend" || trendData.length < 2) return null;

    const first = trendData[0].value;
    const last = trendData[trendData.length - 1].value;
    const change = last - first;
    // Guard against divide-by-zero when first value is 0
    const percentChange =
      first !== 0 && Number.isFinite(first) ? (change / first) * 100 : 0;

    return {
      change,
      percentChange,
      direction: change >= 0 ? "up" : "down",
    };
  }, [trendData, viewMode]);

  // const colors = ['#0ea5e9', '#38bdf8', '#7dd3fc', '#bae6fd', '#e0f2fe'];

  const handleExport = (type, data) => {
    toast.success(`Data exported as ${type.toUpperCase()}`);
  };

  const handleStateClick = (stateName, stateData) => {
    // If we're on the all-india state map, drill down into that state's districts
    if (!isDistrictView && stateData?.stateCode) {
      onGeographyChange?.(stateData.stateCode);
    }
  };

  if (selectedIndicators.length === 0) {
    return (
      <div className="bg-white rounded-lg border border-gray-200 p-8 text-center">
        <svg
          className="w-10 h-10 text-gray-400 mx-auto mb-4"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
          />
        </svg>
        <h3 className="text-base font-semibold text-gray-900 mb-2">
          Select Indicators to Visualize
        </h3>
        <p className="text-sm text-gray-500">
          Choose one or more indicators from the list above to start exploring.
        </p>
      </div>
    );
  }

  const renderMapView = () => (
    <div className="space-y-5">
      {/* Main Map Card */}
      <div className="bg-white rounded-lg border border-gray-200 p-4">
        <InteractiveMap
          indicator={primaryIndicator}
          onStateClick={handleStateClick}
          indicatorData={indicatorData}
          nationalStats={nationalStats}
          residence={filters.residence}
          geography={filters.geography}
          categoryColor={
            category?.color?.replace("bg-", "").replace("-500", "") || "blue"
          }
        />
      </div>

      {/* Rural vs Urban - only show if we have rural/urban data */}
      {!isDistrictView && ruralUrbanData.length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200 p-5">
          <h4 className="text-sm font-semibold text-gray-900 mb-4">
            Rural vs Urban Distribution
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <ResponsiveContainer width="100%" height={220}>
              <PieChart margin={{ top: 20, right: 80, bottom: 20, left: 80 }}>
                <Pie
                  data={ruralUrbanData}
                  cx="50%"
                  cy="50%"
                  innerRadius={40}
                  outerRadius={70}
                  dataKey="value"
                  label={({ name, value }) => `${name}: ${value}`}
                  labelLine={true}
                >
                  {ruralUrbanData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    borderRadius: "8px",
                    border: "1px solid #e5e7eb",
                    boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                  }}
                  itemStyle={{ color: "#374151", fontWeight: 500 }}
                />
              </PieChart>
            </ResponsiveContainer>

            <div className="flex flex-col justify-center space-y-2">
              {ruralUrbanData.map((item) => (
                <div
                  key={item.name}
                  className="flex items-center justify-between p-3 rounded border border-gray-100 min-w-0"
                  style={{ minWidth: "180px" }}
                >
                  <div className="flex items-center space-x-3 flex-shrink-0">
                    <div
                      className="w-3 h-3 rounded-full flex-shrink-0"
                      style={{ backgroundColor: item.color }}
                    ></div>
                    <span className="text-sm font-medium text-gray-800 whitespace-nowrap">
                      {item.name}
                    </span>
                  </div>
                  <span className="text-base font-semibold text-gray-900 tabular-nums ml-4">
                    {item.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );

  const renderCompareView = () => {
    return (
      <div className="space-y-5">
        {/* State Selection */}
        <div className="bg-white rounded-lg border border-gray-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <h4 className="text-sm font-semibold text-gray-900">
              Select States to Compare ({selectedStates.length}/10)
            </h4>
            <div className="flex gap-2">
              <button
                onClick={() => setSortBy(sortBy === "value" ? "name" : "value")}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-gray-100 hover:bg-gray-200 text-gray-700"
              >
                Sort: {sortBy === "value" ? "Value" : "Name"}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 max-h-40 overflow-y-auto">
            {geographyOptions.slice(0, 37).map((geo) => (
              <button
                key={geo.value}
                onClick={() => handleStateToggle(geo.value)}
                disabled={
                  !selectedStates.includes(geo.value) &&
                  selectedStates.length >= 10
                }
                className={`px-3 py-2 rounded-lg border text-xs font-medium transition-colors ${
                  selectedStates.includes(geo.value)
                    ? "border-trac-400 bg-trac-50 text-trac-700"
                    : "border-gray-200 bg-white text-gray-600 hover:border-gray-300 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate">{geo.label}</span>
                  {selectedStates.includes(geo.value) && (
                    <CheckIcon className="w-3 h-3 flex-shrink-0" />
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Main Comparison Chart */}
        <div className="bg-white rounded-lg border border-gray-200 p-5">
          <h3 className="text-base font-semibold text-gray-900 mb-4">
            State-wise Comparison
          </h3>
          {compareData.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={450}>
                <BarChart
                  data={compareData}
                  margin={{ top: 20, right: 30, left: 20, bottom: 60 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis
                    dataKey="displayName"
                    angle={-45}
                    textAnchor="end"
                    height={100}
                    interval={0}
                    fontSize={11}
                    tick={{ fill: "#64748b" }}
                  />
                  <YAxis tick={{ fill: "#64748b" }} />
                  <Tooltip
                    formatter={(value) => [`${value}`, "Value"]}
                    contentStyle={{
                      borderRadius: "8px",
                      border: "1px solid #e5e7eb",
                    }}
                  />
                  <Bar
                    dataKey="value"
                    fill={categoryHexColor}
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>

              {/* Comparison Table */}
              <div className="mt-5 border-t border-gray-200 pt-4">
                <div className="grid grid-cols-2 gap-3">
                  {compareData.map((state, index) => (
                    <div
                      key={state.stateCode}
                      className="flex items-center justify-between p-3 rounded-lg bg-gray-50"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium text-gray-500">
                          #{index + 1}
                        </span>
                        <span className="text-sm font-medium text-gray-900">
                          {state.state}
                        </span>
                      </div>
                      <span className="text-sm font-semibold text-trac-600 tabular-nums">
                        {state.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="text-center py-12">
              <svg
                className="w-12 h-12 text-gray-400 mx-auto mb-3"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                />
              </svg>
              <p className="text-sm text-gray-500">Select states to compare</p>
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderTrendView = () => {
    return (
      <div className="space-y-5">
        {/* Trend Chart */}
        <div className="bg-white rounded-lg border border-gray-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-gray-900">
              Trend Analysis
            </h3>
            {trendStats && (
              <div
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg ${
                  trendStats.direction === "up" ? "bg-green-50" : "bg-red-50"
                }`}
              >
                {trendStats.direction === "up" ? (
                  <ArrowTrendingUpIcon className="w-5 h-5 text-green-600" />
                ) : (
                  <ArrowTrendingDownIcon className="w-5 h-5 text-red-600" />
                )}
                <span
                  className={`text-sm font-semibold ${
                    trendStats.direction === "up"
                      ? "text-green-700"
                      : "text-red-700"
                  }`}
                >
                  {trendStats.percentChange >= 0 ? "+" : ""}
                  {trendStats.percentChange.toFixed(1)}%
                </span>
              </div>
            )}
          </div>

          {trendLoading ? (
            <div className="flex items-center justify-center py-16">
              <div className="text-center">
                <div className="animate-spin rounded-full h-6 w-6 border-2 border-gray-300 border-t-gray-600 mx-auto mb-2" />
                <p className="text-sm text-gray-500">Loading trend data…</p>
              </div>
            </div>
          ) : trendData.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={400}>
                <LineChart
                  data={trendData}
                  margin={{ top: 20, right: 30, left: 20, bottom: 60 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis
                    dataKey="year"
                    angle={-45}
                    textAnchor="end"
                    height={80}
                    tick={{ fill: "#64748b", fontSize: 11 }}
                  />
                  <YAxis tick={{ fill: "#64748b" }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "8px",
                      border: "1px solid #e5e7eb",
                    }}
                    formatter={(value, name) => [value, "Value"]}
                    labelFormatter={(label) => `Year: ${label}`}
                  />
                  <Line
                    type="monotone"
                    dataKey="value"
                    stroke={categoryHexColor}
                    strokeWidth={2}
                    dot={{ fill: categoryHexColor, r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>

              {/* Year-over-Year Change Table */}
              <div className="mt-5 border-t border-gray-200 pt-4">
                <h4 className="text-sm font-semibold text-gray-900 mb-3">
                  Year-over-Year Changes
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {trendData.slice(1).map((item, index) => {
                    const prevValue = trendData[index].value;
                    const change = item.value - prevValue;
                    const percentChange =
                      prevValue !== 0 && Number.isFinite(prevValue)
                        ? (change / prevValue) * 100
                        : 0;

                    return (
                      <div
                        key={`${item.source}-${item.year}-${index}`}
                        className="flex items-center justify-between p-3 rounded-lg bg-gray-50"
                      >
                        <div>
                          <div className="text-xs font-medium text-gray-500">
                            {item.year}
                          </div>
                          <div className="text-sm font-semibold text-gray-900 tabular-nums">
                            {item.value}
                          </div>
                        </div>
                        <div
                          className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-medium ${
                            change >= 0
                              ? "bg-green-100 text-green-700"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {change >= 0 ? "+" : ""}
                          {Number.isFinite(percentChange)
                            ? percentChange.toFixed(1)
                            : "0.0"}
                          %
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <div className="text-center py-12">
              <svg
                className="w-12 h-12 text-gray-400 mx-auto mb-3"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z"
                />
              </svg>
              <p className="text-sm text-gray-500">No trend data available</p>
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderTableView = () => (
    <div className="space-y-6">
      <DataTable
        indicator={primaryIndicator}
        indicatorData={indicatorData}
        onExport={handleExport}
      />
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Visualization Content */}
      {viewMode === "map" && renderMapView()}
      {viewMode === "compare" && renderCompareView()}
      {viewMode === "trend" && renderTrendView()}
      {viewMode === "table" && renderTableView()}
    </div>
  );
};

export default VisualizationPanel;
