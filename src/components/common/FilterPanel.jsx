import React, { useState, useEffect } from 'react';
import { residenceOptions } from '../../config/categories';
import { getAvailableSourceYears } from '../../services/dataService';
import { ChevronDownIcon } from '@heroicons/react/24/outline';

const FilterPanel = ({
  currentFilters = {},
  onFiltersChange,
  selectedIndicator = null,
  selectedGeography = null,
  geographyValue = null,
  className = ''
}) => {
  const [filters, setFilters] = useState({
    geography: currentFilters.geography || 'india',
    residence: currentFilters.residence || 'total',
    source: currentFilters.source || 'AHS',
    sourceYear: currentFilters.sourceYear || '2012-13'
  });

  const [availableSourceYears, setAvailableSourceYears] = useState([]);

  // Load available source-year combinations for the selected indicator
  useEffect(() => {
    let cancelled = false;

    const loadSourceYears = async () => {
      if (!selectedIndicator) {
        setAvailableSourceYears([]);
        return;
      }

      try {
        const combinations = await getAvailableSourceYears(selectedIndicator);
        if (!cancelled) setAvailableSourceYears(combinations);
      } catch (err) {
        console.error('Error loading manifest:', err);
        if (!cancelled) setAvailableSourceYears([]);
      }
    };

    loadSourceYears();
    return () => { cancelled = true; };
  }, [selectedIndicator]);

  // Update filters when indicator changes - reset to first available source/year
  useEffect(() => {
    if (selectedIndicator && availableSourceYears.length > 0) {
      // Find AHS first, or use the first available
      const preferred = availableSourceYears.find(sy => sy.source === 'AHS') || availableSourceYears[0];
      setFilters(prev => ({
        ...prev,
        source: preferred.source,
        sourceYear: preferred.year
      }));
    }
  }, [selectedIndicator, availableSourceYears]);

  // Update parent when filters change
  useEffect(() => {
    if (onFiltersChange) {
      onFiltersChange(filters);
    }
  }, [filters, onFiltersChange]);

  // Handle geography change
  const handleGeographyChange = (geo) => {
    setFilters(prev => ({ ...prev, geography: geo }));
  };

  // Handle residence change
  const handleResidenceChange = (res) => {
    setFilters(prev => ({ ...prev, residence: res }));
  };

  // Handle source change
  const handleSourceChange = (source) => {
    const firstYearForSource = availableSourceYears.find(sy => sy.source === source);
    setFilters(prev => ({
      ...prev,
      source,
      sourceYear: firstYearForSource?.year || ''
    }));
  };

  // Handle source year change
  const handleSourceYearChange = (year) => {
    setFilters(prev => ({ ...prev, sourceYear: year }));
  };

  // Get available years for selected source and indicator
  const getAvailableYears = () => {
    return availableSourceYears
      .filter(sy => sy.source === filters.source)
      .map(sy => sy.year);
  };

  // Get all unique sources for the selected indicator
  const getAvailableSources = () => {
    const uniqueSources = [...new Set(availableSourceYears.map(sy => sy.source))]
      .filter(s => s !== 'Unknown')
      .sort();
    return uniqueSources;
  };

  // Format value for display
  const formatValue = (value) => {
    if (value === null || value === undefined) return '0';
    const n = Number(value);
    if (isNaN(n)) return value;

    if (n > 1000000000) {
      return (n / 1000000000).toFixed(2) + ' G';
    } else if (n > 1000000) {
      return (n / 1000000).toFixed(2) + ' M';
    } else if (n > 1000) {
      return (n / 1000).toFixed(2) + ' K';
    } else {
      return n.toFixed(1);
    }
  };

  return (
    <div className={`filter-panel ${className}`}>
      {/* Granularity Section */}
      <div className="filter-section mb-6">
        <h3 className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wide">
          Granularity
        </h3>
        <div className="space-y-2">
          <label className="flex items-center gap-3 cursor-pointer group">
            <input
              type="radio"
              value="india"
              checked={filters.geography === 'india'}
              onChange={(e) => handleGeographyChange(e.target.value)}
              className="w-4 h-4 text-trac-600 focus:ring-trac-500"
            />
            <span className="text-sm text-gray-700 group-hover:text-gray-900">
              India
            </span>
          </label>

          <label className="flex items-center gap-3 cursor-pointer group">
            <input
              type="radio"
              value="state"
              checked={filters.geography === 'state'}
              onChange={(e) => handleGeographyChange(e.target.value)}
              className="w-4 h-4 text-trac-600 focus:ring-trac-500"
            />
            <span className="text-sm text-gray-700 group-hover:text-gray-900">
              State
            </span>
          </label>
        </div>
      </div>

      {/* Place of Residence Section */}
      <div className="filter-section mb-6">
        <h3 className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wide">
          Place of Residence
        </h3>
        <div className="space-y-2">
          {residenceOptions.map(option => (
            <label
              key={option.value}
              className="flex items-center gap-3 cursor-pointer group"
            >
              <input
                type="radio"
                value={option.value}
                checked={filters.residence === option.value}
                onChange={(e) => handleResidenceChange(e.target.value)}
                className="w-4 h-4 text-trac-600 focus:ring-trac-500"
              />
              <span className="text-sm text-gray-700 group-hover:text-gray-900">
                {option.label}
              </span>
            </label>
          ))}
        </div>
      </div>

      {/* Source Section */}
      <div className="filter-section mb-6">
        <h3 className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wide">
          Source
        </h3>
        <div className="space-y-3">
          {/* Source Selection */}
          {getAvailableSources().length > 0 ? (
            <div className="relative">
              <select
                value={filters.source}
                onChange={(e) => handleSourceChange(e.target.value)}
                className="block w-full px-3 py-2 bg-white border border-gray-300 rounded-md
                  shadow-sm focus:outline-none focus:ring-2 focus:ring-trac-500
                  focus:border-transparent text-sm appearance-none cursor-pointer"
              >
                {getAvailableSources().map(source => (
                  <option key={source} value={source}>
                    {source}
                  </option>
                ))}
              </select>
              <ChevronDownIcon className="absolute right-2 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
            </div>
          ) : (
            <div className="text-sm text-gray-500 italic">
              Select an indicator to view sources
            </div>
          )}

          {/* Year selection - show as dropdown with >> indicator like old TRAC */}
          {getAvailableYears().length > 0 && (
            <div className="relative">
              <select
                value={filters.sourceYear}
                onChange={(e) => handleSourceYearChange(e.target.value)}
                className="block w-full px-3 py-2 bg-white border border-gray-300 rounded-md
                  shadow-sm focus:outline-none focus:ring-2 focus:ring-trac-500
                  focus:border-transparent text-sm appearance-none cursor-pointer"
              >
                {getAvailableYears().map(year => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
              <ChevronDownIcon className="absolute right-2 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
              <div className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-gray-400 pointer-events-none">
                &gt;&gt;
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Selected Geography and Value Display - Like old TRAC */}
      <div className="border-t border-gray-200 pt-4 mt-6">
        <ul className="space-y-2 text-sm">
          <li className="font-semibold text-gray-900">
            Selected Geography:
            <span className="font-normal text-gray-700 ml-1">
              {selectedGeography || filters.geography.charAt(0).toUpperCase() + filters.geography.slice(1)}
            </span>
          </li>
          <li className="font-semibold text-gray-900">
            Value:
            <span className="font-normal text-gray-700 ml-1">
              {geographyValue !== null && geographyValue !== undefined ? formatValue(geographyValue) : ''}
            </span>
          </li>
        </ul>
      </div>
    </div>
  );
};

export default FilterPanel;
