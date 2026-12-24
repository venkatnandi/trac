import { useState, useEffect } from 'react';
import { getIndicatorData, computeStats } from '../services/dataService';

/**
 * Hook to load indicator data for a specific source and year
 * @param {string} indicator - The indicator name
 * @param {string} source - The data source (e.g., "AHS", "NFHS")
 * @param {string} year - The year (e.g., "2012-13", "2011-12")
 * @param {object} options - Options including residence ('total', 'rural', 'urban')
 * @returns {{stateMap: object, stats: object, loading: boolean, error: Error|null}}
 */
export const useIndicatorData = (indicator, source, year, { residence = 'total' } = {}) => {
  const [stateMap, setStateMap] = useState({});
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!indicator || !source || !year) {
      setStateMap({});
      setStats({});
      setLoading(false);
      return;
    }

    let mounted = true;
    setLoading(true);
    setError(null);

    getIndicatorData(indicator, source, year, { residence })
      .then(data => {
        if (mounted) {
          setStateMap(data);
          setStats(computeStats(data));
          setLoading(false);
        }
      })
      .catch(err => {
        if (mounted) {
          console.error('Error loading indicator data:', err);
          setError(err);
          setStateMap({});
          setStats({});
          setLoading(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, [indicator, source, year, residence]);

  return { stateMap, stats, loading, error };
};
