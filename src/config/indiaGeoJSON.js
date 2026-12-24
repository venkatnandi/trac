import { processGeoJSONFeature } from "./stateMapping.js";

let cachedIndiaStatesGeoJSON = null;
let cachedPromise = null;

export const getIndiaStatesGeoJSON = async () => {
  if (cachedIndiaStatesGeoJSON) return cachedIndiaStatesGeoJSON;
  if (cachedPromise) return cachedPromise;

  cachedPromise = (async () => {
    try {
      const res = await fetch("/geo/indiaStates.geojson");
      if (!res.ok) throw new Error(`Failed to load GeoJSON: ${res.status}`);
      const rawGeoJSON = await res.json();
      const processedFeatures = (rawGeoJSON.features || []).map(
        processGeoJSONFeature,
      );
      cachedIndiaStatesGeoJSON = {
        type: "FeatureCollection",
        features: processedFeatures,
      };
      return cachedIndiaStatesGeoJSON;
    } catch (error) {
      // Clear the cached promise on failure so subsequent calls can retry
      cachedPromise = null;
      console.error("Error loading GeoJSON:", error);
      throw error;
    }
  })();

  return cachedPromise;
};

// Backward compatibility: callers should migrate to getIndiaStatesGeoJSON.
export const indiaStatesGeoJSON = null;
export default indiaStatesGeoJSON;
