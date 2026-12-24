import React, { useState, useMemo, useEffect, useCallback } from "react";
import {
  FunnelIcon,
  AdjustmentsHorizontalIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import {
  dataCategories,
  geographyOptions,
  residenceOptions,
} from "../../config/categories";
import {
  getIndicatorSourceInfo,
  getIndicatorNamesForCategory,
  getAvailableSourceYears,
} from "../../services/dataService";
import VisualizationPanel from "./VisualizationPanel";

const DataExplorer = ({
  selectedCategory,
  onBack,
  // State from App.js - persisted in URL
  selectedIndicator,
  onIndicatorChange,
  viewMode: externalViewMode,
  onViewModeChange,
  geography: externalGeography,
  onGeographyChange,
  residence: externalResidence,
  onResidenceChange,
}) => {
  // Use props from App.js, with fallbacks for internal state
  const viewMode = externalViewMode || "map";
  const geography = externalGeography || "india";
  const residence = externalResidence || "total";

  const [filters, setFilters] = useState({
    source: "",
    sourceYear: "",
    indicator: "", // search filter only
  });

  const [showFilters, setShowFilters] = useState(false);
  const [indicatorSourceInfo, setIndicatorSourceInfo] = useState({
    sources: [],
    years: [],
  });
  // Full source-year combinations so the year dropdown can be filtered by the selected source
  const [sourceYearCombos, setSourceYearCombos] = useState([]);

  // Load indicators for the selected category
  const [categoryIndicators, setCategoryIndicators] = useState([]);

  // Convert single indicator to array for internal use
  const selectedIndicators = selectedIndicator ? [selectedIndicator] : [];

  const category = dataCategories.find((cat) => cat.id === selectedCategory);

  const viewModes = [
    { value: "map", label: "Map" },
    { value: "compare", label: "Compare" },
    { value: "trend", label: "Trend" },
    { value: "table", label: "Table" },
  ];

  const filteredIndicators = useMemo(() => {
    if (!categoryIndicators || categoryIndicators.length === 0) return [];

    return categoryIndicators.filter((indicator) =>
      indicator.toLowerCase().includes(filters.indicator.toLowerCase()),
    );
  }, [categoryIndicators, filters.indicator]);

  const totalIndicators = useMemo(() => {
    return categoryIndicators.length;
  }, [categoryIndicators.length]);

  useEffect(() => {
    let mounted = true;

    if (!selectedCategory) {
      setCategoryIndicators([]);
      return () => {
        mounted = false;
      };
    }

    getIndicatorNamesForCategory(selectedCategory)
      .then((indicators) => {
        if (mounted) {
          setCategoryIndicators(indicators);
        }
      })
      .catch(() => {
        if (mounted) {
          setCategoryIndicators([]);
        }
      });

    return () => {
      mounted = false;
    };
  }, [selectedCategory]);

  // Load source/year info when indicator changes
  useEffect(() => {
    const loadSourceInfo = async () => {
      if (!selectedIndicator) {
        setIndicatorSourceInfo({ sources: [], years: [] });
        setSourceYearCombos([]);
        setFilters((prev) => ({ ...prev, source: "", sourceYear: "" }));
        return;
      }

      const [info, combos] = await Promise.all([
        getIndicatorSourceInfo(selectedIndicator),
        getAvailableSourceYears(selectedIndicator),
      ]);
      setIndicatorSourceInfo(info);
      setSourceYearCombos(combos);

      // Auto-select first source, then first year for that source
      setFilters((prev) => {
        const newSource = info.sources.includes(prev.source)
          ? prev.source
          : info.sources[0] || "";
        const yearsForNewSource = combos
          .filter((c) => c.source === newSource)
          .map((c) => c.year);
        const newYear = yearsForNewSource.includes(prev.sourceYear)
          ? prev.sourceYear
          : yearsForNewSource[0] || "";
        return { ...prev, source: newSource, sourceYear: newYear };
      });
    };

    loadSourceInfo();
  }, [selectedIndicator]);

  const handleIndicatorToggle = useCallback(
    (indicator) => {
      if (selectedIndicator === indicator) {
        // Deselect
        onIndicatorChange?.(null);
      } else {
        // Select new indicator
        onIndicatorChange?.(indicator);
      }
    },
    [selectedIndicator, onIndicatorChange],
  );

  const handleViewModeChange = useCallback(
    (mode) => {
      onViewModeChange?.(mode);
    },
    [onViewModeChange],
  );

  const handleGeographyChange = useCallback(
    (geo) => {
      onGeographyChange?.(geo);
    },
    [onGeographyChange],
  );

  const handleResidenceChange = useCallback(
    (res) => {
      onResidenceChange?.(res);
    },
    [onResidenceChange],
  );

  // Years available for the currently selected source (not all sources mixed together)
  const yearsForSelectedSource = sourceYearCombos
    .filter((c) => c.source === filters.source)
    .map((c) => c.year)
    .sort((a, b) => b.localeCompare(a));

  const updateFilter = (key, value) => {
    setFilters((prev) => {
      const updated = { ...prev, [key]: value };
      // When source changes, auto-select the first year for the new source
      if (key === "source") {
        const yearsForSource = sourceYearCombos
          .filter((c) => c.source === value)
          .map((c) => c.year);
        updated.sourceYear = yearsForSource.includes(prev.sourceYear)
          ? prev.sourceYear
          : yearsForSource[0] || "";
      }
      return updated;
    });
  };

  const clearSelectedIndicator = () => {
    onIndicatorChange?.(null);
  };

  if (!category) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-8">
        <div className="text-center">
          <svg
            className="w-12 h-12 text-gray-400 mx-auto mb-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <h2 className="text-lg font-semibold text-gray-900 mb-2">
            Category not found
          </h2>
          <p className="text-sm text-gray-500 mb-6">
            The selected category could not be found. Please go back and choose
            a valid category.
          </p>
          <button
            onClick={onBack}
            className="px-4 py-2 bg-trac-500 text-white rounded-lg text-sm font-medium hover:bg-trac-600 transition-colors"
          >
            ← Back to Categories
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <button
                onClick={onBack}
                className="p-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-600"
              >
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 19l-7-7 7-7"
                  />
                </svg>
              </button>
              <div
                className={`flex items-center justify-center h-10 w-10 rounded-lg text-lg text-white ${category.color}`}
              >
                {category.icon}
              </div>
              <div>
                <h1 className="text-lg font-semibold text-gray-900">
                  {category.name}
                </h1>
                <p className="text-xs text-gray-500 mt-0.5">
                  {category.description}
                </p>
              </div>
            </div>

            <button
              onClick={() => setShowFilters(!showFilters)}
              className="lg:hidden p-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-600"
            >
              <AdjustmentsHorizontalIcon className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Filters Sidebar */}
          <div
            className={`lg:col-span-1 ${showFilters ? "block" : "hidden lg:block"}`}
          >
            <div className="bg-white rounded-lg border border-gray-200 p-5 sticky top-20">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-gray-900 flex items-center">
                  <FunnelIcon className="w-4 h-4 mr-2 text-trac-600" />
                  Filters
                </h3>
                <button
                  onClick={() => setShowFilters(false)}
                  className="lg:hidden p-1 rounded hover:bg-gray-100"
                >
                  <XMarkIcon className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-4">
                {/* Geography Filter */}
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1.5">
                    Geography
                  </label>
                  <select
                    value={geography}
                    onChange={(e) => handleGeographyChange(e.target.value)}
                    className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm focus:border-trac-400 focus:ring-1 focus:ring-trac-100"
                  >
                    {geographyOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Residence Filter */}
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1.5">
                    Residence
                  </label>
                  <select
                    value={residence}
                    onChange={(e) => handleResidenceChange(e.target.value)}
                    className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm focus:border-trac-400 focus:ring-1 focus:ring-trac-100"
                  >
                    {residenceOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Source Filter */}
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1.5">
                    Source
                  </label>
                  <select
                    value={filters.source}
                    onChange={(e) => updateFilter("source", e.target.value)}
                    disabled={
                      selectedIndicators.length === 0 ||
                      indicatorSourceInfo.sources.length === 0
                    }
                    className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm focus:border-trac-400 focus:ring-1 focus:ring-trac-100 disabled:bg-gray-100 disabled:text-gray-400"
                  >
                    {selectedIndicators.length === 0 ? (
                      <option value="">Select an indicator</option>
                    ) : indicatorSourceInfo.sources.length === 0 ? (
                      <option value="">No source available</option>
                    ) : (
                      indicatorSourceInfo.sources.map((source) => (
                        <option key={source} value={source}>
                          {source}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                {/* Year Filter */}
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1.5">
                    Year
                  </label>
                  <select
                    value={filters.sourceYear}
                    onChange={(e) => updateFilter("sourceYear", e.target.value)}
                    disabled={
                      selectedIndicators.length === 0 ||
                      yearsForSelectedSource.length === 0
                    }
                    className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm focus:border-trac-400 focus:ring-1 focus:ring-trac-100 disabled:bg-gray-100 disabled:text-gray-400"
                  >
                    {selectedIndicators.length === 0 ? (
                      <option value="">Select an indicator</option>
                    ) : yearsForSelectedSource.length === 0 ? (
                      <option value="">No year available</option>
                    ) : (
                      yearsForSelectedSource.map((year) => (
                        <option key={year} value={year}>
                          {year}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Main Content */}
          <div className="lg:col-span-3">
            {/* Indicators List */}
            <div className="bg-white rounded-lg border border-gray-200 p-5 mb-6">
              {/* Search Indicators - at top */}
              <div className="mb-4">
                <div className="relative">
                  <input
                    type="text"
                    value={filters.indicator}
                    onChange={(e) => updateFilter("indicator", e.target.value)}
                    placeholder="Search indicators..."
                    className="w-full rounded-lg border border-gray-200 bg-white pl-10 pr-3 py-2.5 text-sm focus:border-trac-400 focus:ring-1 focus:ring-trac-100"
                  />
                  <svg
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                    />
                  </svg>
                </div>
              </div>

              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                  Available Indicators
                  <span className="px-2 py-0.5 bg-gray-100 rounded-full text-xs font-medium text-gray-600">
                    {totalIndicators}
                  </span>
                </h3>
                <div className="flex space-x-2">
                  <button
                    onClick={clearSelectedIndicator}
                    className="px-3 py-1.5 rounded text-xs font-medium bg-gray-100 text-gray-700 hover:bg-red-50 hover:text-red-600"
                    disabled={selectedIndicators.length === 0}
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 max-h-64 overflow-y-auto pr-1">
                {filteredIndicators.map((indicator, index) => {
                  return (
                    <div
                      key={`${indicator}-${index}`}
                      className={`
                      p-3 rounded-lg border cursor-pointer
                      ${
                        selectedIndicators.includes(indicator)
                          ? "border-trac-400 bg-trac-50"
                          : "border-gray-100 hover:border-gray-300 hover:bg-gray-50"
                      }
                    `}
                      onClick={() => handleIndicatorToggle(indicator)}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm text-gray-900 flex-1">
                          {indicator}
                        </p>
                        <div
                          className={`
                        w-4 h-4 rounded border flex items-center justify-center flex-shrink-0
                        ${
                          selectedIndicators.includes(indicator)
                            ? "border-trac-500 bg-trac-500"
                            : "border-gray-300"
                        }
                      `}
                        >
                          {selectedIndicators.includes(indicator) && (
                            <svg
                              className="w-2.5 h-2.5 text-white"
                              fill="currentColor"
                              viewBox="0 0 20 20"
                            >
                              <path
                                fillRule="evenodd"
                                d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                clipRule="evenodd"
                              />
                            </svg>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}

                {filteredIndicators.length === 0 && (
                  <div className="text-center py-8">
                    <svg
                      className="w-8 h-8 text-gray-400 mx-auto mb-3"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                      />
                    </svg>
                    <h4 className="text-sm font-medium text-gray-900 mb-1">
                      No indicators found
                    </h4>
                    <p className="text-sm text-gray-500">
                      Try adjusting your search term
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Visualization Panel */}
            {/* Quick View Mode Tabs */}
            {selectedIndicators.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-5">
                {viewModes.map((mode) => (
                  <button
                    key={mode.value}
                    onClick={() => handleViewModeChange(mode.value)}
                    className={`px-3 py-2 rounded text-xs font-medium border ${
                      viewMode === mode.value
                        ? "bg-trac-600 text-white border-trac-600"
                        : "border-gray-200 text-gray-600 hover:bg-gray-50"
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            )}

            <VisualizationPanel
              category={category}
              selectedIndicators={selectedIndicators}
              filters={{ ...filters, geography, residence }}
              viewMode={viewMode}
              onGeographyChange={handleGeographyChange}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default DataExplorer;
