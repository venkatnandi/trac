import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ComposedChart, Scatter, Line } from 'recharts';
import { XMarkIcon, MagnifyingGlassIcon, ChevronDownIcon, ChevronRightIcon } from '@heroicons/react/24/outline';
import { dataCategories, residenceOptions } from '../../config/categories';
import { getIndicatorData, getAvailableSourceYears } from '../../services/dataService';

const categoryColorMap = {
  'bg-red-500': '#ef4444',
  'bg-pink-500': '#ec4899',
  'bg-blue-500': '#3b82f6',
  'bg-green-500': '#22c55e',
  'bg-purple-500': '#a855f7',
  'bg-orange-500': '#f97316',
  'bg-yellow-500': '#eab308',
  'bg-teal-500': '#14b8a6',
  'bg-indigo-500': '#6366f1',
  'bg-cyan-500': '#06b6d4',
  'bg-fuchsia-500': '#d946ef',
  'bg-emerald-500': '#10b981',
  'bg-amber-500': '#f59e0b',
};

const ScatterTooltip = ({ active, payload, xLabel, yLabel }) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div className="bg-white border border-gray-200 rounded-lg shadow-lg p-3 text-xs">
        <p className="font-semibold text-gray-900 mb-1">{data.state}</p>
        <p className="text-gray-600">
          <span className="font-medium">{xLabel}:</span> {data.x?.toFixed(2) ?? 'N/A'}
        </p>
        <p className="text-gray-600">
          <span className="font-medium">{yLabel}:</span> {data.y?.toFixed(2) ?? 'N/A'}
        </p>
      </div>
    );
  }
  return null;
};

const CrossAnalysis = () => {
  const [selected, setSelected] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedCategories, setExpandedCategories] = useState({});
  const [scatterXIndex, setScatterXIndex] = useState(0);
  const [scatterYIndex, setScatterYIndex] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [residence, setResidence] = useState('total');
  const [indicatorSourceMap, setIndicatorSourceMap] = useState({});

  const resolveSourceYear = useCallback(async (indicatorName) => {
    try {
      const combos = await getAvailableSourceYears(indicatorName);
      if (!combos || combos.length === 0) return null;
      const withData = combos.filter(c => c.source && c.year);
      if (withData.length === 0) return null;
      return withData[0];
    } catch {
      return null;
    }
  }, []);

  const FAILED_SENTINEL = useMemo(() => ({ failed: true }), []);

  const toggle = useCallback(async (ind, categoryId, categoryColor) => {
    setSelected(prev => {
      const exists = prev.find(s => s.name === ind);
      if (exists) return prev.filter(s => s.name !== ind);
      if (prev.length >= 5) return prev;
      return [...prev, { name: ind, categoryId, categoryColor }];
    });

    if (!indicatorSourceMap[ind]) {
      const resolved = await resolveSourceYear(ind);
      setIndicatorSourceMap(prev => ({ ...prev, [ind]: resolved || FAILED_SENTINEL }));
    }
  }, [indicatorSourceMap, resolveSourceYear, FAILED_SENTINEL]);

  const removeIndicator = useCallback((ind) => {
    setSelected(prev => {
      const newSelected = prev.filter(s => s.name !== ind);
      return newSelected;
    });
  }, []);

  const clearAll = useCallback(() => {
    setSelected([]);
    setScatterXIndex(0);
    setScatterYIndex(1);
  }, []);

  const toggleCategory = useCallback((catId) => {
    setExpandedCategories(prev => ({ ...prev, [catId]: !prev[catId] }));
  }, []);

  const crossIndicators = useMemo(() => selected.slice(0, 5), [selected]);
  const crossIndicatorNames = useMemo(() => crossIndicators.map(s => s.name), [crossIndicators]);

  // Clamp scatter indices when indicators are added/removed
  useEffect(() => {
    const maxIdx = Math.max(0, crossIndicatorNames.length - 1);
    setScatterXIndex(prev => Math.min(prev, maxIdx));
    setScatterYIndex(prev => {
      const clamped = Math.min(prev, maxIdx);
      if (crossIndicatorNames.length >= 2 && clamped === 0) return Math.min(1, maxIdx);
      return clamped;
    });
  }, [crossIndicatorNames.length]);

  // Resolve source/year for newly selected indicators
  useEffect(() => {
    let cancelled = false;
    const resolveAll = async () => {
      for (const ind of crossIndicatorNames) {
        if (!indicatorSourceMap[ind]) {
          const resolved = await resolveSourceYear(ind);
          if (cancelled) return;
          setIndicatorSourceMap(prev => ({ ...prev, [ind]: resolved || FAILED_SENTINEL }));
        }
      }
    };
    resolveAll();
    return () => { cancelled = true; };
  }, [crossIndicatorNames, indicatorSourceMap, resolveSourceYear, FAILED_SENTINEL]);

  // Resolution is complete once every selected indicator has an entry (success or failure)
  const allSourcesResolved = useMemo(() => {
    return crossIndicatorNames.length >= 2 &&
      crossIndicatorNames.every(name => indicatorSourceMap[name]);
  }, [crossIndicatorNames, indicatorSourceMap]);

  const failedIndicators = useMemo(() => {
    return crossIndicatorNames.filter(name => indicatorSourceMap[name]?.failed);
  }, [crossIndicatorNames, indicatorSourceMap]);

  const successfulIndicatorNames = useMemo(() => {
    return crossIndicatorNames.filter(name => indicatorSourceMap[name] && !indicatorSourceMap[name].failed);
  }, [crossIndicatorNames, indicatorSourceMap]);

  const crossDataKey = useMemo(() => {
    const parts = successfulIndicatorNames.map(name => {
      const info = indicatorSourceMap[name];
      return `${name}|${info.source}|${info.year}`;
    });
    return `${parts.join('||')}::${residence}`;
  }, [successfulIndicatorNames, indicatorSourceMap, residence]);

  const [crossData, setCrossData] = useState([]);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      if (!allSourcesResolved || successfulIndicatorNames.length < 2) {
        setCrossData([]);
        return;
      }

      setIsLoading(true);
      try {
        const maps = await Promise.all(
          successfulIndicatorNames.map(ind => {
            const info = indicatorSourceMap[ind];
            return getIndicatorData(ind, info.source, info.year, { residence });
          })
        );
        if (cancelled) return;

        const allStateCodes = new Set();
        maps.forEach(m => {
          if (m) Object.keys(m).forEach(code => allStateCodes.add(code));
        });

        const rows = Array.from(allStateCodes).map(stateCode => {
          let stateName = '';
          for (const m of maps) {
            if (m?.[stateCode]?.state) {
              stateName = m[stateCode].state;
              break;
            }
          }

          const row = { state: stateName, stateCode };
          successfulIndicatorNames.forEach((ind, idx) => {
            row[ind] = maps[idx]?.[stateCode]?.value ?? null;
          });
          return row;
        }).filter(row => row.state);

        setCrossData(rows);
      } catch {
        if (!cancelled) setCrossData([]);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    run();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [crossDataKey]);

  const correlationMatrix = useMemo(() => {
    if (crossData.length === 0) return [];
    const matrix = [];
    successfulIndicatorNames.forEach(a => {
      const row = [];
      successfulIndicatorNames.forEach(b => {
        if (a === b) { row.push(1); return; }
        const pairs = crossData.filter(d => d[a] != null && d[b] != null);
        const n = pairs.length || 1;
        const meanA = pairs.reduce((s, p) => s + p[a], 0) / n;
        const meanB = pairs.reduce((s, p) => s + p[b], 0) / n;
        let num = 0, da2 = 0, db2 = 0;
        pairs.forEach(p => {
          const da = p[a] - meanA, db = p[b] - meanB;
          num += da * db;
          da2 += da * da;
          db2 += db * db;
        });
        const r = num / Math.sqrt((da2 || 1) * (db2 || 1));
        row.push(Number.isFinite(r) ? Math.round(r * 100) / 100 : 0);
      });
      matrix.push(row);
    });
    return matrix;
  }, [successfulIndicatorNames, crossData]);

  const filteredCategories = useMemo(() => {
    if (!searchQuery.trim()) return dataCategories;
    const q = searchQuery.toLowerCase();
    return dataCategories.map(cat => ({
      ...cat,
      indicators: cat.indicators.filter(ind => ind.toLowerCase().includes(q))
    })).filter(cat => cat.indicators.length > 0 || cat.name.toLowerCase().includes(q));
  }, [searchQuery]);

  const getCorrelationLabel = (val) => {
    if (val >= 0.7) return { label: 'Strong +', color: 'text-green-700' };
    if (val >= 0.4) return { label: 'Moderate +', color: 'text-blue-700' };
    if (val >= 0.2) return { label: 'Weak +', color: 'text-yellow-700' };
    if (val <= -0.7) return { label: 'Strong -', color: 'text-red-700' };
    if (val <= -0.4) return { label: 'Moderate -', color: 'text-red-600' };
    if (val <= -0.2) return { label: 'Weak -', color: 'text-orange-600' };
    return { label: 'None', color: 'text-gray-500' };
  };

  const successfulIndicators = useMemo(() => {
    return crossIndicators.filter(ind => indicatorSourceMap[ind.name] && !indicatorSourceMap[ind.name].failed);
  }, [crossIndicators, indicatorSourceMap]);

  const safeXIndex = Math.min(scatterXIndex, Math.max(0, successfulIndicatorNames.length - 1));
  const safeYIndex = Math.min(scatterYIndex, Math.max(0, successfulIndicatorNames.length - 1));

  const scatterXColor = useMemo(() => {
    return categoryColorMap[successfulIndicators[safeXIndex]?.categoryColor] || '#8b5cf6';
  }, [successfulIndicators, safeXIndex]);

  const scatterYColor = useMemo(() => {
    return categoryColorMap[successfulIndicators[safeYIndex]?.categoryColor] || '#ef4444';
  }, [successfulIndicators, safeYIndex]);

  // R² (coefficient of determination) = r squared
  const rSquared = useMemo(() => {
    if (!correlationMatrix.length || safeXIndex === safeYIndex) return null;
    const r = correlationMatrix[safeXIndex]?.[safeYIndex] || 0;
    return Math.round(r * r * 1000) / 1000;
  }, [correlationMatrix, safeXIndex, safeYIndex]);

  // Compute linear regression line endpoints (y = mx + b) for the selected axis pair
  const regressionLine = useMemo(() => {
    const xName = successfulIndicatorNames[safeXIndex];
    const yName = successfulIndicatorNames[safeYIndex];
    if (!xName || !yName || xName === yName) return [];
    const pairs = crossData.filter(d => d[xName] != null && d[yName] != null);
    if (pairs.length < 2) return [];
    const n = pairs.length;
    const sumX = pairs.reduce((s, p) => s + p[xName], 0);
    const sumY = pairs.reduce((s, p) => s + p[yName], 0);
    const sumXY = pairs.reduce((s, p) => s + p[xName] * p[yName], 0);
    const sumX2 = pairs.reduce((s, p) => s + p[xName] * p[xName], 0);
    const denom = n * sumX2 - sumX * sumX;
    if (denom === 0) return [];
    const m = (n * sumXY - sumX * sumY) / denom;
    const b = (sumY - m * sumX) / n;
    const xMin = Math.min(...pairs.map(p => p[xName]));
    const xMax = Math.max(...pairs.map(p => p[xName]));
    return [
      { x: xMin, y: Math.round((m * xMin + b) * 100) / 100 },
      { x: xMax, y: Math.round((m * xMax + b) * 100) / 100 }
    ];
  }, [crossData, safeXIndex, safeYIndex, successfulIndicatorNames]);

  // Map scatter data to generic x/y keys so ComposedChart axes work for both Scatter and Line
  const scatterPoints = useMemo(() => {
    const xName = successfulIndicatorNames[safeXIndex];
    const yName = successfulIndicatorNames[safeYIndex];
    if (!xName || !yName) return [];
    const points = crossData
      .filter(d => d[xName] != null && d[yName] != null)
      .map(d => ({ ...d, x: d[xName], y: d[yName] }));

    // When multiple states share the same x/y values, keep points distinct visually.
    const groupSizes = new Map();
    points.forEach(point => {
      const key = `${point.x.toFixed(4)}|${point.y.toFixed(4)}`;
      groupSizes.set(key, (groupSizes.get(key) || 0) + 1);
    });

    const groupCounters = new Map();
    return points.map(point => {
      const key = `${point.x.toFixed(4)}|${point.y.toFixed(4)}`;
      const collisionIndex = groupCounters.get(key) || 0;
      groupCounters.set(key, collisionIndex + 1);
      return {
        ...point,
        collisionCount: groupSizes.get(key) || 1,
        collisionIndex,
      };
    });
  }, [crossData, safeXIndex, safeYIndex, successfulIndicatorNames]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Cross Analysis</h1>
        <p className="text-sm text-gray-500">Compare up to 5 indicators across categories to discover correlations and relationships between different development metrics.</p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Sidebar */}
        <div className="lg:col-span-4 xl:col-span-3">
          <div className="bg-white rounded-lg border border-gray-200 sticky top-20">
            {/* Selected Indicators */}
            <div className="p-4 border-b border-gray-100">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-gray-900">Selected ({selected.length}/5)</h2>
                {selected.length > 0 && (
                  <button onClick={clearAll} className="text-xs text-gray-500 hover:text-red-600">
                    Clear all
                  </button>
                )}
              </div>
              {selected.length === 0 ? (
                <p className="text-xs text-gray-400">Select indicators from categories below</p>
              ) : (
                <div className="space-y-1.5">
                  {selected.map((s, idx) => {
                    const sourceInfo = indicatorSourceMap[s.name];
                    return (
                      <div
                        key={s.name}
                        className="flex items-start gap-2 p-2 rounded-md bg-gray-50 group"
                      >
                        <span
                          className="w-2 h-2 rounded-full flex-shrink-0 mt-1"
                          style={{ backgroundColor: categoryColorMap[s.categoryColor] || '#6b7280' }}
                        />
                        <div className="flex-1 min-w-0">
                          <span className="text-xs text-gray-700 block truncate" title={s.name}>
                            {idx + 1}. {s.name}
                          </span>
                          {sourceInfo?.failed ? (
                            <span className="text-[10px] text-red-500">No data source found</span>
                          ) : sourceInfo ? (
                            <span className="text-[10px] text-gray-400">
                              {sourceInfo.source} {sourceInfo.year}
                            </span>
                          ) : (
                            <span className="text-[10px] text-amber-500">Resolving source...</span>
                          )}
                        </div>
                        <button
                          onClick={() => removeIndicator(s.name)}
                          className="opacity-0 group-hover:opacity-100 p-0.5 hover:bg-gray-200 rounded flex-shrink-0"
                        >
                          <XMarkIcon className="w-3.5 h-3.5 text-gray-400" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Residence Filter */}
            <div className="p-3 border-b border-gray-100">
              <h3 className="text-xs font-semibold text-gray-700 mb-2 uppercase tracking-wide">Place of Residence</h3>
              <div className="flex gap-1">
                {residenceOptions.map(option => (
                  <button
                    key={option.value}
                    onClick={() => setResidence(option.value)}
                    className={`flex-1 px-2 py-1.5 text-xs rounded-md transition-colors ${
                      residence === option.value
                        ? 'bg-trac-500 text-white font-medium'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Search */}
            <div className="p-3 border-b border-gray-100">
              <div className="relative">
                <MagnifyingGlassIcon className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search indicators..."
                  className="w-full pl-8 pr-3 py-2 text-xs border border-gray-200 rounded-md focus:ring-1 focus:ring-trac-500 focus:border-trac-500"
                />
              </div>
            </div>

            {/* Category List */}
            <div className="max-h-[50vh] overflow-y-auto scrollbar-hide">
              {filteredCategories.map(cat => {
                const isExpanded = expandedCategories[cat.id];
                const selectedCount = selected.filter(s => s.categoryId === cat.id).length;

                return (
                  <div key={cat.id} className="border-b border-gray-100 last:border-b-0">
                    <button
                      onClick={() => toggleCategory(cat.id)}
                      className="w-full flex items-center justify-between p-3 hover:bg-gray-50 text-left"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="w-6 h-6 rounded flex items-center justify-center text-white text-xs"
                          style={{ backgroundColor: categoryColorMap[cat.color] || '#6b7280' }}
                        >
                          {cat.icon}
                        </span>
                        <span className="text-sm font-medium text-gray-900">{cat.name}</span>
                        {selectedCount > 0 && (
                          <span className="px-1.5 py-0.5 bg-trac-100 text-trac-700 text-[10px] font-medium rounded-full">
                            {selectedCount}
                          </span>
                        )}
                      </div>
                      {isExpanded ? (
                        <ChevronDownIcon className="w-4 h-4 text-gray-400" />
                      ) : (
                        <ChevronRightIcon className="w-4 h-4 text-gray-400" />
                      )}
                    </button>

                    {isExpanded && (
                      <div className="px-3 pb-3 space-y-1">
                        {cat.indicators.map(ind => {
                          const isSelected = selected.some(s => s.name === ind);
                          const isDisabled = !isSelected && selected.length >= 5;

                          return (
                            <button
                              key={ind}
                              onClick={() => !isDisabled && toggle(ind, cat.id, cat.color)}
                              disabled={isDisabled}
                              className={`w-full text-left p-2 rounded-md text-xs transition-colors ${
                                isSelected
                                  ? 'bg-trac-50 border border-trac-500 text-trac-700'
                                  : isDisabled
                                  ? 'border border-gray-100 text-gray-300 cursor-not-allowed'
                                  : 'border border-gray-200 hover:border-gray-300 hover:bg-gray-50 text-gray-700'
                              }`}
                            >
                              {ind}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="lg:col-span-8 xl:col-span-9 space-y-6">
          {/* Empty State */}
          {crossIndicators.length < 2 && (
            <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
              <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
              <h3 className="text-base font-semibold text-gray-900 mb-2">Select Indicators to Compare</h3>
              <p className="text-sm text-gray-500 max-w-md mx-auto">
                Choose at least 2 indicators from the sidebar to see correlation analysis and scatter plots. You can select up to 5 indicators from any category.
              </p>
            </div>
          )}

          {/* Still resolving (at least one indicator hasn't been attempted yet) */}
          {crossIndicators.length >= 2 && !allSourcesResolved && (
            <div className="bg-white rounded-lg border border-gray-200 p-8 text-center">
              <div className="animate-spin w-8 h-8 border-2 border-trac-500 border-t-transparent rounded-full mx-auto mb-3"></div>
              <p className="text-sm text-gray-500">Resolving data sources for selected indicators...</p>
            </div>
          )}

          {/* Failed indicators warning */}
          {allSourcesResolved && failedIndicators.length > 0 && (
            <div className="bg-red-50 rounded-lg border border-red-200 p-4">
              <p className="text-sm text-red-800 font-medium mb-1">
                {failedIndicators.length === crossIndicatorNames.length
                  ? 'No data sources found for any selected indicator'
                  : `Could not resolve data source for ${failedIndicators.length} indicator${failedIndicators.length > 1 ? 's' : ''}`
                }
              </p>
              <ul className="mt-1 space-y-0.5">
                {failedIndicators.map(name => (
                  <li key={name} className="text-xs text-red-600 flex items-center gap-1">
                    <XMarkIcon className="w-3 h-3 flex-shrink-0" />
                    <span className="truncate">{name}</span>
                  </li>
                ))}
              </ul>
              {successfulIndicatorNames.length < 2 && failedIndicators.length < crossIndicatorNames.length && (
                <p className="text-xs text-red-600 mt-2">
                  At least 2 indicators with valid data sources are needed. Please select additional indicators.
                </p>
              )}
            </div>
          )}

          {isLoading && allSourcesResolved && (
            <div className="bg-white rounded-lg border border-gray-200 p-8 text-center">
              <div className="animate-spin w-8 h-8 border-2 border-trac-500 border-t-transparent rounded-full mx-auto mb-3"></div>
              <p className="text-sm text-gray-500">Loading indicator data...</p>
            </div>
          )}

          {/* No Data Warning */}
          {!isLoading && allSourcesResolved && successfulIndicatorNames.length >= 2 && crossData.length === 0 && (
            <div className="bg-amber-50 rounded-lg border border-amber-200 p-6 text-center">
              <p className="text-sm text-amber-800 font-medium mb-1">No overlapping state data found</p>
              <p className="text-xs text-amber-600">
                The selected indicators may not have data for the same states, or no data is available for the chosen residence type ({residence}).
                Try changing the residence filter or selecting different indicators.
              </p>
            </div>
          )}

          {/* Correlation Matrix */}
          {!isLoading && allSourcesResolved && successfulIndicatorNames.length >= 2 && crossData.length > 0 && (
            <>
              {/* Source Info Bar */}
              <div className="bg-blue-50 rounded-lg border border-blue-200 p-3">
                <p className="text-xs font-medium text-blue-800 mb-1">Data Sources Used</p>
                <div className="flex flex-wrap gap-2">
                  {successfulIndicators.map((ind, idx) => {
                    const info = indicatorSourceMap[ind.name];
                    return (
                      <span key={ind.name} className="inline-flex items-center gap-1 px-2 py-0.5 bg-white rounded text-[10px] text-gray-700 border border-blue-100">
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: categoryColorMap[ind.categoryColor] || '#6b7280' }}
                        />
                        <span className="font-medium">{idx + 1}.</span>
                        {info ? `${info.source} ${info.year}` : 'N/A'}
                      </span>
                    );
                  })}
                  <span className="inline-flex items-center px-2 py-0.5 bg-white rounded text-[10px] text-gray-500 border border-blue-100">
                    Residence: {residence.charAt(0).toUpperCase() + residence.slice(1)}
                  </span>
                </div>
              </div>

              <div className="bg-white rounded-lg border border-gray-200 p-5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-base font-semibold text-gray-900">Correlation Matrix</h3>
                  <span className="text-xs text-gray-500">{crossData.length} states analyzed</span>
                </div>

                <div className="overflow-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr>
                        <th className="p-2 text-left sticky left-0 bg-white z-10 min-w-[140px]">Indicator</th>
                        {successfulIndicatorNames.map((ind, idx) => (
                          <th key={ind} className="p-2 text-center min-w-[80px]" title={ind}>
                            <div className="flex items-center justify-center gap-1">
                              <span
                                className="w-2 h-2 rounded-full"
                                style={{ backgroundColor: categoryColorMap[successfulIndicators[idx]?.categoryColor] || '#6b7280' }}
                              />
                              <span className="truncate max-w-[60px]">{idx + 1}</span>
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {successfulIndicatorNames.map((rowInd, i) => (
                        <tr key={rowInd} className="border-t border-gray-100">
                          <td className="p-2 font-medium text-gray-700 sticky left-0 bg-white z-10">
                            <div className="flex items-center gap-2">
                              <span
                                className="w-2 h-2 rounded-full flex-shrink-0"
                                style={{ backgroundColor: categoryColorMap[successfulIndicators[i]?.categoryColor] || '#6b7280' }}
                              />
                              <span className="truncate" title={rowInd}>{rowInd}</span>
                            </div>
                          </td>
                          {correlationMatrix[i]?.map((val, j) => {
                            const { color } = getCorrelationLabel(val);
                            return (
                              <td key={j} className="p-1.5 text-center">
                                <div
                                  className={`inline-flex flex-col items-center px-2 py-1 rounded-md ${
                                    i === j
                                      ? 'bg-gray-50'
                                      : val >= 0.7
                                      ? 'bg-green-50'
                                      : val >= 0.4
                                      ? 'bg-blue-50'
                                      : val >= 0.2
                                      ? 'bg-yellow-50'
                                      : val <= -0.4
                                      ? 'bg-red-50'
                                      : 'bg-gray-50'
                                  }`}
                                >
                                  <span className={`font-mono text-xs font-semibold ${i === j ? 'text-gray-400' : color}`}>
                                    {val.toFixed(2)}
                                  </span>
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Legend */}
                <div className="flex flex-wrap items-center gap-4 mt-4 pt-4 border-t border-gray-100 text-xs text-gray-500">
                  <span className="font-medium">Correlation:</span>
                  <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-green-100"></span> Strong (+0.7)</span>
                  <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-blue-100"></span> Moderate (+0.4)</span>
                  <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-yellow-100"></span> Weak (+0.2)</span>
                  <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-red-100"></span> Negative (-0.4)</span>
                </div>
              </div>

              {/* Scatter Chart */}
              <div className="bg-white rounded-lg border border-gray-200 p-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                  <h3 className="text-base font-semibold text-gray-900">Scatter Plot</h3>

                  {successfulIndicatorNames.length > 2 && (
                    <div className="flex items-center gap-3 text-xs">
                      <div className="flex items-center gap-2">
                        <label className="text-gray-500">X-Axis:</label>
                        <select
                          value={safeXIndex}
                          onChange={(e) => setScatterXIndex(Number(e.target.value))}
                          className="border border-gray-200 rounded px-2 py-1 text-xs"
                        >
                          {successfulIndicatorNames.map((ind, idx) => (
                            <option key={ind} value={idx}>{idx + 1}. {ind.length > 30 ? ind.slice(0, 30) + '...' : ind}</option>
                          ))}
                        </select>
                      </div>
                      <div className="flex items-center gap-2">
                        <label className="text-gray-500">Y-Axis:</label>
                        <select
                          value={safeYIndex}
                          onChange={(e) => setScatterYIndex(Number(e.target.value))}
                          className="border border-gray-200 rounded px-2 py-1 text-xs"
                        >
                          {successfulIndicatorNames.map((ind, idx) => (
                            <option key={ind} value={idx}>{idx + 1}. {ind.length > 30 ? ind.slice(0, 30) + '...' : ind}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}
                </div>

                {/* Axis Labels */}
                <div className="mb-2 text-xs">
                  <p className="text-gray-500">
                    <span className="font-medium">X:</span> {successfulIndicatorNames[safeXIndex]}
                  </p>
                  <p className="text-gray-500">
                    <span className="font-medium">Y:</span> {successfulIndicatorNames[safeYIndex]}
                  </p>
                </div>

                <ResponsiveContainer width="100%" height={380}>
                  <ComposedChart margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis
                      type="number"
                      dataKey="x"
                      name={successfulIndicatorNames[safeXIndex]}
                      tick={{ fontSize: 10 }}
                      tickLine={{ stroke: '#d1d5db' }}
                      domain={['auto', 'auto']}
                    />
                    <YAxis
                      type="number"
                      dataKey="y"
                      name={successfulIndicatorNames[safeYIndex]}
                      tick={{ fontSize: 10 }}
                      tickLine={{ stroke: '#d1d5db' }}
                      domain={['auto', 'auto']}
                    />
                    <Tooltip content={<ScatterTooltip xLabel={successfulIndicatorNames[safeXIndex]} yLabel={successfulIndicatorNames[safeYIndex]} />} />
                    <Scatter
                      data={scatterPoints}
                      shape={(props) => {
                        const { cx, cy, payload } = props;
                        if (cx == null || cy == null) return null;

                        const collisionCount = payload?.collisionCount || 1;
                        const collisionIndex = payload?.collisionIndex || 0;
                        const needsOffset = collisionCount > 1;
                        const angle = needsOffset ? (2 * Math.PI * collisionIndex) / collisionCount : 0;
                        const spread = needsOffset ? Math.min(8, 3 + collisionCount * 0.8) : 0;
                        const baseX = cx + Math.cos(angle) * spread;
                        const baseY = cy + Math.sin(angle) * spread;

                        // Render two nearby dots so X and Y categories are visibly distinct.
                        const pairSeparation = 6;
                        const leftX = baseX - pairSeparation / 2;
                        const rightX = baseX + pairSeparation / 2;

                        return (
                          <g>
                            <circle
                              cx={leftX}
                              cy={baseY}
                              r={4.2}
                              fill={scatterXColor}
                              fillOpacity={0.78}
                              stroke="#ffffff"
                              strokeWidth={1}
                            />
                            <circle
                              cx={rightX}
                              cy={baseY}
                              r={4.2}
                              fill={scatterYColor}
                              fillOpacity={0.78}
                              stroke="#ffffff"
                              strokeWidth={1}
                            />
                          </g>
                        );
                      }}
                    />
                    {regressionLine.length === 2 && (
                      <Line
                        data={regressionLine}
                        type="linear"
                        dataKey="y"
                        stroke="#6b7280"
                        strokeWidth={1.5}
                        strokeDasharray="6 3"
                        dot={false}
                        activeDot={false}
                        legendType="none"
                        isAnimationActive={false}
                      />
                    )}
                  </ComposedChart>
                </ResponsiveContainer>

                {/* Correlation & R² for selected pair */}
                {correlationMatrix.length > 0 && safeXIndex !== safeYIndex && (
                  <div className="mt-3 pt-3 border-t border-gray-100 flex flex-wrap items-center gap-4 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="text-gray-500">Point colors:</span>
                      <span className="inline-flex items-center gap-1.5 text-gray-500">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: scatterXColor }}></span>
                        X dot
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-gray-500">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: scatterYColor }}></span>
                        Y dot
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-gray-500">r (correlation):</span>
                      <span className={`font-semibold ${getCorrelationLabel(correlationMatrix[safeXIndex]?.[safeYIndex] || 0).color}`}>
                        {correlationMatrix[safeXIndex]?.[safeYIndex]?.toFixed(3) || 'N/A'}
                      </span>
                      <span className="text-gray-400">
                        ({getCorrelationLabel(correlationMatrix[safeXIndex]?.[safeYIndex] || 0).label})
                      </span>
                    </div>
                    {rSquared !== null && (
                      <div className="flex items-center gap-2">
                        <span className="text-gray-500">R²:</span>
                        <span className="font-semibold text-indigo-700">{rSquared.toFixed(3)}</span>
                        <span className="text-gray-400">
                          ({rSquared >= 0.49 ? 'explains most variation' : rSquared >= 0.16 ? 'moderate fit' : 'weak fit'})
                        </span>
                      </div>
                    )}
                    {regressionLine.length === 2 && (
                      <div className="flex items-center gap-1.5">
                        <span className="w-6 border-t-2 border-dashed border-gray-500 inline-block"></span>
                        <span className="text-gray-400">Regression line</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Data Table */}
              <div className="bg-white rounded-lg border border-gray-200 p-5">
                <h3 className="text-base font-semibold text-gray-900 mb-4">State-wise Data</h3>
                <div className="overflow-auto max-h-[400px]">
                  <table className="w-full text-xs">
                    <thead className="sticky top-0 bg-white">
                      <tr className="border-b border-gray-200">
                        <th className="p-2 text-left font-semibold text-gray-700">State</th>
                        {successfulIndicatorNames.map((ind, idx) => (
                          <th key={ind} className="p-2 text-right font-semibold text-gray-700" title={ind}>
                            <div className="flex items-center justify-end gap-1">
                              <span
                                className="w-2 h-2 rounded-full"
                                style={{ backgroundColor: categoryColorMap[successfulIndicators[idx]?.categoryColor] || '#6b7280' }}
                              />
                              <span className="truncate max-w-[100px]">{ind}</span>
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {crossData.map((row, idx) => (
                        <tr key={row.stateCode || idx} className="border-b border-gray-50 hover:bg-gray-50">
                          <td className="p-2 font-medium text-gray-900">{row.state}</td>
                          {successfulIndicatorNames.map(ind => (
                            <td key={ind} className="p-2 text-right text-gray-600">
                              {row[ind] != null ? row[ind].toFixed(2) : '-'}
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
  );
};

export default CrossAnalysis;
