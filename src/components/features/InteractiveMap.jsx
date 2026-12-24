import React, {
  useMemo,
  useState,
  useCallback,
  useEffect,
  useRef,
} from "react";
import { MapContainer, TileLayer, GeoJSON } from "react-leaflet";
import L from "leaflet";
import { XMarkIcon } from "@heroicons/react/24/outline";
import { getIndiaStatesGeoJSON } from "../../config/indiaGeoJSON";
import { stateInfo } from "../../config/stateInfo";
import {
  getDistrictTopoGeoJSONForState,
  normalizeDistrictName,
} from "../../services/topojsonService";
import "leaflet/dist/leaflet.css";

// Fix for Leaflet default marker icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: require("leaflet/dist/images/marker-icon-2x.png"),
  iconUrl: require("leaflet/dist/images/marker-icon.png"),
  shadowUrl: require("leaflet/dist/images/marker-shadow.png"),
});

// Category-based color scales (light -> dark) - moved outside component for performance
const categoryColorScales = {
  red: [
    "#fee2e2",
    "#fecaca",
    "#fca5a5",
    "#f87171",
    "#ef4444",
    "#dc2626",
    "#b91c1c",
  ],
  pink: [
    "#fce7f3",
    "#fbcfe8",
    "#f9a8d4",
    "#f472b6",
    "#ec4899",
    "#db2777",
    "#be185d",
  ],
  blue: [
    "#dbeafe",
    "#bfdbfe",
    "#93c5fd",
    "#60a5fa",
    "#3b82f6",
    "#2563eb",
    "#1d4ed8",
  ],
  green: [
    "#dcfce7",
    "#bbf7d0",
    "#86efac",
    "#4ade80",
    "#22c55e",
    "#16a34a",
    "#15803d",
  ],
  purple: [
    "#f3e8ff",
    "#e9d5ff",
    "#d8b4fe",
    "#c084fc",
    "#a855f7",
    "#9333ea",
    "#7e22ce",
  ],
  orange: [
    "#ffedd5",
    "#fed7aa",
    "#fdba74",
    "#fb923c",
    "#f97316",
    "#ea580c",
    "#c2410c",
  ],
  yellow: [
    "#fef9c3",
    "#fef08a",
    "#fde047",
    "#facc15",
    "#eab308",
    "#ca8a04",
    "#a16207",
  ],
  teal: [
    "#ccfbf1",
    "#99f6e4",
    "#5eead4",
    "#2dd4bf",
    "#14b8a6",
    "#0d9488",
    "#0f766e",
  ],
  indigo: [
    "#e0e7ff",
    "#c7d2fe",
    "#a5b4fc",
    "#818cf8",
    "#6366f1",
    "#4f46e5",
    "#4338ca",
  ],
  cyan: [
    "#cffafe",
    "#a5f3fc",
    "#67e8f9",
    "#22d3ee",
    "#06b6d4",
    "#0891b2",
    "#155e75",
  ],
  amber: [
    "#fef3c7",
    "#fde68a",
    "#fcd34d",
    "#fbbf24",
    "#f59e0b",
    "#d97706",
    "#b45309",
  ],
  fuchsia: [
    "#fae8ff",
    "#f5d0fe",
    "#f0abfc",
    "#e879f9",
    "#d946ef",
    "#c026d3",
    "#a21caf",
  ],
  emerald: [
    "#d1fae5",
    "#a7f3d0",
    "#6ee7b7",
    "#34d399",
    "#10b981",
    "#059669",
    "#047857",
  ],
};

const InteractiveMap = ({
  indicator,
  onStateClick,
  indicatorData,
  nationalStats,
  residence = "total",
  geography = "india",
  categoryColor = "red", // Default to red, will be passed from parent
}) => {
  const [selectedState, setSelectedState] = useState(null);
  const [mapLayer, setMapLayer] = useState("plain");
  const [geoJson, setGeoJson] = useState(null);
  const [geoError, setGeoError] = useState(null);
  const [boundaryLevel, setBoundaryLevel] = useState("state");
  const [mapReady, setMapReady] = useState(false);
  const [geoJsonRenderKey, setGeoJsonRenderKey] = useState(0);
  const [mapBounds, setMapBounds] = useState(
    L.latLngBounds([
      [6, 68],
      [37, 98],
    ]),
  );

  const mapRef = useRef(null);
  // Refs so Leaflet event handlers always read the latest data without needing to remount
  const indicatorDataRef = useRef(indicatorData);
  const getColorRef = useRef(null); // synced after getColor is defined
  const getFeatureStyleRef = useRef(null); // synced after getFeatureStyle is defined
  useEffect(() => {
    indicatorDataRef.current = indicatorData;
  }, [indicatorData]);

  // Force GeoJSON remount when data-driven tooltip inputs change so onEachFeature rebinds with fresh values.
  useEffect(() => {
    setGeoJsonRenderKey((k) => k + 1);
  }, [indicatorData, nationalStats, indicator, residence]);

  useEffect(() => {
    let cancelled = false;
    setGeoError(null);
    setGeoJson(null);
    setSelectedState(null);
    setMapReady(false);
    // Defer heavy JSON parse/processing to let the UI paint first.
    const schedule = (cb) => {
      if (typeof window !== "undefined" && "requestIdleCallback" in window) {
        return window.requestIdleCallback(cb, { timeout: 1500 });
      }
      return window.setTimeout(cb, 0);
    };

    const id = schedule(async () => {
      try {
        if (geography && geography !== "india") {
          const loaded = await getDistrictTopoGeoJSONForState(geography);
          if (cancelled) return;
          if (!loaded) {
            setGeoError("District boundaries not available for this state.");
            setGeoJson(null);
            setBoundaryLevel("district");
            return;
          }
          setGeoJson(loaded);
          setBoundaryLevel("district");

          try {
            const bounds = L.geoJSON(loaded).getBounds();
            setMapBounds(
              bounds && bounds.isValid()
                ? bounds
                : L.latLngBounds([
                    [6, 68],
                    [37, 98],
                  ]),
            );
          } catch {
            setMapBounds(
              L.latLngBounds([
                [6, 68],
                [37, 98],
              ]),
            );
          }
          return;
        }

        const loaded = await getIndiaStatesGeoJSON();
        if (cancelled) return;
        setGeoJson(loaded);
        setBoundaryLevel("state");

        try {
          const bounds = L.geoJSON(loaded).getBounds();
          setMapBounds(
            bounds && bounds.isValid()
              ? bounds
              : L.latLngBounds([
                  [6, 68],
                  [37, 98],
                ]),
          );
        } catch {
          setMapBounds(
            L.latLngBounds([
              [6, 68],
              [37, 98],
            ]),
          );
        }
      } catch (e) {
        if (cancelled) return;
        setGeoError("Map boundaries failed to load.");
      }
    });

    return () => {
      cancelled = true;
      if (typeof window !== "undefined" && "cancelIdleCallback" in window) {
        window.cancelIdleCallback(id);
      } else {
        window.clearTimeout(id);
      }
    };
  }, [geography]);
  // Compute quantile breaks for legend/color scale
  const quantileBreaks = useMemo(() => {
    if (!indicatorData) return [];
    const values = (
      boundaryLevel === "district"
        ? Object.values(indicatorData).map((d) =>
            typeof d === "object" && d !== null
              ? d.value
              : typeof d === "number"
                ? d
                : null,
          )
        : Object.values(indicatorData).map((d) => d?.value)
    )
      .filter((v) => typeof v === "number" && Number.isFinite(v))
      .sort((a, b) => a - b);
    if (values.length < 7)
      return [nationalStats?.min, nationalStats?.max].filter((v) => v != null);
    const q = (p) =>
      values[
        Math.min(
          values.length - 1,
          Math.max(0, Math.floor(p * (values.length - 1))),
        )
      ];
    return [q(0.0), q(0.15), q(0.3), q(0.45), q(0.6), q(0.75), q(0.9), q(1.0)];
  }, [indicatorData, nationalStats, boundaryLevel]);

  // Fit and constrain map (refit on resize to keep bounds nicely framed)
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || !mapBounds) return;

    const fit = () => {
      try {
        const container = map.getContainer();
        if (!container) return;

        const w = container.clientWidth;

        // Use tighter padding for better fit
        const padding = w < 640 ? [15, 15] : [25, 25];

        // Fit bounds with animation disabled for instant response
        map.fitBounds(mapBounds, {
          padding,
          animate: false,
          maxZoom: geography === "india" ? 5.5 : 8,
        });

        // Set max bounds to prevent panning outside the area
        map.setMaxBounds(mapBounds.pad(0.2));

        // Set min zoom to prevent zooming out too much
        map.setMinZoom(geography === "india" ? 4 : 6);
      } catch (e) {
        // Silently handle any map errors
      }
    };

    // Initial fit with a slight delay to ensure layout is complete
    const t = setTimeout(fit, 100);
    window.addEventListener("resize", fit);
    return () => {
      clearTimeout(t);
      window.removeEventListener("resize", fit);
    };
  }, [mapReady, mapBounds, geography]);

  // Get all valid states for highlighting
  const highlightedStateCodes = useMemo(() => {
    if (!indicatorData || boundaryLevel === "district") return new Set();
    return new Set(
      Object.values(indicatorData)
        .filter(
          (state) =>
            typeof state.value === "number" && Number.isFinite(state.value),
        )
        .map((s) => s.stateCode),
    );
  }, [indicatorData, boundaryLevel]);

  const colorScale = useMemo(
    () => categoryColorScales[categoryColor] || categoryColorScales.blue,
    [categoryColor],
  );
  const getColor = useCallback(
    (value) => {
      if (value == null || quantileBreaks.length < 2) return "#e5e7eb";
      for (let i = 0; i < colorScale.length; i++) {
        const low = quantileBreaks[i];
        const high = quantileBreaks[i + 1];
        if (high == null) return colorScale[colorScale.length - 1];
        if (value >= low && value <= high) return colorScale[i];
      }
      return colorScale[colorScale.length - 1];
    },
    [quantileBreaks, colorScale],
  );
  // Keep ref in sync so stale Leaflet closures always call the latest getColor
  useEffect(() => {
    getColorRef.current = getColor;
  }, [getColor]);

  const getFeatureStyle = useCallback(
    (feature) => {
      const isDistrict = boundaryLevel === "district";
      const key = isDistrict
        ? normalizeDistrictName(feature?.properties?.Dist_Name)
        : feature?.properties?.stateCode;

      const districtEntry = isDistrict ? indicatorData?.[key] : null;
      const value = isDistrict
        ? typeof districtEntry === "object" && districtEntry !== null
          ? (districtEntry.value ?? null)
          : typeof districtEntry === "number"
            ? districtEntry
            : null
        : typeof indicatorData?.[key] === "object" && indicatorData?.[key] !== null
          ? (indicatorData?.[key]?.value ?? null)
          : typeof indicatorData?.[key] === "number"
            ? indicatorData?.[key]
            : null;

      const isSelected = isDistrict
        ? selectedState?.districtKey === key
        : selectedState?.stateCode === key;

      const isHighlighted = isDistrict ? true : highlightedStateCodes.has(key);

      return {
        fillColor: getColor(value),
        weight: isSelected ? 3 : 1.25,
        opacity: isHighlighted ? 1 : 0.75,
        color: isSelected ? "#0ea5e9" : "#111827", // black border for better separation
        dashArray: isSelected ? "0" : "",
        fillOpacity: isHighlighted ? 0.9 : 0.6,
      };
    },
    [
      indicatorData,
      selectedState,
      highlightedStateCodes,
      getColor,
      boundaryLevel,
    ],
  );
  // Keep ref in sync so stale Leaflet mouseout closures always use latest style function
  useEffect(() => {
    getFeatureStyleRef.current = getFeatureStyle;
  }, [getFeatureStyle]);

  // Enhanced event handlers
  const onEachFeature = useCallback(
    (feature, layer) => {
      const isDistrict = boundaryLevel === "district";
      const stateCode = feature.properties.stateCode;
      const districtName = feature?.properties?.Dist_Name;
      const districtKey = normalizeDistrictName(districtName);

      const rawDistrictEntry = isDistrict ? indicatorData?.[districtKey] : null;
      const districtValue = isDistrict
        ? typeof rawDistrictEntry === "object" && rawDistrictEntry !== null
          ? (rawDistrictEntry.value ?? null)
          : typeof rawDistrictEntry === "number"
            ? rawDistrictEntry
            : null
        : null;
      const stateDataItem = isDistrict
        ? { district: districtName, districtKey, value: districtValue }
        : indicatorData?.[stateCode];

      const stateName = isDistrict ? districtName : feature.properties.name;
      const population = isDistrict ? 0 : stateInfo[stateCode]?.population || 0;

      // Enhanced tooltip with more data
      const value =
        typeof stateDataItem === "object" && stateDataItem !== null
          ? (stateDataItem.value ?? null)
          : typeof stateDataItem === "number"
            ? stateDataItem
            : null;
      const avgValue = nationalStats?.average ?? null;
      const isAboveAvg =
        avgValue !== null && typeof value === "number" && value > avgValue;
      const isBelowAvg =
        avgValue !== null && typeof value === "number" && value < avgValue;

      layer.bindTooltip(
        `<div class="tooltip-content">
          <div class="tooltip-header">
            <div class="tooltip-region-name">${stateName}</div>
            <div class="tooltip-region-type">${isDistrict ? "District" : "State"}</div>
          </div>
          <div class="tooltip-body">
            <div class="tooltip-main-stat">
              <span class="tooltip-indicator-label">${indicator}</span>
              <div class="tooltip-value-row">
                ${
                  value !== null
                    ? `
                  <span class="tooltip-value ${isAboveAvg ? "above-avg" : ""} ${isBelowAvg ? "below-avg" : ""}">${value}</span>
                  ${
                    avgValue !== null
                      ? `<span class="tooltip-comparison ${isAboveAvg ? "positive" : ""} ${isBelowAvg ? "negative" : ""}">
                    ${isAboveAvg ? "↑" : isBelowAvg ? "↓" : "="} vs avg ${avgValue}
                  </span>`
                      : ""
                  }
                `
                    : `
                  <span class="tooltip-value text-gray-400 italic text-sm">No Data Available</span>
                `
                }
              </div>
            </div>
            ${
              isDistrict
                ? ""
                : `
            <div class="tooltip-breakdown">
              <div class="tooltip-breakdown-item">
                <span class="breakdown-dot rural"></span>
                <span class="breakdown-label">Rural</span>
                <span class="breakdown-value">${stateDataItem?.rural ?? "-"}</span>
              </div>
              <div class="tooltip-breakdown-item">
                <span class="breakdown-dot urban"></span>
                <span class="breakdown-label">Urban</span>
                <span class="breakdown-value">${stateDataItem?.urban ?? "-"}</span>
              </div>
            </div>
            <div class="tooltip-footer">
              <span class="footer-label">Population</span>
              <span class="footer-value">${(population / 1000000).toFixed(1)}M</span>
            </div>`
            }
          </div>
        </div>`,
        {
          permanent: false,
          sticky: true,
          direction: "top",
          offset: [0, -10],
          className: "enhanced-tooltip",
        },
      );

      // Enhanced mouse events
      layer.on({
        mouseover: (e) => {
          const layer = e.target;
          // Always read from refs so we get the latest data even if the closure is stale
          const rawHoverEntry = isDistrict
            ? indicatorDataRef.current?.[districtKey]
            : null;
          const hoverValue = isDistrict
            ? typeof rawHoverEntry === "object" && rawHoverEntry !== null
              ? (rawHoverEntry.value ?? null)
              : typeof rawHoverEntry === "number"
                ? rawHoverEntry
                : null
            : typeof indicatorDataRef.current?.[stateCode] === "object" &&
                  indicatorDataRef.current?.[stateCode] !== null
              ? (indicatorDataRef.current?.[stateCode]?.value ?? null)
              : typeof indicatorDataRef.current?.[stateCode] === "number"
                ? indicatorDataRef.current?.[stateCode]
                : null;
          layer.setStyle({
            weight: 3,
            color: "#0ea5e9",
            dashArray: "",
            fillOpacity: 0.9,
            fillColor: getColorRef.current(hoverValue),
          });
          layer.bringToFront();
        },
        mouseout: (e) => {
          const layer = e.target;
          // Use the ref so we restore the correct data-driven colour, not a stale grey
          const styleFn = getFeatureStyleRef.current || getFeatureStyle;
          layer.setStyle(styleFn(feature));
        },
        click: (e) => {
          // Read from ref so we always pass the latest value, not a stale closure value
          const freshData = indicatorDataRef.current;
          const rawFreshDistrict = isDistrict ? freshData?.[districtKey] : null;
          const freshItem = isDistrict
            ? {
                name: districtName,
                districtKey,
                value:
                  typeof rawFreshDistrict === "object" &&
                  rawFreshDistrict !== null
                    ? (rawFreshDistrict.value ?? null)
                    : typeof rawFreshDistrict === "number"
                      ? rawFreshDistrict
                      : null,
              }
            : // For states: fall back to a stub so stateCode is always present even if no data
              freshData?.[stateCode] || {
                state: stateName,
                stateCode,
                value: null,
              };
          setSelectedState(freshItem);
          if (onStateClick && !isDistrict) {
            // Always fire for state clicks so parent can drill down to district view
            onStateClick(stateName, freshItem);
          }
        },
      });
    },
    [
      indicatorData,
      nationalStats,
      indicator,
      getFeatureStyle,
      onStateClick,
      boundaryLevel,
    ],
  );

  // Map layer configurations
  const mapLayers = {
    plain: null,
    streets: {
      url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
      attribution: "&copy; OpenStreetMap contributors",
    },
    satellite: {
      url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      attribution: "&copy; Esri & partners",
    },
    terrain: {
      url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
      attribution: "&copy; OpenTopoMap contributors",
    },
  };

  // Handle different states for missing data
  if (!indicator) {
    return (
      <div className="h-64 bg-gray-50 rounded-lg flex items-center justify-center">
        <div className="text-center">
          <p className="text-sm text-gray-500">
            Select an indicator to view map
          </p>
        </div>
      </div>
    );
  }

  // Loading state - indicatorData is null while fetching
  if (indicatorData === null) {
    return (
      <div className="h-64 bg-gray-50 rounded-lg flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-5 w-5 border-2 border-gray-300 border-t-gray-600 mx-auto mb-2" />
          <p className="text-sm text-gray-500">Loading data…</p>
        </div>
      </div>
    );
  }

  if (geoError) {
    return (
      <div className="h-64 bg-gray-50 rounded-lg flex items-center justify-center">
        <div className="text-center">
          <p className="text-sm font-medium text-gray-700 mb-1">
            Map unavailable
          </p>
          <p className="text-xs text-gray-500">{geoError}</p>
        </div>
      </div>
    );
  }

  if (!geoJson) {
    return (
      <div className="h-[480px] rounded-lg bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-5 w-5 border-2 border-gray-300 border-t-gray-600 mx-auto mb-2" />
          <p className="text-sm text-gray-500">Loading map…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      {/* Map Container */}
      <div className="h-[480px] rounded-lg overflow-hidden border border-gray-100 bg-gray-50">
        <MapContainer
          key={`map-${geography}-${boundaryLevel}`}
          center={[22.5, 79]}
          zoom={5}
          style={{ height: "100%", width: "100%", background: "#f9fafb" }}
          zoomControl={false}
          scrollWheelZoom={true}
          className="z-10"
          ref={mapRef}
          whenReady={() => setMapReady(true)}
          maxBoundsViscosity={1.0}
          worldCopyJump={false}
          dragging={true}
          doubleClickZoom={true}
        >
          {mapLayer !== "plain" && mapLayers[mapLayer] && (
            <TileLayer
              url={mapLayers[mapLayer].url}
              attribution={mapLayers[mapLayer].attribution}
            />
          )}
          <GeoJSON
            key={`geojson-${geography}-${boundaryLevel}-${geoJsonRenderKey}`}
            data={geoJson}
            style={getFeatureStyle}
            onEachFeature={onEachFeature}
          />
        </MapContainer>
      </div>

      {/* Bottom bar with scale and controls */}
      <div className="mt-2 flex items-center justify-between gap-3 flex-wrap">
        {/* Color Scale Legend */}
        {quantileBreaks.length >= 2 && (
          <div className="flex items-center gap-2 text-xs bg-white/80 backdrop-blur-sm px-3 py-1.5 rounded-full border border-gray-200 shadow-sm">
            <span className="text-gray-500 font-medium">Scale:</span>
            <span className="text-gray-600 tabular-nums">
              {Math.round(quantileBreaks[0] * 10) / 10}
            </span>
            <div className="flex h-4 rounded overflow-hidden shadow-inner">
              {colorScale.map((c, i) => {
                const low = Math.round(quantileBreaks[i] * 10) / 10;
                const high =
                  Math.round(
                    (quantileBreaks[i + 1] ??
                      quantileBreaks[quantileBreaks.length - 1]) * 10,
                  ) / 10;
                return (
                  <div
                    key={i}
                    className="w-6 h-full group relative cursor-help"
                    style={{ background: c }}
                  >
                    {/* Tooltip for legend bin */}
                    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 hidden group-hover:block bg-gray-900 text-white text-[10px] py-1 px-2 rounded whitespace-nowrap z-50">
                      {low} - {high}
                    </div>
                  </div>
                );
              })}
            </div>
            <span className="text-gray-600 tabular-nums">
              {Math.round(quantileBreaks[quantileBreaks.length - 1] * 10) / 10}
            </span>

            {/* No Data Legend Item */}
            <div className="flex items-center gap-1 ml-2 pl-2 border-l border-gray-300">
              <div className="w-3 h-3 rounded-sm bg-[#e5e7eb] border border-gray-300"></div>
              <span className="text-gray-500 text-[10px]">No Data</span>
            </div>
          </div>
        )}

        {/* Map Layer Toggle */}
        <div className="flex items-center gap-2 text-xs">
          {["plain", "streets", "terrain"].map((layer) => (
            <button
              key={layer}
              onClick={() => setMapLayer(layer)}
              className={`px-2 py-1 rounded capitalize ${
                mapLayer === layer
                  ? "bg-gray-200 text-gray-800 font-medium"
                  : "text-gray-500 hover:bg-gray-100"
              }`}
            >
              {layer === "plain" ? "Simple" : layer}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-1 text-[11px] text-gray-500">
        Black outlines show state/district boundaries; click a state to drill
        into districts when available.
      </div>

      {/* State/District Info Card - shows when clicked */}
      {selectedState && (
        <div className="absolute top-3 right-3 w-64 rounded-lg border border-gray-200 bg-white p-3 shadow-sm">
          <div className="flex items-start justify-between mb-2">
            <div>
              <div className="text-sm font-semibold text-gray-900">
                {boundaryLevel === "district"
                  ? selectedState.name
                  : selectedState.state}
              </div>
              <div className="text-[11px] text-gray-500 truncate max-w-[180px]">
                {indicator}
              </div>
            </div>
            <button
              className="p-1 rounded text-gray-400 hover:bg-gray-100"
              onClick={() => setSelectedState(null)}
            >
              <XMarkIcon className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5 text-center">
            <div className="rounded bg-gray-100 p-2">
              <div className="text-[9px] font-medium text-gray-500 uppercase">
                Value
              </div>
              <div className="text-sm font-bold text-gray-800 tabular-nums">
                {selectedState.value ?? "--"}
              </div>
            </div>
            {boundaryLevel === "state" && (
              <>
                <div className="rounded bg-emerald-50 p-2">
                  <div className="text-[9px] font-medium text-emerald-600 uppercase">
                    Rural
                  </div>
                  <div className="text-sm font-bold text-emerald-700 tabular-nums">
                    {indicatorData?.[selectedState.stateCode]?.rural ?? "--"}
                  </div>
                </div>
                <div className="rounded bg-blue-50 p-2">
                  <div className="text-[9px] font-medium text-blue-600 uppercase">
                    Urban
                  </div>
                  <div className="text-sm font-bold text-blue-700 tabular-nums">
                    {indicatorData?.[selectedState.stateCode]?.urban ?? "--"}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default InteractiveMap;
