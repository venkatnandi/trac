import React, { useState, Fragment, useEffect } from 'react';
import { ChevronDownIcon, ChevronRightIcon } from '@heroicons/react/24/outline';
import { dataCategories } from '../../config/categories';
import { useCategoryIndicators, useCategoryStats } from '../../hooks/useCategoryIndicators';

const SectorSidebar = ({
  selectedIndicator,
  selectedCategory,
  onSelectIndicator,
  className = ''
}) => {
  const [expandedSectors, setExpandedSectors] = useState([]);
  const [modalCategory, setModalCategory] = useState(null);
  const { stats } = useCategoryStats();

  // Load indicators for expanded categories
  const [categoryIndicators, setCategoryIndicators] = useState({});

  // Toggle sector expansion
  const toggleSector = (categoryId) => {
    setExpandedSectors(prev =>
      prev.includes(categoryId)
        ? prev.filter(id => id !== categoryId)
        : [...prev, categoryId]
    );
  };

  // Get indicator count for a category
  const getCategoryCount = (categoryId) => {
    const stat = stats.find(s => s.categoryId === categoryId);
    return stat ? stat.count : (dataCategories.find(c => c.id === categoryId)?.indicators || []).length;
  };

  // Get indicators for a category
  const getCategoryIndicators = (categoryId) => {
    return categoryIndicators[categoryId] || (dataCategories.find(c => c.id === categoryId)?.indicators || []);
  };

  // Load indicators when a category is expanded
  useEffect(() => {
    expandedSectors.forEach(async (categoryId) => {
      setCategoryIndicators(prev => {
        if (prev[categoryId]) return prev;

        // Fetch data asynchronously
        import('../data/dataService').then(({ getIndicatorsForCategory }) => {
          getIndicatorsForCategory(categoryId).then(indicators => {
            setCategoryIndicators(current => ({ ...current, [categoryId]: indicators }));
          });
        });

        // Return a placeholder to prevent multiple fetches
        return { ...prev, [categoryId]: [] };
      });
    });
  }, [expandedSectors]);

  // Handle indicator click
  const handleIndicatorClick = (indicator, categoryId) => {
    if (onSelectIndicator) {
      onSelectIndicator({
        indicator,
        category: categoryId
      });
    }
  };

  return (
    <>
      <div className={`sector-sidebar ${className}`}>
        <div className="space-y-1">
          {dataCategories.map(category => {
            const isExpanded = expandedSectors.includes(category.id);
            const isActive = selectedCategory === category.id;

            return (
              <div key={category.id} className="border-b border-gray-200 last:border-0">
                {/* Sector Header */}
                <button
                  onClick={() => toggleSector(category.id)}
                  className={`w-full flex items-center justify-between px-4 py-3
                    hover:bg-gray-50 transition-colors text-left
                    ${isActive ? 'bg-trac-50' : ''}`}
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <span className="text-xl flex-shrink-0">
                      {category.icon}
                    </span>
                    <div className="flex-1 min-w-0">
                      <span className="font-semibold text-gray-900 text-sm uppercase tracking-wide">
                        {category.name}
                      </span>
                      <span className="ml-2 text-xs text-gray-500">
                        ({getCategoryCount(category.id)})
                      </span>
                    </div>
                  </div>
                  {isExpanded ? (
                    <ChevronDownIcon className="h-4 w-4 text-gray-400 flex-shrink-0" />
                  ) : (
                    <ChevronRightIcon className="h-4 w-4 text-gray-400 flex-shrink-0" />
                  )}
                </button>

                {/* Indicator List */}
                {isExpanded && (
                  <div className="bg-white">
                    <ul className="py-1">
                      {/* Show first 5 indicators */}
                      {getCategoryIndicators(category.id).slice(0, 5).map((indicator, idx) => {
                        const isSelected = selectedIndicator === indicator;
                        const truncated = indicator.length > 35
                          ? indicator.substring(0, 35) + '...'
                          : indicator;

                        return (
                          <li key={idx}>
                            <button
                              onClick={() => handleIndicatorClick(indicator, category.id)}
                              title={indicator}
                              className={`w-full text-left px-4 py-2 pl-12 text-sm
                                hover:bg-gray-50 transition-colors
                                ${isSelected
                                  ? 'bg-trac-50 text-trac-700 font-medium border-l-2 border-trac-500'
                                  : 'text-gray-700'
                                }`}
                            >
                              {truncated}
                            </button>
                          </li>
                        );
                      })}

                      {/* More button if >5 indicators */}
                      {getCategoryIndicators(category.id).length > 5 && (
                        <li>
                          <button
                            onClick={() => setModalCategory(category)}
                            className="w-full text-left px-4 py-2 pl-12 text-sm text-trac-600
                              hover:bg-trac-50 font-medium transition-colors flex items-center gap-2"
                          >
                            More ({getCategoryIndicators(category.id).length - 5} remaining)
                            <ChevronRightIcon className="h-3 w-3" />
                          </button>
                        </li>
                      )}
                    </ul>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Modal for all indicators */}
      {modalCategory && (
        <IndicatorModal
          category={modalCategory}
          selectedIndicator={selectedIndicator}
          onSelect={(indicator) => {
            handleIndicatorClick(indicator, modalCategory.id);
            setModalCategory(null);
          }}
          onClose={() => setModalCategory(null)}
        />
      )}
    </>
  );
};

// Modal component to show all indicators
const IndicatorModal = ({ category, selectedIndicator, onSelect, onClose }) => {
  const { indicators, loading } = useCategoryIndicators(category.id);
  const displayIndicators = indicators.length > 0 ? indicators : (category.indicators || []);

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black bg-opacity-50 transition-opacity"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="relative bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[80vh] flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
            <div className="flex items-center gap-3">
              <span className="text-2xl">{category.icon}</span>
              <div>
                <h3 className="text-lg font-semibold text-gray-900">
                  {category.name}
                </h3>
                <p className="text-sm text-gray-500">
                  {loading ? 'Loading...' : `${displayIndicators.length} indicators`}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 transition-colors"
            >
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Body - Scrollable */}
          <div className="flex-1 overflow-y-auto px-6 py-4">
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <div className="text-sm text-gray-500">Loading indicators...</div>
              </div>
            ) : (
              <ul className="space-y-1">
                {displayIndicators.map((indicator, idx) => {
                const isSelected = selectedIndicator === indicator;

                return (
                  <li key={idx}>
                    <button
                      onClick={() => onSelect(indicator)}
                      className={`w-full text-left px-4 py-3 rounded-md text-sm
                        hover:bg-gray-50 transition-colors
                        ${isSelected
                          ? 'bg-trac-50 text-trac-700 font-medium border-l-4 border-trac-500'
                          : 'text-gray-700'
                        }`}
                    >
                      {indicator}
                    </button>
                  </li>
                );
              })}
              </ul>
            )}
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-gray-200 bg-gray-50">
            <button
              onClick={onClose}
              className="w-full sm:w-auto px-4 py-2 bg-gray-600 text-white rounded-md
                hover:bg-gray-700 transition-colors text-sm font-medium"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SectorSidebar;
