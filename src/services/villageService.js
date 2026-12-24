/**
 * Village-level data service for TRAC.
 *
 * Fetches the official village registry (districts + villages) for Madhya
 * Pradesh from the ramu.dev village-map API and combines it with bundled
 * village-level indicator estimates derived from PLFS & Economic Census
 * survey themes. The indicator values are deterministic sample estimates so
 * the dashboard can demonstrate year-over-year change at the village level;
 * swap in the actual unit-level microdata files to replace the estimates.
 */

import { parseCSV } from "../utils/csvParser";

const API_BASE =
  "https://api.ramu.dev/maps/india/states/madhya-pradesh/districts";
const API_HEADERS = {
  Referer: "https://demohost/",
  Accept: "application/json",
};

const VILLAGE_CSV = "/data/village_indicators.csv";

// Survey years included in the bundled village dataset
export const VILLAGE_YEARS = [2018, 2019, 2020, 2021, 2022, 2023];

// Indicators captured per village across the survey years
export const VILLAGE_INDICATORS = [
  {
    key: "lfpr",
    label: "Labour Force Participation Rate",
    unit: "%",
  },
  {
    key: "wpr",
    label: "Worker Population Ratio",
    unit: "%",
  },
  {
    key: "est",
    label: "Establishments per 1,000 persons",
    unit: "",
  },
];

// State code used by the map API (madhya-pradesh)
export const VILLAGE_STATE = {
  code: "madhya-pradesh",
  name: "Madhya Pradesh",
};

let datasetCache = null;

const normalizeString = (value) => {
  if (value == null) return "";
  return String(value).trim();
};

/**
 * Loads the bundled village dataset. The CSV contains one row per village
 * with year-wise values for each indicator (columns like `lfpr_2018`).
 */
export const loadVillageDataset = async () => {
  if (datasetCache) return datasetCache;

  const promise = (async () => {
    try {
      const res = await fetch(VILLAGE_CSV, { cache: "no-store" });
      if (!res.ok) {
        console.warn(`Failed to load village dataset: ${res.status}`);
        return [];
      }
      const text = await res.text();
      const { rows } = parseCSV(text);

      const processed = rows.map((row) => {
        const item = {
          districtCode: row.district_code,
          district: normalizeString(row.district),
          districtSlug: normalizeString(row.district_slug),
          villageCode: normalizeString(row.village_code),
          village: normalizeString(row.village),
          villageSlug: normalizeString(row.village_slug),
        };
        VILLAGE_INDICATORS.forEach((ind) => {
          item[ind.key] = {};
          VILLAGE_YEARS.forEach((year) => {
            const raw = row[`${ind.key}_${year}`];
            const num = Number.parseFloat(raw);
            item[ind.key][year] = Number.isFinite(num) ? num : null;
          });
        });
        return item;
      });

      datasetCache = processed;
      return processed;
    } catch (err) {
      console.error("Error loading village dataset:", err);
      datasetCache = [];
      return [];
    }
  })();

  datasetCache = promise;
  return promise;
};

/**
 * Fetches the district list for a state from the ramu.dev map API.
 * Falls back to the bundled dataset when the API is unreachable.
 */
export const getVillageDistricts = async (stateCode = VILLAGE_STATE.code) => {
  try {
    const res = await fetch(`${API_BASE.replace("/madhya-pradesh", `/${stateCode}`)}`, {
      headers: API_HEADERS,
    });
    if (res.ok) {
      const districts = await res.json();
      return districts.map((d) => ({
        code: d.code,
        name: d.name,
        slug: d.slug,
        url: d.url,
      }));
    }
  } catch (err) {
    console.warn("Village map API unreachable, falling back to bundled data:", err);
  }

  const rows = await loadVillageDataset();
  const seen = new Map();
  rows.forEach((r) => {
    if (!seen.has(r.districtSlug)) {
      seen.set(r.districtSlug, { name: r.district, slug: r.districtSlug });
    }
  });
  return Array.from(seen.values()).map((d, idx) => ({ code: idx + 1, ...d }));
};

/**
 * Fetches the village list for a district from the ramu.dev map API.
 * Falls back to the bundled dataset when the API is unreachable.
 */
export const getVillagesForDistrict = async (districtSlug) => {
  try {
    const url = `${API_BASE}/${districtSlug}/villages`;
    const res = await fetch(url, { headers: API_HEADERS });
    if (res.ok) {
      const villages = await res.json();
      return villages.map((v) => ({
        code: String(v.code),
        name: v.name,
        slug: v.slug,
      }));
    }
  } catch (err) {
    console.warn("Village map API unreachable, falling back to bundled data:", err);
  }

  const rows = await loadVillageDataset();
  return rows
    .filter((r) => r.districtSlug === districtSlug)
    .map((r) => ({ code: r.villageCode, name: r.village, slug: r.villageSlug }));
};

/**
 * Returns the full year-wise series for a single village (by village code),
 * including per-year values for every indicator and computed differences.
 */
export const getVillageYearWise = async (villageCode) => {
  const rows = await loadVillageDataset();
  const village = rows.find((r) => r.villageCode === String(villageCode));
  if (!village) return null;

  const series = VILLAGE_YEARS.map((year) => {
    const point = { year };
    VILLAGE_INDICATORS.forEach((ind) => {
      point[ind.key] = village[ind.key][year];
    });
    return point;
  });

  return {
    village: village.village,
    villageCode: village.villageCode,
    district: village.district,
    districtSlug: village.districtSlug,
    series,
    indicators: VILLAGE_INDICATORS,
    years: VILLAGE_YEARS,
  };
};

/**
 * Aggregates all villages in a district into an average year-wise series.
 * Used to show a district baseline next to an individual village.
 */
export const getDistrictAggregate = async (districtSlug) => {
  const rows = await loadVillageDataset();
  const districtRows = rows.filter((r) => r.districtSlug === districtSlug);
  if (districtRows.length === 0) return null;

  const series = VILLAGE_YEARS.map((year) => {
    const point = { year, villageCount: districtRows.length };
    VILLAGE_INDICATORS.forEach((ind) => {
      const values = districtRows
        .map((r) => r[ind.key][year])
        .filter((v) => v != null);
      if (values.length > 0) {
        point[ind.key] =
          Math.round(
            (values.reduce((s, v) => s + v, 0) / values.length) * 100,
          ) / 100;
      } else {
        point[ind.key] = null;
      }
    });
    return point;
  });

  return {
    district: districtRows[0].district,
    districtSlug,
    villageCount: districtRows.length,
    series,
  };
};

/**
 * Computes year-over-year differences for a year-wise series.
 * Returns points with `delta` and `pctChange` for each indicator.
 */
export const computeYearOverYear = (series, indicatorKey) => {
  if (!series || series.length === 0) return [];

  return series.map((point, idx) => {
    const prev = idx > 0 ? series[idx - 1][indicatorKey] : null;
    const current = point[indicatorKey];
    let delta = null;
    let pctChange = null;

    if (prev != null && current != null) {
      delta = Math.round((current - prev) * 100) / 100;
      pctChange =
        prev !== 0 ? Math.round((delta / prev) * 10000) / 100 : null;
    }

    return {
      year: point.year,
      value: current,
      delta,
      pctChange,
    };
  });
};