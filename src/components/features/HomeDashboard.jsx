import React, { useEffect, useMemo, useState, useCallback, useRef } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import {
  ChartBarIcon,
  GlobeAltIcon,
  UserGroupIcon,
  AcademicCapIcon,
} from "@heroicons/react/24/outline";
import { motion, useMotionValue, useTransform, animate } from "framer-motion";
import { useInView } from "react-intersection-observer";
import { getIndicatorData, computeStats } from "../../services/dataService";

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: (i = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, delay: i * 0.1, ease: [0.25, 0.4, 0.25, 1] },
  }),
};

const staggerContainer = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.08, delayChildren: 0.1 } },
};

const scaleIn = {
  hidden: { opacity: 0, scale: 0.9 },
  visible: (i = 0) => ({
    opacity: 1,
    scale: 1,
    transition: { duration: 0.45, delay: i * 0.08, ease: [0.25, 0.4, 0.25, 1] },
  }),
};

const slideInLeft = {
  hidden: { opacity: 0, x: -40 },
  visible: { opacity: 1, x: 0, transition: { duration: 0.6, ease: [0.25, 0.4, 0.25, 1] } },
};

const slideInRight = {
  hidden: { opacity: 0, x: 40 },
  visible: { opacity: 1, x: 0, transition: { duration: 0.6, ease: [0.25, 0.4, 0.25, 1] } },
};

const AnimatedCounter = ({ value, duration = 1.5 }) => {
  const ref = useRef(null);
  const motionVal = useMotionValue(0);
  const [inViewRef, inView] = useInView({ triggerOnce: true, threshold: 0.3 });
  const hasAnimated = useRef(false);

  const numeric = parseFloat(String(value).replace(/[^0-9.]/g, ""));
  const suffix = String(value).replace(/[0-9.]/g, "");
  const hasDecimal = String(value).includes(".");
  const decimals = hasDecimal ? (String(value).split(".")[1] || "").replace(/[^0-9]/g, "").length : 0;

  const display = useTransform(motionVal, (v) => {
    if (isNaN(numeric)) return value;
    return v.toFixed(decimals) + suffix;
  });

  useEffect(() => {
    if (inView && !hasAnimated.current && !isNaN(numeric)) {
      hasAnimated.current = true;
      animate(motionVal, numeric, {
        duration,
        ease: [0.25, 0.4, 0.25, 1],
      });
    }
  }, [inView, numeric, duration, motionVal]);

  const setRefs = useCallback(
    (node) => {
      ref.current = node;
      inViewRef(node);
    },
    [inViewRef],
  );

  if (isNaN(numeric)) return <span>{value}</span>;

  return <motion.span ref={setRefs}>{display}</motion.span>;
};

const YOUNG_INDICATOR = "Population below age 15 years (%)";
const LIT_INDICATOR = "Total Literacy Rate";
const DEP_INDICATOR = "Dependency ratio";
const SEX_INDICATOR = "Sex Ratio";
const TFR_INDICATOR = "Total Fertility Rate";
const IMR_INDICATOR = "Infant Mortality Rate";

const BUBBLE_SOURCE = {
  young: { source: "NFHS", year: "2015-16" },
  literacy: { source: "CENSUS", year: "2011" },
  dependency: { source: "AHS", year: "2012-13" },
  sex: { source: "CENSUS", year: "2011" },
  tfr: { source: "SRS", year: "2013" },
  imr: { source: "SRS", year: "2013" },
};

const AGE_BAND_COLORS = {
  youth: "#38bdf8",
  working: "#0ea5e9",
  older: "#6366f1",
};

const CHART_GRID = "#e2e8f0";
const CHART_TICK = "#64748b";
const CHART_LABEL = "#475569";

const AGE_BANDS = [
  { id: "0-4", label: "0-4" },
  { id: "5-9", label: "5-9" },
  { id: "10-14", label: "10-14" },
  { id: "15-19", label: "15-19" },
  { id: "20-24", label: "20-24" },
  { id: "25-29", label: "25-29" },
  { id: "30-34", label: "30-34" },
  { id: "35-39", label: "35-39" },
  { id: "40-44", label: "40-44" },
  { id: "45-49", label: "45-49" },
  { id: "50-54", label: "50-54" },
  { id: "55-59", label: "55-59" },
  { id: "60-64", label: "60-64" },
  { id: "65-69", label: "65-69" },
  { id: "70-74", label: "70-74" },
  { id: "75-79", label: "75-79" },
  { id: "80+", label: "80+" },
];

const buildPyramidData = (youngPct, dependencyRatio) => {
  const y = Math.min(55, Math.max(0, youngPct)) / 100;
  const R = Math.max(0.2, Math.min(1.8, dependencyRatio || 0.5));
  let o = R / (1 + R) - y;
  if (!Number.isFinite(o)) o = Math.max(0, 0.12 - y * 0.1);
  o = Math.max(0, Math.min(0.42, o));
  let work = 1 - y - o;
  if (work < 0.2) {
    work = 0.2;
    o = Math.max(0, 1 - y - work);
  }
  const s = y + o + work;
  const youthShare = y / s;
  const workShare = work / s;
  const olderShare = o / s;

  const youthBands = 3;
  const workBands = 10;
  const olderBands = 4;

  const youthPerBand = (youthShare * 100) / youthBands;
  const workPerBand = (workShare * 100) / workBands;
  const olderPerBand = (olderShare * 100) / olderBands;

  const pyramid = AGE_BANDS.map((band, i) => {
    let share;
    let color;
    if (i < youthBands) {
      const taper = 1 + (youthBands - 1 - i) * 0.15;
      share = youthPerBand * taper;
      color = AGE_BAND_COLORS.youth;
    } else if (i < youthBands + workBands) {
      const wi = i - youthBands;
      const peak = workBands / 2;
      const dist = Math.abs(wi - peak) / peak;
      share = workPerBand * (1 + (1 - dist) * 0.3);
      color = AGE_BAND_COLORS.working;
    } else {
      const oi = i - youthBands - workBands;
      const taper = 1 - oi * 0.2;
      share = olderPerBand * Math.max(0.3, taper);
      color = AGE_BAND_COLORS.older;
    }

    const maleRatio = 0.52 - i * 0.003;
    const male = share * maleRatio;
    const female = share * (1 - maleRatio);

    return {
      ...band,
      male: -Math.round(male * 100) / 100,
      female: Math.round(female * 100) / 100,
      total: Math.round(share * 100) / 100,
      color,
    };
  });

  return pyramid.reverse();
};

const MetricCard = ({ icon: Icon, label, value, unit, color, index }) => (
  <motion.div
    className="card p-5 flex items-start gap-4 group"
    variants={scaleIn}
    custom={index}
    whileHover={{ y: -4, boxShadow: "0 20px 25px -5px rgba(0,0,0,0.08), 0 10px 10px -5px rgba(0,0,0,0.04)" }}
    transition={{ type: "spring", stiffness: 300, damping: 20 }}
  >
    <motion.div
      className={`shrink-0 w-10 h-10 rounded-xl flex items-center justify-center ${color}`}
      whileHover={{ rotate: [0, -8, 8, 0], scale: 1.1 }}
      transition={{ duration: 0.5 }}
    >
      <Icon className="w-5 h-5 text-white" />
    </motion.div>
    <div className="min-w-0">
      <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
        {label}
      </p>
      <p className="text-2xl font-bold text-slate-900 tabular-nums mt-0.5">
        <AnimatedCounter value={value} />
        {unit && (
          <span className="text-sm font-medium text-slate-400 ml-1">
            {unit}
          </span>
        )}
      </p>
    </div>
  </motion.div>
);

const PyramidTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  const male = Math.abs(payload.find((p) => p.dataKey === "male")?.value || 0);
  const female = payload.find((p) => p.dataKey === "female")?.value || 0;
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-soft px-4 py-3 text-sm">
      <p className="font-semibold text-slate-800 mb-1.5">Age {label}</p>
      <div className="flex items-center gap-3">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-trac-500" />
          <span className="text-slate-600">Male</span>
          <span className="font-semibold text-slate-800">{male.toFixed(2)}%</span>
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
          <span className="text-slate-600">Female</span>
          <span className="font-semibold text-slate-800">{female.toFixed(2)}%</span>
        </span>
      </div>
    </div>
  );
};

const HomeDashboard = () => {
  const [pyramidData, setPyramidData] = useState(null);
  const [bubbleRows, setBubbleRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [summaryMetrics, setSummaryMetrics] = useState({});

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const [youngMap, litMap, depMap, sexMap, imrMap] =
          await Promise.all([
            getIndicatorData(
              YOUNG_INDICATOR,
              BUBBLE_SOURCE.young.source,
              BUBBLE_SOURCE.young.year,
            ),
            getIndicatorData(
              LIT_INDICATOR,
              BUBBLE_SOURCE.literacy.source,
              BUBBLE_SOURCE.literacy.year,
            ),
            getIndicatorData(
              DEP_INDICATOR,
              BUBBLE_SOURCE.dependency.source,
              BUBBLE_SOURCE.dependency.year,
            ),
            getIndicatorData(
              SEX_INDICATOR,
              BUBBLE_SOURCE.sex.source,
              BUBBLE_SOURCE.sex.year,
            ),
            getIndicatorData(
              TFR_INDICATOR,
              BUBBLE_SOURCE.tfr.source,
              BUBBLE_SOURCE.tfr.year,
            ).catch(() => ({})),
            getIndicatorData(
              IMR_INDICATOR,
              BUBBLE_SOURCE.imr.source,
              BUBBLE_SOURCE.imr.year,
            ).catch(() => ({})),
          ]);

        if (cancelled) return;

        const findIndia = (map) =>
          Object.values(map || {}).find(
            (d) => (d.state || "").toLowerCase() === "india",
          );

        const indiaYoung = findIndia(youngMap);
        const indiaDep = findIndia(depMap);
        const indiaImr = findIndia(imrMap);

        const youngVal = indiaYoung?.value ?? 26;
        const depVal = indiaDep?.value ?? 0.52;

        setPyramidData(buildPyramidData(youngVal, depVal));

        setSummaryMetrics({
          literacy: "~80.9%",
          sexRatio: "943",
          tfr: "2.0",
          imr: indiaImr?.value
            ? indiaImr.value.toFixed(0)
            : "40",
          states: 36,
        });

        const codes = new Set();
        [youngMap, litMap, depMap, sexMap].forEach((m) => {
          Object.keys(m || {}).forEach((c) => codes.add(c));
        });

        const merged = [];
        codes.forEach((code) => {
          const ys = youngMap?.[code]?.value;
          const ls = litMap?.[code]?.value;
          const ds = depMap?.[code]?.value;
          const xs = sexMap?.[code]?.value;
          const label =
            youngMap?.[code]?.state ||
            litMap?.[code]?.state ||
            depMap?.[code]?.state ||
            sexMap?.[code]?.state;
          if (label && label.toLowerCase() === "india") return;
          if (
            typeof ys === "number" &&
            typeof ls === "number" &&
            typeof ds === "number" &&
            typeof xs === "number"
          ) {
            merged.push({
              id: code,
              name: label,
              young: ys,
              literacy: ls,
              dependency: ds,
              sexRatio: xs,
              z: Math.sqrt(Math.max(ys, 0.5)) * 14,
            });
          }
        });
        merged.sort((a, b) => b.literacy - a.literacy);
        setBubbleRows(merged);
      } catch (e) {
        console.error(e);
        setPyramidData(buildPyramidData(26, 0.52));
        setBubbleRows([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const bubbleStats = useMemo(
    () =>
      computeStats(
        bubbleRows.reduce((acc, r) => {
          acc[r.id] = { value: r.literacy };
          return acc;
        }, {}),
      ),
    [bubbleRows],
  );

  const bubbleDomain = useMemo(() => {
    const sx = bubbleRows.map((r) => r.sexRatio);
    const sy = bubbleRows.map((r) => r.young);
    if (!sx.length) return { x: [900, 1150], y: [12, 48] };
    const minX = Math.min(...sx) - 20;
    const maxX = Math.max(...sx) + 20;
    const minY = Math.max(0, Math.min(...sy) - 3);
    const maxY = Math.min(60, Math.max(...sy) + 3);
    return { x: [minX, maxX], y: [minY, maxY] };
  }, [bubbleRows]);

  const pyramidDomain = useMemo(() => {
    if (!pyramidData) return [-8, 8];
    const maxVal = Math.max(
      ...pyramidData.map((d) => Math.max(Math.abs(d.male), d.female)),
    );
    const bound = Math.ceil(maxVal + 0.5);
    return [-bound, bound];
  }, [pyramidData]);

  const [heroRef, heroInView] = useInView({ triggerOnce: true, threshold: 0.1 });
  const [metricsRef, metricsInView] = useInView({ triggerOnce: true, threshold: 0.2 });
  const [pyramidRef, pyramidInView] = useInView({ triggerOnce: true, threshold: 0.15 });
  const [scatterRef, scatterInView] = useInView({ triggerOnce: true, threshold: 0.15 });

  return (
    <div className="min-h-full bg-gradient-to-b from-white via-slate-50/60 to-slate-50">
      {/* Hero */}
      <div className="relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-50 pointer-events-none"
          style={{
            background:
              "radial-gradient(ellipse 70% 50% at 50% 0%, rgba(14,165,233,0.08), transparent 60%), radial-gradient(ellipse 40% 40% at 90% 30%, rgba(99,102,241,0.06), transparent)",
          }}
        />

        {/* Floating decorative orbs */}
        <motion.div
          className="absolute -top-20 -left-20 w-72 h-72 rounded-full pointer-events-none"
          style={{ background: "radial-gradient(circle, rgba(14,165,233,0.06) 0%, transparent 70%)" }}
          animate={{ x: [0, 30, 0], y: [0, -20, 0] }}
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute -top-10 -right-32 w-96 h-96 rounded-full pointer-events-none"
          style={{ background: "radial-gradient(circle, rgba(99,102,241,0.05) 0%, transparent 70%)" }}
          animate={{ x: [0, -20, 0], y: [0, 25, 0] }}
          transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
        />

        <div ref={heroRef} className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-8 md:pt-14 md:pb-10">
          <motion.div
            className="text-center max-w-3xl mx-auto"
            initial="hidden"
            animate={heroInView ? "visible" : "hidden"}
            variants={staggerContainer}
          >
            <motion.p
              className="text-trac-600 text-xs font-semibold tracking-[0.2em] uppercase mb-3"
              variants={fadeUp}
            >
              The Rural Analytic Centre
            </motion.p>
            <motion.h1
              className="text-3xl md:text-4xl lg:text-5xl font-extrabold text-slate-900 tracking-tight mb-4"
              variants={fadeUp}
            >
              India at a glance
            </motion.h1>
            <motion.p
              className="text-slate-500 max-w-2xl mx-auto text-base md:text-lg leading-relaxed"
              variants={fadeUp}
            >
              Explore national and state-level development indicators - age
              structure, literacy, health, and demographics - drawn from
              authoritative surveys.
            </motion.p>
          </motion.div>

          {/* Summary Metrics */}
          <motion.div
            ref={metricsRef}
            className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mt-8 max-w-4xl mx-auto"
            initial="hidden"
            animate={metricsInView ? "visible" : "hidden"}
            variants={staggerContainer}
          >
            <MetricCard
              icon={AcademicCapIcon}
              label="Literacy Rate"
              value={summaryMetrics.literacy || "-"}
              color="bg-trac-500"
              index={0}
            />
            <MetricCard
              icon={UserGroupIcon}
              label="Sex Ratio"
              value={summaryMetrics.sexRatio || "-"}
              unit="/ 1k"
              color="bg-indigo-500"
              index={1}
            />
            <MetricCard
              icon={ChartBarIcon}
              label="Fertility Rate"
              value={summaryMetrics.tfr || "-"}
              color="bg-emerald-500"
              index={2}
            />
            <MetricCard
              icon={GlobeAltIcon}
              label="States & UTs"
              value={summaryMetrics.states || "-"}
              color="bg-amber-500"
              index={3}
            />
          </motion.div>
        </div>
      </div>

      {/* Charts Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Population Pyramid - Gapminder style */}
          <motion.section
            ref={pyramidRef}
            className="card p-6"
            initial="hidden"
            animate={pyramidInView ? "visible" : "hidden"}
            variants={slideInLeft}
          >
            <motion.div className="flex items-start justify-between mb-1" variants={fadeUp}>
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Population pyramid
                </h2>
                <p className="text-sm text-slate-500 leading-relaxed mt-1">
                  Estimated age-sex distribution for India, derived from NFHS and
                  AHS survey data. Bars extend left (male) and right (female).
                </p>
              </div>
            </motion.div>
            <div className="flex items-center gap-5 mt-3 mb-4">
              <span className="flex items-center gap-1.5 text-xs text-slate-500">
                <span className="w-3 h-3 rounded-sm bg-trac-500" />
                Male
              </span>
              <span className="flex items-center gap-1.5 text-xs text-slate-500">
                <span className="w-3 h-3 rounded-sm bg-rose-400" />
                Female
              </span>
              <span className="flex items-center gap-1.5 text-xs text-slate-500">
                <span
                  className="w-3 h-3 rounded-sm"
                  style={{ backgroundColor: AGE_BAND_COLORS.youth }}
                />
                Youth (0-14)
              </span>
              <span className="flex items-center gap-1.5 text-xs text-slate-500">
                <span
                  className="w-3 h-3 rounded-sm"
                  style={{ backgroundColor: AGE_BAND_COLORS.older }}
                />
                65+
              </span>
            </div>
            <motion.div
              className="h-[420px] w-full"
              initial={{ opacity: 0 }}
              animate={pyramidInView ? { opacity: 1 } : { opacity: 0 }}
              transition={{ duration: 0.8, delay: 0.3 }}
            >
              {loading && !pyramidData ? (
                <div className="h-full flex items-center justify-center">
                  <motion.div
                    className="w-8 h-8 border-3 border-trac-500 border-t-transparent rounded-full"
                    animate={{ rotate: 360 }}
                    transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                  />
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={pyramidData || []}
                    layout="vertical"
                    margin={{ top: 4, right: 20, left: 0, bottom: 4 }}
                    barGap={0}
                    barCategoryGap="12%"
                    stackOffset="sign"
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke={CHART_GRID}
                      horizontal={false}
                    />
                    <XAxis
                      type="number"
                      domain={pyramidDomain}
                      tickFormatter={(v) => `${Math.abs(v).toFixed(1)}%`}
                      tick={{ fill: CHART_TICK, fontSize: 10 }}
                      axisLine={{ stroke: CHART_GRID }}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="label"
                      width={48}
                      tick={{ fill: CHART_LABEL, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      interval={0}
                    />
                    <Tooltip content={<PyramidTooltip />} />
                    <Bar dataKey="male" stackId="stack" fill="#0ea5e9" radius={[4, 0, 0, 4]} isAnimationActive={pyramidInView} animationDuration={1200} animationEasing="ease-out">
                      {(pyramidData || []).map((entry, i) => (
                        <Cell key={i} fill="#0ea5e9" fillOpacity={0.85} />
                      ))}
                    </Bar>
                    <Bar dataKey="female" stackId="stack" fill="#fb7185" radius={[0, 4, 4, 0]} isAnimationActive={pyramidInView} animationDuration={1200} animationEasing="ease-out">
                      {(pyramidData || []).map((entry, i) => (
                        <Cell key={i} fill="#fb7185" fillOpacity={0.85} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </motion.div>
            <motion.p
              className="text-xs text-slate-400 mt-2 text-center"
              initial={{ opacity: 0 }}
              animate={pyramidInView ? { opacity: 1 } : { opacity: 0 }}
              transition={{ delay: 1.2 }}
            >
              Source: NFHS 2015-16, AHS 2012-13 | Estimated age-sex breakdown
            </motion.p>
          </motion.section>

          {/* States Scatter */}
          <motion.section
            ref={scatterRef}
            className="card p-6"
            initial="hidden"
            animate={scatterInView ? "visible" : "hidden"}
            variants={slideInRight}
          >
            <motion.div className="mb-1" variants={fadeUp}>
              <h2 className="text-lg font-bold text-slate-900">
                States at a glance
              </h2>
              <p className="text-sm text-slate-500 leading-relaxed mt-1">
                Each bubble represents a state or UT. The x-axis shows sex
                ratio (females per 1,000 males), the y-axis shows youth
                population share. Bubble colour encodes literacy.
              </p>
            </motion.div>
            <div className="flex items-center gap-4 mt-3 mb-4">
              <span className="text-xs text-slate-500">Literacy:</span>
              <div className="flex items-center gap-1">
                <span className="text-2xs text-slate-400">Low</span>
                <div
                  className="h-2.5 w-28 rounded-full"
                  style={{
                    background:
                      "linear-gradient(90deg, rgb(14,100,230) 0%, rgb(16,185,129) 50%, rgb(124,180,220) 100%)",
                  }}
                />
                <span className="text-2xs text-slate-400">High</span>
              </div>
            </div>
            <motion.div
              className="h-[420px] w-full"
              initial={{ opacity: 0 }}
              animate={scatterInView ? { opacity: 1 } : { opacity: 0 }}
              transition={{ duration: 0.8, delay: 0.3 }}
            >
              {loading && bubbleRows.length === 0 ? (
                <div className="h-full flex items-center justify-center">
                  <motion.div
                    className="w-8 h-8 border-3 border-trac-500 border-t-transparent rounded-full"
                    animate={{ rotate: 360 }}
                    transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                  />
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart
                    margin={{ top: 8, right: 12, bottom: 32, left: 12 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke={CHART_GRID}
                    />
                    <XAxis
                      type="number"
                      dataKey="sexRatio"
                      domain={bubbleDomain.x}
                      tick={{ fill: CHART_TICK, fontSize: 11 }}
                      axisLine={{ stroke: CHART_GRID }}
                      tickLine={false}
                      label={{
                        value: "Sex ratio (females per 1,000 males)",
                        position: "bottom",
                        offset: 16,
                        fill: CHART_LABEL,
                        fontSize: 12,
                      }}
                    />
                    <YAxis
                      type="number"
                      dataKey="young"
                      domain={bubbleDomain.y}
                      tick={{ fill: CHART_TICK, fontSize: 11 }}
                      axisLine={{ stroke: CHART_GRID }}
                      tickLine={false}
                      label={{
                        value: "Population under 15 (%)",
                        angle: -90,
                        position: "insideLeft",
                        fill: CHART_LABEL,
                        fontSize: 12,
                        style: { textAnchor: "middle" },
                      }}
                    />
                    <ZAxis type="number" dataKey="z" range={[60, 360]} />
                    <Tooltip
                      cursor={{ strokeDasharray: "3 3", stroke: "#cbd5e1" }}
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const p = payload[0].payload;
                        return (
                          <div className="bg-white border border-slate-200 rounded-xl shadow-soft px-4 py-3 text-sm">
                            <p className="font-semibold text-slate-800 mb-1.5">
                              {p.name}
                            </p>
                            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                              <span className="text-slate-500">Sex ratio</span>
                              <span className="text-slate-800 font-medium tabular-nums">
                                {p.sexRatio?.toFixed(0)}
                              </span>
                              <span className="text-slate-500">Under 15</span>
                              <span className="text-slate-800 font-medium tabular-nums">
                                {p.young?.toFixed(1)}%
                              </span>
                              <span className="text-slate-500">Literacy</span>
                              <span className="text-slate-800 font-medium tabular-nums">
                                {p.literacy?.toFixed(1)}%
                              </span>
                              <span className="text-slate-500">Dependency</span>
                              <span className="text-slate-800 font-medium tabular-nums">
                                {p.dependency?.toFixed(2)}
                              </span>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Scatter name="States" data={bubbleRows} isAnimationActive={scatterInView} animationDuration={1500} animationEasing="ease-out">
                      {bubbleRows.map((row) => {
                        const minL = bubbleStats.min ?? 60;
                        const maxL = bubbleStats.max ?? 100;
                        const t = (row.literacy - minL) / (maxL - minL || 1);
                        const clamped = Math.max(0, Math.min(1, t));
                        const r = Math.round(14 + clamped * 100);
                        const g = Math.round(100 + clamped * 85);
                        const b = Math.round(230 - clamped * 10);
                        return (
                          <Cell
                            key={row.id}
                            fill={`rgb(${r},${g},${b})`}
                            fillOpacity={0.8}
                            stroke="white"
                            strokeWidth={1.5}
                          />
                        );
                      })}
                    </Scatter>
                  </ScatterChart>
                </ResponsiveContainer>
              )}
            </motion.div>
            <motion.p
              className="text-xs text-slate-400 mt-2 text-center"
              initial={{ opacity: 0 }}
              animate={scatterInView ? { opacity: 1 } : { opacity: 0 }}
              transition={{ delay: 1.2 }}
            >
              Source: Census 2011, NFHS 2015-16
            </motion.p>
          </motion.section>
        </div>

      </div>
    </div>
  );
};

export default HomeDashboard;
