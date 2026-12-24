import React, { useState, useEffect, useMemo } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import {
  ArrowTrendingUpIcon,
  ArrowTrendingDownIcon,
} from "@heroicons/react/24/outline";
import { getAvailableSourceYears, getIndicatorData } from "../../services/dataService";

const TrendView = ({
  indicator,
  geography = "india",
  residence = "total",
  className = "",
}) => {
  const [trendData, setTrendData] = useState([]);
  const [loading, setLoading] = useState(true);

  // Fetch data for all available sources/years using real indicator values
  useEffect(() => {
    const fetchTrendData = async () => {
      setLoading(true);
      try {
        const combos = await getAvailableSourceYears(indicator);
        if (!combos || combos.length === 0) {
          setTrendData([]);
          setLoading(false);
          return;
        }

        const rows = [];
        for (const combo of combos) {
          try {
            const map = await getIndicatorData(
              indicator,
              combo.source,
              combo.year,
              { residence },
            );
            let value = null;

            if (!geography || geography === "india") {
              const vals = Object.values(map)
                .map((s) => s?.value)
                .filter((v) => typeof v === "number" && Number.isFinite(v));
              if (vals.length > 0) {
                value = vals.reduce((a, b) => a + b, 0) / vals.length;
              }
            } else {
              value = map?.[geography]?.value ?? null;
            }

            if (value !== null && Number.isFinite(value)) {
              rows.push({
                source: combo.source,
                year: combo.year,
                label: `${combo.source} ${combo.year}`,
                value,
                geography,
              });
            }
          } catch (error) {
            console.error(
              `Error fetching data for ${combo.source} ${combo.year}:`,
              error,
            );
          }
        }

        rows.sort((a, b) => {
          const yearA = parseInt(String(a.year).split("-")[0]);
          const yearB = parseInt(String(b.year).split("-")[0]);
          return yearA - yearB;
        });

        setTrendData(rows);
      } finally {
        setLoading(false);
      }
    };

    if (indicator) {
      fetchTrendData();
    }
  }, [indicator, geography, residence]);

  // Calculate trend statistics
  const trendStats = useMemo(() => {
    if (trendData.length < 2) return null;

    const firstValue = trendData[0].value;
    const lastValue = trendData[trendData.length - 1].value;
    const change = lastValue - firstValue;
    const percentChange =
      firstValue !== 0 && Number.isFinite(firstValue)
        ? (change / firstValue) * 100
        : 0;

    return {
      direction: change > 0 ? "increase" : "decrease",
      absolute: Math.abs(change).toFixed(2),
      percent: Math.abs(percentChange).toFixed(2),
      firstYear: trendData[0].year,
      lastYear: trendData[trendData.length - 1].year,
      firstValue: firstValue.toFixed(2),
      lastValue: lastValue.toFixed(2),
    };
  }, [trendData]);

  // Calculate year-over-year changes
  const yearOverYearChanges = useMemo(() => {
    if (trendData.length < 2) return [];

    return trendData.map((item, idx) => {
      if (idx === 0) {
        return { ...item, change: null, percentChange: null };
      }

      const prevValue = trendData[idx - 1].value;
      const change = item.value - prevValue;
      const percentChange =
        prevValue !== 0 && Number.isFinite(prevValue)
          ? (change / prevValue) * 100
          : 0;

      return {
        ...item,
        change: change.toFixed(2),
        percentChange: percentChange.toFixed(2),
      };
    });
  }, [trendData]);

  if (loading) {
    return (
      <div className={`flex items-center justify-center p-20 ${className}`}>
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-trac-500 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-sm text-gray-500">Loading trend data...</p>
        </div>
      </div>
    );
  }

  if (trendData.length === 0) {
    return (
      <div className={`p-8 ${className}`}>
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 text-center">
          <p className="text-yellow-800 text-sm">
            No trend data available for this indicator across multiple years.
          </p>
          <p className="text-yellow-600 text-xs mt-2">
            Trend analysis requires data from multiple survey years.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={`trend-view ${className}`}>
      {/* Trend Summary */}
      {trendStats && (
        <div className="mb-6 p-6 bg-gradient-to-r from-trac-50 to-trac-100 rounded-lg border border-trac-200">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                Trend Over Time
              </h3>
              <p className="text-sm text-gray-600">
                {indicator} • {geography} • {residence}
              </p>
            </div>

            <div className="text-right">
              <div
                className={`flex items-center gap-2 mb-1 ${
                  trendStats.direction === "increase"
                    ? "text-green-600"
                    : "text-red-600"
                }`}
              >
                {trendStats.direction === "increase" ? (
                  <ArrowTrendingUpIcon className="h-6 w-6" />
                ) : (
                  <ArrowTrendingDownIcon className="h-6 w-6" />
                )}
                <span className="text-2xl font-bold">
                  {trendStats.percent}%
                </span>
              </div>
              <p className="text-xs text-gray-600">
                {trendStats.direction === "increase"
                  ? "Increased"
                  : "Decreased"}{" "}
                from {trendStats.firstYear} to {trendStats.lastYear}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {trendStats.firstValue} → {trendStats.lastValue}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Line Chart */}
      <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
        <ResponsiveContainer width="100%" height={400}>
          <LineChart
            data={trendData}
            margin={{ top: 20, right: 30, left: 20, bottom: 60 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis
              dataKey="label"
              angle={-45}
              textAnchor="end"
              height={80}
              tick={{ fontSize: 11 }}
            />
            <YAxis tick={{ fontSize: 12 }} />
            <Tooltip
              contentStyle={{
                backgroundColor: "#fff",
                border: "1px solid #e5e7eb",
                borderRadius: "0.5rem",
                padding: "0.75rem",
              }}
              content={({ active, payload }) => {
                if (active && payload && payload.length) {
                  const data = payload[0].payload;
                  return (
                    <div className="bg-white border border-gray-200 rounded-lg p-3 shadow-lg">
                      <p className="font-semibold text-gray-900 text-sm mb-1">
                        {data.label}
                      </p>
                      <p className="text-trac-600 text-lg font-bold">
                        {data.value.toFixed(2)}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        Source: {data.source}
                      </p>
                    </div>
                  );
                }
                return null;
              }}
            />
            <Legend />
            <Line
              type="monotone"
              dataKey="value"
              stroke="#0ea5e9"
              strokeWidth={3}
              dot={{ r: 5, fill: "#0ea5e9" }}
              activeDot={{ r: 7 }}
              name="Value"
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Year-over-Year Table */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
          <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
            Year-over-Year Changes
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Year
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Source
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Value
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Change
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  % Change
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {yearOverYearChanges.map((row, idx) => (
                <tr key={idx} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                    {row.year}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {row.source}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 text-right font-semibold">
                    {row.value.toFixed(2)}
                  </td>
                  <td
                    className={`px-6 py-4 whitespace-nowrap text-sm text-right font-medium
                    ${
                      row.change === null
                        ? "text-gray-400"
                        : parseFloat(row.change) > 0
                          ? "text-green-600"
                          : parseFloat(row.change) < 0
                            ? "text-red-600"
                            : "text-gray-500"
                    }`}
                  >
                    {row.change === null
                      ? "-"
                      : `${parseFloat(row.change) > 0 ? "+" : ""}${row.change}`}
                  </td>
                  <td
                    className={`px-6 py-4 whitespace-nowrap text-sm text-right font-medium
                    ${
                      row.percentChange === null
                        ? "text-gray-400"
                        : parseFloat(row.percentChange) > 0
                          ? "text-green-600"
                          : parseFloat(row.percentChange) < 0
                            ? "text-red-600"
                            : "text-gray-500"
                    }`}
                  >
                    {row.percentChange === null
                      ? "-"
                      : `${parseFloat(row.percentChange) > 0 ? "+" : ""}${row.percentChange}%`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Note about data availability */}
      <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <p className="text-xs text-blue-800">
          <strong>Note:</strong> Trend data shows indicator values across
          different survey years. Variations may be due to methodology changes,
          sample differences, or actual changes in the indicator.
        </p>
      </div>
    </div>
  );
};

export default TrendView;
