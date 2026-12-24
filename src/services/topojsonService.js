import { feature as topoFeature } from "topojson-client";
import { shapeNameToStateCode } from "../config/stateMapping";

const topoCache = new Map(); // url -> Promise<any>
const indiaStateIdCache = new Map(); // stateCode -> STATE_CODE (string)

// These geographies are present in app filters but not always as independent
// features in legacy india.topo.json. Try nearest available boundaries.
const districtLookupAliases = {
  ladakh: ["jammu-kashmir"],
  "dadra-nagar-haveli-daman-diu": ["dadra-nagar-haveli", "daman-diu"],
};

const normalizeString = (value) => {
  if (value == null) return "";
  return String(value)
    .replace(/^\uFEFF/, "")
    .trim();
};

const normalizeStateName = (name) => {
  return normalizeString(name).replace(/&/g, "and").replace(/\s+/g, " ").trim();
};

const stateNameToCode = (name) => {
  const raw = normalizeString(name);
  const norm = normalizeStateName(raw);

  if (shapeNameToStateCode[raw]) return shapeNameToStateCode[raw];
  if (shapeNameToStateCode[norm]) return shapeNameToStateCode[norm];

  const alt = norm.replace(/\./g, "").replace(/\s+/g, " ").trim();
  if (shapeNameToStateCode[alt]) return shapeNameToStateCode[alt];

  return alt
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .trim();
};

const fetchTopo = async (url) => {
  if (topoCache.has(url)) return topoCache.get(url);

  const promise = fetch(url)
    .then((r) => {
      if (!r.ok) throw new Error(`Failed to fetch ${url}: ${r.status}`);
      return r.json();
    })
    .catch((err) => {
      // Clear the cache on failure so subsequent calls can retry
      topoCache.delete(url);
      throw err;
    });

  topoCache.set(url, promise);
  return promise;
};

const topoToGeoJson = (topo) => {
  const objects = topo?.objects || {};
  const keys = Object.keys(objects);
  if (keys.length === 0) return { type: "FeatureCollection", features: [] };

  // The legacy files contain a single object, but this handles multiple.
  const collections = keys.map((key) => topoFeature(topo, objects[key]));
  const features = collections.flatMap((c) => c?.features || []);
  return { type: "FeatureCollection", features };
};

export const getIndiaTopoGeoJSON = async () => {
  const topo = await fetchTopo("/topojson/india.topo.json");
  const geo = topoToGeoJson(topo);

  // Build stateCode -> STATE_CODE map
  for (const f of geo.features || []) {
    const name = f?.properties?.ST_NM;
    const id = normalizeString(f?.properties?.STATE_CODE);
    const stateCode = stateNameToCode(name);
    if (stateCode && id && !indiaStateIdCache.has(stateCode)) {
      indiaStateIdCache.set(stateCode, id);
    }
  }

  return geo;
};

export const getStateNumericId = async (stateCode) => {
  const raw = normalizeString(stateCode);
  if (!raw) return null;

  // Accept either internal state codes (slugs) or display names.
  const normalized = stateNameToCode(raw);

  if (indiaStateIdCache.has(raw)) return indiaStateIdCache.get(raw);
  if (normalized && indiaStateIdCache.has(normalized))
    return indiaStateIdCache.get(normalized);

  await getIndiaTopoGeoJSON();

  const directId =
    indiaStateIdCache.get(raw) ||
    (normalized ? indiaStateIdCache.get(normalized) : null) ||
    null;

  if (directId) return directId;

  const aliasCandidates = [
    ...(districtLookupAliases[raw] || []),
    ...(normalized && districtLookupAliases[normalized]
      ? districtLookupAliases[normalized]
      : []),
  ];

  for (const alias of aliasCandidates) {
    const aliasId = indiaStateIdCache.get(alias);
    if (aliasId) return aliasId;
  }

  return null;
};

export const getDistrictTopoGeoJSONForState = async (stateCode) => {
  const id = await getStateNumericId(stateCode);
  if (!id) return null;
  // Strip leading zeros from state ID since files are named without them (e.g., 8.state.topojson not 08.state.topojson)
  const numericId = parseInt(id, 10);
  if (isNaN(numericId)) return null;
  const topo = await fetchTopo(`/topojson/${numericId}.state.topojson`);
  return topoToGeoJson(topo);
};

export const normalizeDistrictName = (name) => {
  // Keep slug format consistent with dataService district keys so map joins succeed
  return normalizeString(name)
    .toLowerCase()
    .replace(/\([^)]*\)/g, "") // drop bracketed suffixes
    .replace(/\bdistrict\b/g, "") // drop explicit district suffix
    .replace(/\bdist\.?\b/g, "")
    .replace(/^the\s+/g, "")
    .replace(/[^a-z0-9\s-]/g, " ") // keep hyphens if present
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .trim();
};
