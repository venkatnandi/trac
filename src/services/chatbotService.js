import { parseCSV, normalizeValue } from "../utils/csvParser";
import {
  validateUserInput,
  checkRateLimit,
  validateConversationHistory,
} from "../utils/chatSecurity";

const GEMINI_MODEL = "gemini-3-flash-preview";
const GEMINI_API_VERSION = "v1beta";
const MAX_MATCHED_INDICATORS = 8;

let manifestCache = null;
const csvCache = new Map();

const tokenize = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

const average = (values) => {
  if (!values.length) return null;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
};

const formatNumber = (value) => {
  if (value == null || !Number.isFinite(value)) return "NA";
  return Number(value).toFixed(2);
};

const loadManifest = async () => {
  if (manifestCache) return manifestCache;

  const response = await fetch("/json/indicator_manifest.json", {
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error("Failed to load TRAC indicator manifest");
  }

  manifestCache = await response.json();
  return manifestCache;
};

const loadCSV = async (fileName) => {
  if (!fileName) return { headers: [], rows: [] };
  if (csvCache.has(fileName)) return csvCache.get(fileName);

  const promise = (async () => {
    const response = await fetch(`/data/${fileName}`);
    if (!response.ok) {
      throw new Error(`Failed to load data file: ${fileName}`);
    }
    const text = await response.text();
    return parseCSV(text);
  })();

  csvCache.set(fileName, promise);
  return promise;
};

const stem = (token) => {
  let s = String(token || "").toLowerCase();
  if (s.length > 4 && s.endsWith("ies")) s = s.slice(0, -3) + "y";
  else if (s.length > 3 && s.endsWith("es")) s = s.slice(0, -2);
  else if (s.length > 3 && s.endsWith("s")) s = s.slice(0, -1);
  if (s.endsWith("ization")) s = s.slice(0, -7);
  else if (s.endsWith("isation")) s = s.slice(0, -7);
  else if (s.endsWith("ation")) s = s.slice(0, -5);
  else if (s.endsWith("ed")) s = s.slice(0, -2);
  else if (s.endsWith("ing")) s = s.slice(0, -3);
  return s;
};

const rankIndicators = (question, indicators) => {
  const qTokens = tokenize(question);
  const qStems = qTokens.map(stem);

  return indicators
    .map((indicator) => {
      const haystack = tokenize(
        `${indicator.name} ${indicator.sector || ""} ${indicator.source || ""} ${indicator.year || ""}`,
      );
      const hayStems = haystack.map(stem);
      const haySet = new Set(haystack);
      const hayStemSet = new Set(hayStems);
      let score = 0;

      // exact token match (high weight)
      qTokens.forEach((qt) => {
        if (haySet.has(qt)) score += 2;
      });
      // stem match
      qStems.forEach((qs) => {
        if (hayStemSet.has(qs)) score += 1.2;
      });
      // substring / prefix fuzzy (child vs children, immunization vs immunized)
      qTokens.forEach((qt) => {
        if (qt.length < 3) return;
        for (const ht of haystack) {
          if (ht.includes(qt) || qt.includes(ht)) {
            score += 0.8;
            break;
          }
          // prefix stem match (first 5 chars) for immunization / immunized / vaccinated
          if (qt.length >= 5 && ht.length >= 5 && qt.slice(0, 5) === ht.slice(0, 5)) {
            score += 0.6;
            break;
          }
        }
      });
      // sector boost if question mentions sector
      const qLower = question.toLowerCase();
      const hayLower = `${indicator.name} ${indicator.sector || ""}`.toLowerCase();
      const sectorLower = String(indicator.sector || "").toLowerCase();
      if (sectorLower && qLower.includes(sectorLower)) score += 1;

      // synonym / domain boosts for immunization & vaccination
      if (qLower.includes("immun")) {
        if (hayLower.includes("immun") || hayLower.includes("vaccin")) score += 5;
      }
      if (qLower.includes("vaccin")) {
        if (hayLower.includes("vaccin") || hayLower.includes("immun")) score += 5;
      }

      return { indicator, score };
    })
    .sort((a, b) => b.score - a.score)
    .filter((entry) => entry.score > 0.5)
    .slice(0, MAX_MATCHED_INDICATORS)
    .map((entry) => entry.indicator);
};

const summarizeIndicator = async (indicator) => {
  const data = await loadCSV(indicator.dataFile);
  let stateRows = (data?.rows || []).filter((row) => {
    const level = String(row.Level || row.level || "").toLowerCase();
    const tru = String(row.TRU || row.tru || "Total").toLowerCase();
    return level === "state" && tru === "total";
  });
  // Fallback for ASER and other Rural-only files (e.g., f691) – use Rural if Total empty
  if (stateRows.length === 0) {
    const ruralRows = (data?.rows || []).filter((row) => {
      const level = String(row.Level || row.level || "").toLowerCase();
      const tru = String(row.TRU || row.tru || "").toLowerCase();
      return level === "state" && tru === "rural";
    });
    if (ruralRows.length > 0) stateRows = ruralRows;
  }

  const points = stateRows
    .map((row) => {
      const state = String(row.Name || row.name || "").trim();
      const value = normalizeValue(row[indicator.name]);
      return {
        state,
        value: Number.isFinite(value) ? value : null,
      };
    })
    .filter((entry) => entry.state && entry.value != null);

  if (!points.length) {
    return {
      heading: `${indicator.name} (${indicator.source} ${indicator.year})`,
      body: "No state-level Total values available in the source file.",
    };
  }

  const sorted = [...points].sort((a, b) => a.value - b.value);
  const values = sorted.map((d) => d.value);
  const top = sorted.slice(-3).reverse();
  const bottom = sorted.slice(0, 3);

  return {
    heading: `${indicator.name} (${indicator.source} ${indicator.year})`,
    body: [
      `Count: ${values.length}, Avg: ${formatNumber(average(values))}, Min: ${formatNumber(sorted[0]?.value)}, Max: ${formatNumber(sorted[sorted.length - 1]?.value)}`,
      `Top states: ${top.map((d) => `${d.state} (${formatNumber(d.value)})`).join(", ")}`,
      `Bottom states: ${bottom.map((d) => `${d.state} (${formatNumber(d.value)})`).join(", ")}`,
    ].join("\n"),
  };
};

const buildGroundingContext = async (question) => {
  const manifest = await loadManifest();
  const allIndicators = manifest?.indicators || [];
  // Only consider indicators that have a dataFile (synthetic files now cover DISE/SRS)
  const indicators = allIndicators.filter((ind) => ind.dataFile);

  const matched = rankIndicators(question, indicators);
  // Fallback: prefer sector-specific indicators if question mentions a sector
  let fallback = [];
  const qLower = String(question || "").toLowerCase();
  const sectorHints = ["health", "education", "nutrition", "wash", "people", "amenities", "energy", "gender", "livelihoods", "climate"];
  const hintedSector = sectorHints.find((s) => qLower.includes(s));
  if (hintedSector) {
    fallback = indicators.filter((ind) => String(ind.sectorId || ind.sector || "").toLowerCase() === hintedSector).slice(0, 3);
  }
  if (fallback.length === 0) fallback = indicators.filter((ind) => ind.sectorId === "health").slice(0, 3);
  if (fallback.length === 0) fallback = indicators.slice(0, 3);
  const selected = matched.length > 0 ? matched : fallback;

  const summaries = await Promise.all(selected.map(summarizeIndicator));

  const context = [
    "TRAC Data Context",
    `Total indicators in catalog: ${manifest?.metadata?.totalIndicators || indicators.length}`,
    `Data files in catalog: ${manifest?.metadata?.totalFiles || "NA"}`,
    "",
    ...summaries.map((summary) => `${summary.heading}\n${summary.body}`),
  ].join("\n\n");

  return {
    context,
    indicators: selected,
  };
};

const buildGeminiPayload = (question, groundingContext, messages) => {
  const history = messages.slice(-8).map((msg) => ({
    role: msg.role === "assistant" ? "model" : "user",
    parts: [{ text: msg.text }],
  }));

  return {
    systemInstruction: {
      parts: [
        {
          text: "You are TRAC AI, an intelligent assistant for TRAC India (The Rural Analytic Centre). Answer questions using ONLY the TRAC data context provided. If information is not in the context, clearly state 'This data is not available in TRAC.' Keep answers comprehensive but concise. ALWAYS cite the full indicator name with source and year (e.g., 'Female Literacy Rate (CENSUS, 2011)'). Provide complete analysis and don't cut off mid-sentence.",
        },
      ],
    },
    contents: [
      ...history,
      {
        role: "user",
        parts: [
          {
            text: `Use this TRAC grounding context:\n\n${groundingContext}\n\nUser question: ${question}`,
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.2,
      topP: 0.95,
      maxOutputTokens: 2048,
      stopSequences: [],
    },
  };
};

export const askTracChatbot = async (question, messages = []) => {
  // Security: Validate user input
  const inputValidation = validateUserInput(question);
  if (!inputValidation.valid) {
    throw new Error(inputValidation.error);
  }

  // Security: Check rate limit
  checkRateLimit();

  // Security: Validate conversation history
  const validatedMessages = validateConversationHistory(messages);

  const apiKey = process.env.REACT_APP_GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "Gemini API key is missing. Set REACT_APP_GEMINI_API_KEY in your environment.",
    );
  }

  const groundingContextObj = await buildGroundingContext(
    inputValidation.input,
  );
  const payload = buildGeminiPayload(
    inputValidation.input,
    groundingContextObj.context,
    validatedMessages,
  );

  const response = await fetch(
    `https://generativelanguage.googleapis.com/${GEMINI_API_VERSION}/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(60000), // 60 second timeout
    },
  );

  if (!response.ok) {
    const errorText = await response.text();
    console.error("Gemini API Error:", errorText);
    throw new Error(`Gemini API request failed: ${errorText}`);
  }

  const json = await response.json();
  
  // Check for finish reason
  const candidate = json?.candidates?.[0];
  if (candidate?.finishReason && candidate.finishReason !== 'STOP') {
    console.warn('Response may be incomplete. Finish reason:', candidate.finishReason);
  }
  
  const text = (json?.candidates || [])
    .flatMap((candidate) => candidate?.content?.parts || [])
    .map((part) => part?.text)
    .filter(Boolean)
    .join("\n")
    .trim();

  if (!text) {
    throw new Error("Gemini returned an empty response.");
  }

  // Return response with citations
  return {
    text,
    citations: groundingContextObj.indicators.map((ind) => ({
      name: ind.name,
      source: ind.source,
      year: ind.year,
      sector: ind.sector,
    })),
  };
};
