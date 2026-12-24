import React, { useState, useMemo, useCallback } from "react";
import {
  ChevronUpIcon,
  ChevronDownIcon,
  ArrowDownTrayIcon,
  FunnelIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import { useDebounce } from "use-debounce";
import { stateInfo } from "../../config/stateInfo";

// Regional classification map - defined outside component so useCallback needs no extra dependency
const stateRegionMap = {
  "andhra-pradesh": "South",
  "arunachal-pradesh": "Northeast",
  assam: "Northeast",
  bihar: "East",
  chhattisgarh: "Central",
  goa: "West",
  gujarat: "West",
  haryana: "North",
  "himachal-pradesh": "North",
  jharkhand: "East",
  karnataka: "South",
  kerala: "South",
  "madhya-pradesh": "Central",
  maharashtra: "West",
  manipur: "Northeast",
  meghalaya: "Northeast",
  mizoram: "Northeast",
  nagaland: "Northeast",
  odisha: "East",
  punjab: "North",
  rajasthan: "North",
  sikkim: "Northeast",
  "tamil-nadu": "South",
  telangana: "South",
  tripura: "Northeast",
  "uttar-pradesh": "Central",
  uttarakhand: "North",
  "west-bengal": "East",
  delhi: "North",
  chandigarh: "North",
  "andaman-nicobar": "East",
  "jammu-kashmir": "North",
  puducherry: "South",
  ladakh: "North",
  lakshadweep: "South",
  "dadra-nagar-haveli": "West",
  "daman-diu": "West",
  "dadra-nagar-haveli-daman-diu": "West",
};

const DataTable = ({ indicator, indicatorData, onExport }) => {
  const [sortConfig, setSortConfig] = useState({
    key: "value",
    direction: "desc",
  });
  const [filterConfig, setFilterConfig] = useState({
    region: "all",
    performance: "all",
    search: "",
  });
  const [debouncedSearch] = useDebounce(filterConfig.search, 300);
  const [showFilters, setShowFilters] = useState(false);

  // Detect if data is district-level.
  // dataService.getIndicatorDistrictData returns objects shaped as
  // { district, districtKey, value } - so we check for the presence of
  // 'districtKey' (never present on state-level entries).
  const isDistrictData = useMemo(() => {
    if (!indicatorData) return false;
    const firstValue = Object.values(indicatorData)[0];
    if (!firstValue) return false;
    // District objects have a 'districtKey' property; state objects have 'stateCode'
    return (
      typeof firstValue === "object" &&
      "districtKey" in firstValue &&
      !("stateCode" in firstValue)
    );
  }, [indicatorData]);

  const data = useMemo(() => {
    if (!indicatorData) return [];

    // Handle district-level data (objects: { district, districtKey, value })
    if (isDistrictData) {
      return Object.values(indicatorData)
        .filter(
          (item) =>
            item &&
            typeof item.value === "number" &&
            Number.isFinite(item.value),
        )
        .map((item) => ({
          name: item.district
            ? item.district.charAt(0).toUpperCase() + item.district.slice(1)
            : item.districtKey || "",
          value: item.value,
          district: true,
        }));
    }

    // Handle state-level data (object with state info)
    return Object.values(indicatorData)
      .filter((item) => item && item.state) // Filter out invalid entries
      .map((item) => ({
        ...item,
        name: item.state,
        population: stateInfo[item.stateCode]?.population || 0,
        area: stateInfo[item.stateCode]?.area || 0,
        density: Math.round(
          (stateInfo[item.stateCode]?.population || 0) /
            (stateInfo[item.stateCode]?.area || 1),
        ),
      }));
  }, [indicatorData, isDistrictData]);

  // Regional classification (prefer stateCode when available to avoid name-mismatch bugs)
  const getRegion = useCallback((stateName, stateCode) => {
    if (stateCode && stateRegionMap[stateCode])
      return stateRegionMap[stateCode];

    const regions = {
      // Each list contains all spelling/abbreviation variants that may appear in CSVs
      North: [
        "Delhi",
        "NCT of Delhi",
        "NCT Delhi",
        "Haryana",
        "Himachal Pradesh",
        "Jammu & Kashmir",
        "Jammu and Kashmir",
        "Jammu and Kashmīr",
        "Ladakh",
        "Ladākh",
        "Punjab",
        "Rajasthan",
        "Rājasthān",
        "Chandigarh",
        "Uttarakhand",
        "Uttaranchal",
        "Uttarākhand",
      ],
      South: [
        "Andhra Pradesh",
        "Karnataka",
        "Karnātaka",
        "Kerala",
        "Tamil Nadu",
        "Tamil Nādu",
        "Tamilnadu",
        "Telangana",
        "Telangāna",
        "Puducherry",
        "Pondicherry",
        "Lakshadweep",
      ],
      East: [
        "Bihar",
        "Bihār",
        "Jharkhand",
        "Jhārkhand",
        "Odisha",
        "Orissa",
        "West Bengal",
        "Andaman and Nicobar Islands",
        "Andaman & Nicobar",
        "Andaman and Nicobar",
        "A & N Islands",
      ],
      West: [
        "Goa",
        "Gujarat",
        "Gujarāt",
        "Gujrat",
        "Maharashtra",
        "Mahārāshtra",
        "Dadra and Nagar Haveli and Daman and Diu",
        "Dadra & Nagar Haveli",
        "Dadra and Nagar Haveli",
        "Daman and Diu",
        "Daman & Diu",
      ],
      Northeast: [
        "Arunachal Pradesh",
        "Arunāchal Pradesh",
        "Arunanchal Pradesh",
        "Assam",
        "Manipur",
        "Meghalaya",
        "Meghālaya",
        "Mizoram",
        "Nagaland",
        "Nāgāland",
        "Sikkim",
        "Tripura",
      ],
      Central: [
        "Chhattisgarh",
        "Chhattīsgarh",
        "Madhya Pradesh",
        "Uttar Pradesh",
      ],
    };

    for (const [region, states] of Object.entries(regions)) {
      if (states.includes(stateName)) return region;
    }
    return "Other";
  }, []);

  // Performance classification
  const getPerformance = (value, allValues) => {
    if (typeof value !== "number" || !Number.isFinite(value)) return "Other";
    const sorted = [...allValues].sort((a, b) => b - a);
    const topThird = sorted.length / 3;
    // Use findIndex with explicit equality to avoid float precision issues
    const rank = sorted.findIndex((v) => v === value);
    if (rank === -1) return "Other";

    if (rank < topThird) return "High";
    if (rank < topThird * 2) return "Medium";
    return "Low";
  };

  const filteredAndSortedData = useMemo(() => {
    let filtered = [...data];

    // Apply filters (skip region filter for district data)
    if (!isDistrictData && filterConfig.region !== "all") {
      filtered = filtered.filter(
        (item) =>
          getRegion(item.state || item.name, item.stateCode) ===
          filterConfig.region,
      );
    }

    if (filterConfig.performance !== "all") {
      const allValues = data
        .map((item) => item.value)
        .filter((v) => typeof v === "number" && Number.isFinite(v));
      filtered = filtered.filter(
        (item) =>
          getPerformance(item.value, allValues) === filterConfig.performance,
      );
    }

    if (debouncedSearch) {
      filtered = filtered.filter((item) =>
        (item.state || item.name || "")
          .toLowerCase()
          .includes(debouncedSearch.toLowerCase()),
      );
    }

    // Apply sorting
    if (sortConfig.key) {
      filtered.sort((a, b) => {
        // Handle 'name' as the sort key for district data
        let aVal =
          sortConfig.key === "state" ? a.state || a.name : a[sortConfig.key];
        let bVal =
          sortConfig.key === "state" ? b.state || b.name : b[sortConfig.key];

        if (typeof aVal === "string") {
          aVal = aVal.toLowerCase();
          bVal = (bVal || "").toLowerCase();
        }

        if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
        if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
        return 0;
      });
    }

    return filtered;
  }, [
    data,
    sortConfig,
    filterConfig.region,
    filterConfig.performance,
    debouncedSearch,
    isDistrictData,
    getRegion,
  ]);

  const requestSort = (key) => {
    let direction = "asc";
    if (sortConfig.key === key && sortConfig.direction === "asc") {
      direction = "desc";
    }
    setSortConfig({ key, direction });
  };

  const getSortIcon = (columnKey) => {
    if (sortConfig.key !== columnKey) {
      return <div className="w-4 h-4" />; // Placeholder for alignment
    }
    return sortConfig.direction === "asc" ? (
      <ChevronUpIcon className="w-4 h-4" />
    ) : (
      <ChevronDownIcon className="w-4 h-4" />
    );
  };

  const formatValue = (value, type = "number") => {
    if (value == null || !Number.isFinite(value)) return "--";
    if (type === "percentage") return `${value}%`;
    if (type === "number") return value.toLocaleString();
    if (type === "decimal") return value.toFixed(1);
    return value;
  };

  const getValueColor = (value, allValues) => {
    const performance = getPerformance(value, allValues);
    switch (performance) {
      case "High":
        return "text-emerald-700 bg-emerald-50 ring-1 ring-emerald-200";
      case "Medium":
        return "text-amber-700 bg-amber-50 ring-1 ring-amber-200";
      case "Low":
        return "text-red-700 bg-red-50 ring-1 ring-red-200";
      default:
        return "text-slate-600 bg-slate-50 ring-1 ring-slate-200";
    }
  };

  const getRegionBadgeColor = (region) => {
    const colors = {
      North: "bg-blue-50 text-blue-700",
      South: "bg-purple-50 text-purple-700",
      East: "bg-green-50 text-green-700",
      West: "bg-orange-50 text-orange-700",
      Northeast: "bg-pink-50 text-pink-700",
      Central: "bg-cyan-50 text-cyan-700",
      Other: "bg-slate-50 text-slate-700",
    };
    return colors[region] || colors.Other;
  };

  const allValues = data
    .map((item) => item.value)
    .filter((v) => typeof v === "number" && Number.isFinite(v));

  // Dynamic columns based on data type
  const columns = useMemo(() => {
    if (isDistrictData) {
      return [
        { key: "name", label: "District", sortable: true },
        { key: "value", label: "Value", sortable: true, type: "decimal" },
      ];
    }
    return [
      { key: "state", label: "State/UT", sortable: true },
      { key: "value", label: "Current Value", sortable: true, type: "decimal" },
      { key: "rural", label: "Rural", sortable: true, type: "decimal" },
      { key: "urban", label: "Urban", sortable: true, type: "decimal" },
      {
        key: "population",
        label: "Population",
        sortable: true,
        type: "number",
      },
      { key: "density", label: "Density", sortable: true, type: "number" },
    ];
  }, [isDistrictData]);

  const handleExport = () => {
    // Properly escape a CSV cell value: wrap in double-quotes and escape inner
    // double-quotes by doubling them, so commas/quotes in values don't break the file.
    const escapeCell = (val) => {
      if (val == null) return "";
      const str = String(val);
      if (str.includes(",") || str.includes('"') || str.includes("\n")) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const csvContent = [
      columns.map((col) => escapeCell(col.label)).join(","),
      ...filteredAndSortedData.map((row) =>
        columns.map((col) => escapeCell(row[col.key])).join(","),
      ),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${indicator.replace(/[^a-zA-Z0-9]/g, "_")}_data.csv`;
    a.click();
    // Delay revoking to ensure download starts
    setTimeout(() => window.URL.revokeObjectURL(url), 100);

    onExport && onExport("csv", csvContent);
  };

  return (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-gray-100">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-gray-900">
              Data Table
            </h3>
            <p className="text-sm text-gray-500">
              {filteredAndSortedData.length} of {data.length}{" "}
              {isDistrictData ? "districts" : "states/UTs"}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`inline-flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
                showFilters
                  ? "bg-trac-500 text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              <FunnelIcon className="h-4 w-4 mr-1.5" />
              Filters
            </button>

            <button
              onClick={handleExport}
              className="inline-flex items-center px-3 py-2 text-sm font-medium rounded-lg bg-gray-900 text-white hover:bg-gray-800 transition-colors"
            >
              <ArrowDownTrayIcon className="h-4 w-4 mr-1.5" />
              Export CSV
            </button>
          </div>
        </div>

        {/* Filters */}
        {showFilters && (
          <div className="mt-4 pt-4 border-t border-gray-200">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {!isDistrictData && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Region
                  </label>
                  <select
                    value={filterConfig.region}
                    onChange={(e) =>
                      setFilterConfig((prev) => ({
                        ...prev,
                        region: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-trac-400 focus:ring-2 focus:ring-trac-100"
                  >
                    <option value="all">All Regions</option>
                    <option value="North">North</option>
                    <option value="South">South</option>
                    <option value="East">East</option>
                    <option value="West">West</option>
                    <option value="Northeast">Northeast</option>
                    <option value="Central">Central</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Performance
                </label>
                <select
                  value={filterConfig.performance}
                  onChange={(e) =>
                    setFilterConfig((prev) => ({
                      ...prev,
                      performance: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:border-trac-400 focus:ring-2 focus:ring-trac-100"
                >
                  <option value="all">All Performance</option>
                  <option value="High">High Performers</option>
                  <option value="Medium">Medium Performers</option>
                  <option value="Low">Low Performers</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Search {isDistrictData ? "Districts" : "States"}
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={filterConfig.search}
                    onChange={(e) =>
                      setFilterConfig((prev) => ({
                        ...prev,
                        search: e.target.value,
                      }))
                    }
                    placeholder={`Search ${isDistrictData ? "districts" : "states"}...`}
                    className="w-full px-3 py-2 pr-10 rounded-lg border border-gray-200 text-sm focus:border-trac-400 focus:ring-2 focus:ring-trac-100"
                  />
                  {filterConfig.search && (
                    <button
                      onClick={() =>
                        setFilterConfig((prev) => ({ ...prev, search: "" }))
                      }
                      className="absolute inset-y-0 right-0 pr-3 flex items-center"
                    >
                      <XMarkIcon className="h-4 w-4 text-gray-400" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="min-w-full">
          <thead>
            <tr className="bg-gray-50">
              {columns.map((column) => (
                <th
                  key={column.key}
                  onClick={() => column.sortable && requestSort(column.key)}
                  className={`px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-200 ${
                    column.sortable ? "cursor-pointer hover:bg-gray-100" : ""
                  }`}
                >
                  <div className="flex items-center gap-1">
                    <span>{column.label}</span>
                    {column.sortable && (
                      <span
                        className={
                          sortConfig.key === column.key
                            ? "text-trac-500"
                            : "text-gray-300"
                        }
                      >
                        {getSortIcon(column.key)}
                      </span>
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filteredAndSortedData.map((row, index) => (
              <tr
                key={row.stateCode || row.name || index}
                className="hover:bg-gray-50"
              >
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className="px-4 py-3 whitespace-nowrap text-sm"
                  >
                    {column.key === "state" || column.key === "name" ? (
                      <div className="flex items-center gap-2">
                        {!isDistrictData && (
                          <div className="w-7 h-7 rounded bg-gray-100 flex items-center justify-center text-gray-500 text-xs font-bold">
                            {row.stateCode?.slice(0, 2) || "??"}
                          </div>
                        )}
                        <div>
                          <div className="font-medium text-gray-900">
                            {row.state || row.name}
                          </div>
                          {!isDistrictData && (
                            <span
                              className={`inline-block mt-0.5 px-1.5 py-0.5 text-[10px] font-medium rounded ${getRegionBadgeColor(getRegion(row.state, row.stateCode))}`}
                            >
                              {getRegion(row.state, row.stateCode)}
                            </span>
                          )}
                        </div>
                      </div>
                    ) : column.key === "value" ? (
                      <span
                        className={`inline-flex items-center px-2 py-1 rounded text-xs font-semibold tabular-nums ${getValueColor(row[column.key], allValues)}`}
                      >
                        {formatValue(row[column.key], column.type)}
                      </span>
                    ) : (
                      <span className="text-gray-700 tabular-nums">
                        {formatValue(row[column.key], column.type)}
                      </span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {filteredAndSortedData.length === 0 && (
        <div className="text-center py-12">
          <FunnelIcon className="w-8 h-8 text-gray-400 mx-auto mb-3" />
          <h3 className="text-base font-medium text-gray-900 mb-1">
            No data found
          </h3>
          <p className="text-sm text-gray-500">
            Try adjusting your filters or search criteria.
          </p>
        </div>
      )}

      {/* Color Legend */}
      {!isDistrictData && (
        <div className="px-5 py-3 border-t border-gray-100 bg-gray-50">
          <p className="text-xs font-medium text-gray-500 mb-2">
            Value Performance Legend:
          </p>
          <div className="flex items-center gap-4 flex-wrap">
            <span className="inline-flex items-center gap-1.5 text-xs">
              <span className="w-3 h-3 rounded bg-emerald-100 ring-1 ring-emerald-200 inline-block"></span>
              <span className="text-emerald-700 font-medium">High</span>
              <span className="text-gray-400">- Top third of states</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs">
              <span className="w-3 h-3 rounded bg-amber-100 ring-1 ring-amber-200 inline-block"></span>
              <span className="text-amber-700 font-medium">Medium</span>
              <span className="text-gray-400">- Middle third</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs">
              <span className="w-3 h-3 rounded bg-red-100 ring-1 ring-red-200 inline-block"></span>
              <span className="text-red-700 font-medium">Low</span>
              <span className="text-gray-400">- Bottom third of states</span>
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export default DataTable;
