import React, { useState, useMemo } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { geographyOptions } from "../../config/categories";
import { useIndicatorData } from "../../hooks/useIndicatorData";

const CompareView = ({
  indicator,
  residence = "total",
  source = "NFHS",
  sourceYear = "2019-21",
  className = "",
}) => {
  const [selectedStates, setSelectedStates] = useState([
    "maharashtra",
    "kerala",
    "bihar",
    "uttar-pradesh",
  ]);
  const [sortBy, setSortBy] = useState("value-desc"); // 'value-desc', 'value-asc', 'name'

  // Get data for all states
  const {
    stateMap: allData,
    loading,
    error,
  } = useIndicatorData(indicator, source, sourceYear, { residence });

  // Filter and prepare comparison data
  const compareData = useMemo(() => {
    if (!allData || Object.keys(allData).length === 0) return [];

    // Filter for selected states and convert to array
    const stateData = Object.entries(allData)
      .filter(([stateCode]) => selectedStates.includes(stateCode))
      .map(([stateCode, item]) => ({
        state: item.state || "Unknown",
        value:
          typeof item.value === "number"
            ? item.value
            : parseFloat(item.value) || 0,
        stateCode,
      }));

    // Sort based on selection
    if (sortBy === "value-desc") {
      stateData.sort((a, b) => b.value - a.value);
    } else if (sortBy === "value-asc") {
      stateData.sort((a, b) => a.value - b.value);
    } else if (sortBy === "name") {
      stateData.sort((a, b) => a.state.localeCompare(b.state));
    }

    return stateData;
  }, [allData, selectedStates, sortBy]);

  // Calculate national average across all states in the dataset
  const nationalAvg = useMemo(() => {
    if (!allData || typeof allData !== "object") return 0;
    const values = Object.values(allData)
      .map((item) =>
        typeof item.value === "number"
          ? item.value
          : parseFloat(item.value) || null,
      )
      .filter((v) => v !== null && Number.isFinite(v));
    if (values.length === 0) return 0;
    return values.reduce((sum, v) => sum + v, 0) / values.length;
  }, [allData]);

  // Handle state selection
  const handleStateToggle = (stateValue) => {
    setSelectedStates((prev) => {
      if (prev.includes(stateValue)) {
        return prev.filter((s) => s !== stateValue);
      } else if (prev.length < 6) {
        // Max 6 states
        return [...prev, stateValue];
      }
      return prev;
    });
  };

  if (loading) {
    return (
      <div className={`flex items-center justify-center p-20 ${className}`}>
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-trac-500 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-sm text-gray-500">Loading comparison data...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`p-8 ${className}`}>
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-center">
          <p className="text-red-800 text-sm">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`compare-view ${className}`}>
      {/* State Selector */}
      <div className="mb-6 p-4 bg-gray-50 rounded-lg border border-gray-200">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-gray-700">
            Select States to Compare (max 6)
          </h3>
          <span className="text-xs text-gray-500">
            {selectedStates.length} selected
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 max-h-48 overflow-y-auto">
          {geographyOptions
            .filter((g) => g.value !== "india")
            .map((geo) => (
              <label
                key={geo.value}
                className={`flex items-center gap-2 px-3 py-2 rounded-md cursor-pointer
                  transition-colors text-sm
                  ${
                    selectedStates.includes(geo.value)
                      ? "bg-trac-100 border-2 border-trac-500"
                      : "bg-white border border-gray-300 hover:border-gray-400"
                  }
                  ${
                    selectedStates.length >= 6 &&
                    !selectedStates.includes(geo.value)
                      ? "opacity-50 cursor-not-allowed"
                      : ""
                  }`}
              >
                <input
                  type="checkbox"
                  checked={selectedStates.includes(geo.value)}
                  onChange={() => handleStateToggle(geo.value)}
                  disabled={
                    selectedStates.length >= 6 &&
                    !selectedStates.includes(geo.value)
                  }
                  className="w-4 h-4 text-trac-600 focus:ring-trac-500"
                />
                <span className="text-xs truncate">{geo.label}</span>
              </label>
            ))}
        </div>
      </div>

      {/* Chart Controls */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">
            State Comparison
          </h3>
          <p className="text-sm text-gray-500 mt-1">
            {indicator} • {residence} • {source} {sourceYear}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs text-gray-600">Sort by:</label>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="text-xs border border-gray-300 rounded px-2 py-1 focus:ring-2 focus:ring-trac-500 focus:border-transparent"
          >
            <option value="value-desc">Highest First</option>
            <option value="value-asc">Lowest First</option>
            <option value="name">Alphabetical</option>
          </select>
        </div>
      </div>

      {/* Bar Chart */}
      {compareData.length > 0 ? (
        <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
          <ResponsiveContainer width="100%" height={400}>
            <BarChart
              data={compareData}
              margin={{ top: 20, right: 30, left: 20, bottom: 100 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis
                dataKey="state"
                angle={-45}
                textAnchor="end"
                height={100}
                tick={{ fontSize: 12 }}
              />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#fff",
                  border: "1px solid #e5e7eb",
                  borderRadius: "0.5rem",
                  padding: "0.5rem",
                }}
              />
              <Bar
                dataKey="value"
                fill="#0ea5e9"
                radius={[8, 8, 0, 0]}
                label={{ position: "top", fontSize: 11 }}
              />
            </BarChart>
          </ResponsiveContainer>

          {nationalAvg > 0 && (
            <div className="mt-4 text-center">
              <p className="text-sm text-gray-600">
                National Average:{" "}
                <span className="font-semibold text-gray-900">
                  {nationalAvg.toFixed(2)}
                </span>
              </p>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-gray-50 rounded-lg border border-gray-200 p-12 text-center">
          <p className="text-gray-500">Select states to compare</p>
        </div>
      )}

      {/* Comparison Table */}
      {compareData.length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Rank
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    State
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Value
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    vs National Avg
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    % Difference
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {compareData.map((row, idx) => {
                  const diff = nationalAvg > 0 ? row.value - nationalAvg : 0;
                  const percentDiff =
                    nationalAvg > 0 ? (diff / nationalAvg) * 100 : 0;

                  return (
                    <tr key={row.state} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        #{idx + 1}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        {row.state}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 text-right font-semibold">
                        {row.value.toFixed(2)}
                      </td>
                      <td
                        className={`px-6 py-4 whitespace-nowrap text-sm text-right font-medium
                        ${diff > 0 ? "text-green-600" : diff < 0 ? "text-red-600" : "text-gray-500"}`}
                      >
                        {diff > 0 ? "+" : ""}
                        {diff.toFixed(2)}
                      </td>
                      <td
                        className={`px-6 py-4 whitespace-nowrap text-sm text-right font-medium
                        ${percentDiff > 0 ? "text-green-600" : percentDiff < 0 ? "text-red-600" : "text-gray-500"}`}
                      >
                        {percentDiff > 0 ? "+" : ""}
                        {percentDiff.toFixed(1)}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default CompareView;
