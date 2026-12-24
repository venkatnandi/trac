import { useState, useEffect } from 'react';
import { getIndicatorsForCategory } from '../services/dataService';

/**
 * Hook to get sample indicators (first 5) for a category to show in category cards
 * @param {string} categoryId - The category ID
 * @returns {{samples: string[], loading: boolean}}
 */
export const useCategorySamples = (categoryId) => {
  const [samples, setSamples] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!categoryId) {
      setSamples([]);
      setLoading(false);
      return;
    }

    let mounted = true;
    setLoading(true);

    getIndicatorsForCategory(categoryId)
      .then(indicators => {
        if (mounted) {
          // Get first 5 indicators as samples
          setSamples(indicators.slice(0, 5));
          setLoading(false);
        }
      })
      .catch(err => {
        console.error('Error loading category samples:', err);
        if (mounted) {
          setSamples([]);
          setLoading(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, [categoryId]);

  return { samples, loading };
};
