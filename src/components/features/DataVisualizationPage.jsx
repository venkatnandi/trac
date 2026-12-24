import React, { useState, useEffect } from 'react';
import SectorSidebar from '../common/SectorSidebar';
import FilterPanel from '../common/FilterPanel';
import InteractiveMap from './InteractiveMap';
import CompareView from './CompareView';
import TrendView from './TrendView';
import DataTable from './DataTable';
import { useIndicatorData } from '../../hooks/useIndicatorData';

const DataVisualizationPage = ({
  initialCategory = null,
  initialIndicator = null,
  onBack
}) => {
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [selectedIndicator, setSelectedIndicator] = useState(initialIndicator);
  const [activeView, setActiveView] = useState('map'); // 'map' | 'compare' | 'trend' | 'table'
  const [filters, setFilters] = useState({
    geography: 'india',
    residence: 'total',
    source: 'AHS',
    sourceYear: '2012-13'
  });
  const [showLeftPanel, setShowLeftPanel] = useState(true);
  const [showRightPanel, setShowRightPanel] = useState(true);
  const [selectedGeography, setSelectedGeography] = useState('India');
  const [geographyValue, setGeographyValue] = useState(null);

  // Load indicator data with source and year
  const { stateMap, stats } = useIndicatorData(
    selectedIndicator,
    filters.source,
    filters.sourceYear,
    { residence: filters.residence }
  );

  // Update when props change
  useEffect(() => {
    if (initialCategory) setSelectedCategory(initialCategory);
    if (initialIndicator) setSelectedIndicator(initialIndicator);
  }, [initialCategory, initialIndicator]);

  // Handle indicator selection from sidebar or search
  const handleIndicatorSelect = ({ indicator, category }) => {
    setSelectedIndicator(indicator);
    setSelectedCategory(category);
  };

  // Handle filters change
  const handleFiltersChange = (newFilters) => {
    setFilters(newFilters);
  };

  // Handle state selection from map
  const handleStateSelect = (stateName, stateData) => {
    setSelectedGeography(stateName || 'India');
    // Extract value from stateData - it could be nested in .value property or direct
    const value = stateData?.value !== undefined ? stateData.value : stateData;
    setGeographyValue(Number.isFinite(value) ? value : null);
  };

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Left Panel - Sector Sidebar */}
      <aside
        className={`${
          showLeftPanel ? 'w-80' : 'w-0'
        } transition-all duration-300 overflow-hidden bg-white border-r border-gray-200 flex flex-col`}
      >
        <div className="p-4 border-b border-gray-200 flex items-center justify-between">
          <h2 className="font-semibold text-gray-900">Sectors & Indicators</h2>
          <button
            onClick={() => setShowLeftPanel(false)}
            className="p-1 hover:bg-gray-100 rounded transition-colors lg:hidden"
            title="Hide sidebar"
          >
            <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          <SectorSidebar
            selectedIndicator={selectedIndicator}
            selectedCategory={selectedCategory}
           onSelectIndicator={handleIndicatorSelect}
          />
        </div>
      </aside>

      {/* Center Panel - Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Indicator Header */}
        {selectedIndicator && (
          <div className="bg-white border-b border-gray-200 px-6 py-4">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  {onBack && (
                    <button
                      onClick={onBack}
                      className="p-1.5 hover:bg-gray-100 rounded transition-colors"
                      title="Back to categories"
                    >
                      <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                      </svg>
                    </button>
                  )}
                  <h2 className="text-lg font-semibold text-gray-900">
                    {selectedIndicator}
                  </h2>
                </div>
                <div className="flex items-center gap-4 text-sm text-gray-500">
                  <span>Geography: <span className="font-medium capitalize">{filters.geography}</span></span>
                  <span>•</span>
                  <span>Residence: <span className="font-medium capitalize">{filters.residence}</span></span>
                  <span>•</span>
                  <span>Source: <span className="font-medium">{filters.source} {filters.sourceYear}</span></span>
                </div>
              </div>

              {/* Panel toggles for mobile */}
              <div className="flex items-center gap-2">
                {!showLeftPanel && (
                  <button
                    onClick={() => setShowLeftPanel(true)}
                    className="lg:hidden p-2 hover:bg-gray-100 rounded transition-colors"
                    title="Show sidebar"
                  >
                    <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                    </svg>
                  </button>
                )}
                {!showRightPanel && (
                  <button
                    onClick={() => setShowRightPanel(true)}
                    className="lg:hidden p-2 hover:bg-gray-100 rounded transition-colors"
                    title="Show filters"
                  >
                    <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
                    </svg>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* View Tabs */}
        {selectedIndicator && (
          <div className="bg-white border-b border-gray-200 px-6">
            <div className="flex items-center gap-1">
              {[
                { value: 'map', label: 'Map', icon: '🗺️' },
                { value: 'compare', label: 'Compare', icon: '📊' },
                { value: 'trend', label: 'Trend', icon: '📈' },
                { value: 'table', label: 'Table', icon: '📋' }
              ].map(tab => (
                <button
                  key={tab.value}
                  onClick={() => setActiveView(tab.value)}
                  className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                    activeView === tab.value
                      ? 'border-trac-500 text-trac-700 bg-trac-50'
                      : 'border-transparent text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                  }`}
                >
                  <span className="mr-2">{tab.icon}</span>
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Visualization Area */}
        <div className="flex-1 overflow-y-auto">
          {!selectedIndicator ? (
            <div className="flex items-center justify-center h-full p-8">
              <div className="text-center max-w-md">
                <svg className="w-16 h-16 text-gray-300 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">
                  Select an Indicator
                </h3>
                <p className="text-sm text-gray-600">
                  Choose an indicator from the left panel or use the search bar above to get started.
                </p>
              </div>
            </div>
          ) : (
            <div className="p-6">
              {activeView === 'map' && (
                <InteractiveMap
                  indicator={selectedIndicator}
                  indicatorData={stateMap}
                  nationalStats={stats}
                  geography={filters.geography}
                  residence={filters.residence}
                  source={filters.source}
                  sourceYear={filters.sourceYear}
                  onStateClick={handleStateSelect}
                />
              )}

              {activeView === 'compare' && (
                <CompareView
                  indicator={selectedIndicator}
                  residence={filters.residence}
                  source={filters.source}
                  sourceYear={filters.sourceYear}
                />
              )}

              {activeView === 'trend' && (
                <TrendView
                  indicator={selectedIndicator}
                  geography={filters.geography}
                  residence={filters.residence}
                />
              )}

              {activeView === 'table' && (
                <DataTable
                  indicator={selectedIndicator}
                  indicatorData={stateMap}
                  onExport={() => {}}
                />
              )}
            </div>
          )}
        </div>
      </main>

      {/* Right Panel - Filters */}
      <aside
        className={`${
          showRightPanel ? 'w-72' : 'w-0'
        } transition-all duration-300 overflow-hidden bg-white border-l border-gray-200 flex flex-col`}
      >
        <div className="p-4 border-b border-gray-200 flex items-center justify-between">
          <h2 className="font-semibold text-gray-900">Filters</h2>
          <button
            onClick={() => setShowRightPanel(false)}
            className="p-1 hover:bg-gray-100 rounded transition-colors lg:hidden"
            title="Hide filters"
          >
            <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          <FilterPanel
            currentFilters={filters}
            selectedIndicator={selectedIndicator}
            selectedGeography={selectedGeography}
            geographyValue={geographyValue}
            onFiltersChange={handleFiltersChange}
          />
        </div>
      </aside>
    </div>
  );
};

export default DataVisualizationPage;
