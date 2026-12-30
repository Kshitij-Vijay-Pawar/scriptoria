export interface SceneBreakdownInput {
  id: string;
  sceneNumber: string | null;
  heading: string;
  estimatedDurationSec?: number | null;
  screenplayBlocks?: Record<string, unknown> | null;
}

export interface AutoSceneBreakdown {
  sceneId: string;
  sceneNumber: string | null;
  heading: string;
  interiorExterior: "INT" | "EXT" | "INT/EXT" | "OTHER";
  timeOfDay: "DAY" | "NIGHT" | "DAWN" | "DUSK" | "CONTINUOUS" | "OTHER";
  locationName: string;
  characters: string[];
  props: string[];
  vehicles: string[];
  sfx: string[];
  extras: string[];
  estimatedDurationSec: number;
  complexityScore: "low" | "medium" | "high";
}

export interface ProductionReportSummary {
  totalScenes: number;
  estimatedTotalDurationMin: number;
  dayScenes: number;
  nightScenes: number;
  characterAppearances: Array<{ name: string; sceneCount: number }>;
  locationUsage: Array<{ name: string; sceneCount: number }>;
  propRequirements: Array<{ name: string; sceneCount: number }>;
  highComplexityScenes: number;
  sceneBreakdowns: AutoSceneBreakdown[];
}

const VEHICLE_KEYWORDS = ["car", "truck", "sedan", "motorcycle", "boat", "helicopter", "train", "bus", "van"];
const SFX_KEYWORDS = ["explosion", "gunshot", "rain", "fire", "smoke", "lightning", "crash", "shatter"];
const EXTRA_KEYWORDS = ["crowd", "pedestrians", "passengers", "soldiers", "guests", "students", "patrons"];

function extractBlockTexts(blocks: Record<string, unknown> | null | undefined): {
  speakers: string[];
  allText: string;
} {
  if (!blocks || typeof blocks !== "object") return { speakers: [], allText: "" };
  const content = (blocks as { content?: unknown }).content;
  if (!Array.isArray(content)) return { speakers: [], allText: "" };

  const speakers = new Set<string>();
  const parts: string[] = [];

  for (const node of content) {
    if (!node || typeof node !== "object") continue;
    const typed = node as { type?: string; content?: Array<{ text?: string }> };
    const text = Array.isArray(typed.content)
      ? typed.content.map((c) => c?.text ?? "").join("").trim()
      : "";
    if (!text) continue;
    parts.push(text);
    if (typed.type === "character") {
      speakers.add(text.replace(/\s*\(.*\)$/, "").trim());
    }
  }

  return { speakers: Array.from(speakers), allText: parts.join(" ") };
}

function parseHeading(heading: string): {
  interiorExterior: AutoSceneBreakdown["interiorExterior"];
  locationName: string;
  timeOfDay: AutoSceneBreakdown["timeOfDay"];
} {
  const upper = heading.trim().toUpperCase();
  let interiorExterior: AutoSceneBreakdown["interiorExterior"] = "OTHER";
  let rest = upper;

  if (upper.startsWith("INT/EXT.") || upper.startsWith("INT./EXT.")) {
    interiorExterior = "INT/EXT";
    rest = upper.replace(/^INT\.?\/EXT\.?\s*/, "");
  } else if (upper.startsWith("INT.")) {
    interiorExterior = "INT";
    rest = upper.replace(/^INT\.\s*/, "");
  } else if (upper.startsWith("EXT.")) {
    interiorExterior = "EXT";
    rest = upper.replace(/^EXT\.\s*/, "");
  }

  const [locPart, timePart] = rest.split(/\s+-\s+/);
  const locationName = (locPart ?? "UNKNOWN LOCATION").trim();
  const timeRaw = (timePart ?? "").trim();

  let timeOfDay: AutoSceneBreakdown["timeOfDay"] = "OTHER";
  if (timeRaw.includes("NIGHT")) timeOfDay = "NIGHT";
  else if (timeRaw.includes("DAY")) timeOfDay = "DAY";
  else if (timeRaw.includes("DAWN")) timeOfDay = "DAWN";
  else if (timeRaw.includes("DUSK")) timeOfDay = "DUSK";
  else if (timeRaw.includes("CONTINUOUS")) timeOfDay = "CONTINUOUS";

  return { interiorExterior, locationName, timeOfDay };
}

export function runAutoProductionBreakdown(params: {
  scenes: SceneBreakdownInput[];
  knownPropNames?: string[];
  knownCharacterNames?: string[];
}): ProductionReportSummary {
  const knownProps = params.knownPropNames ?? [];
  const knownChars = params.knownCharacterNames ?? [];

  const charCounts = new Map<string, number>();
  const locCounts = new Map<string, number>();
  const propCounts = new Map<string, number>();

  let dayScenes = 0;
  let nightScenes = 0;
  let totalSec = 0;

  const sceneBreakdowns: AutoSceneBreakdown[] = params.scenes.map((scene) => {
    const parsed = parseHeading(scene.heading);
    const { speakers, allText } = extractBlockTexts(scene.screenplayBlocks);
    const lowerText = allText.toLowerCase();

    if (parsed.timeOfDay === "DAY") dayScenes += 1;
    if (parsed.timeOfDay === "NIGHT") nightScenes += 1;

    const charSet = new Set<string>(speakers);
    for (const c of knownChars) {
      if (lowerText.includes(c.toLowerCase())) charSet.add(c);
    }

    const props = knownProps.filter((p) => lowerText.includes(p.toLowerCase()));
    const vehicles = VEHICLE_KEYWORDS.filter((k) => lowerText.includes(k));
    const sfx = SFX_KEYWORDS.filter((k) => lowerText.includes(k));
    const extras = EXTRA_KEYWORDS.filter((k) => lowerText.includes(k));

    const wordCount = allText.split(/\s+/).filter(Boolean).length;
    const estimatedDurationSec =
      scene.estimatedDurationSec ?? Math.max(30, Math.round((wordCount / 180) * 60));
    totalSec += estimatedDurationSec;

    for (const c of charSet) charCounts.set(c, (charCounts.get(c) ?? 0) + 1);
    locCounts.set(parsed.locationName, (locCounts.get(parsed.locationName) ?? 0) + 1);
    for (const p of props) propCounts.set(p, (propCounts.get(p) ?? 0) + 1);

    const complexityPoints =
      (parsed.timeOfDay === "NIGHT" ? 2 : 0) +
      (parsed.interiorExterior === "EXT" ? 1 : 0) +
      vehicles.length * 2 +
      sfx.length * 2 +
      extras.length;

    const complexityScore: AutoSceneBreakdown["complexityScore"] =
      complexityPoints >= 4 ? "high" : complexityPoints >= 2 ? "medium" : "low";

    return {
      sceneId: scene.id,
      sceneNumber: scene.sceneNumber,
      heading: scene.heading,
      interiorExterior: parsed.interiorExterior,
      timeOfDay: parsed.timeOfDay,
      locationName: parsed.locationName,
      characters: Array.from(charSet),
      props,
      vehicles,
      sfx,
      extras,
      estimatedDurationSec,
      complexityScore,
    };
  });

  const toSorted = (map: Map<string, number>) =>
    Array.from(map.entries())
      .map(([name, sceneCount]) => ({ name, sceneCount }))
      .sort((a, b) => b.sceneCount - a.sceneCount);

  return {
    totalScenes: sceneBreakdowns.length,
    estimatedTotalDurationMin: Math.round((totalSec / 60) * 10) / 10,
    dayScenes,
    nightScenes,
    characterAppearances: toSorted(charCounts),
    locationUsage: toSorted(locCounts),
    propRequirements: toSorted(propCounts),
    highComplexityScenes: sceneBreakdowns.filter((s) => s.complexityScore === "high")
      .length,
    sceneBreakdowns,
  };
}
