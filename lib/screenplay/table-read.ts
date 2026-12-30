export interface TableReadCue {
  index: number;
  speaker: string;
  blockType: string;
  text: string;
  pitch: number;
  rateMultiplier: number;
}

const CHARACTER_PITCH_POOL = [0.85, 1.15, 0.95, 1.25, 0.78, 1.08];

/**
 * Extracts spoken cues from Tiptap screenplay JSON blocks and assigns
 * distinct deterministic voice pitch profiles per character so the writer
 * can hear dialogue rhythm and voice differentiation during Table Read.
 */
export function buildTableReadQueue(
  screenplayBlocks: Record<string, unknown> | null | undefined,
): TableReadCue[] {
  if (!screenplayBlocks || typeof screenplayBlocks !== "object") return [];
  const content = (screenplayBlocks as { content?: unknown }).content;
  if (!Array.isArray(content)) return [];

  const speakerPitchMap = new Map<string, number>();
  const cues: TableReadCue[] = [];
  let activeSpeaker = "NARRATOR";

  for (let i = 0; i < content.length; i += 1) {
    const node = content[i] as {
      type?: string;
      content?: Array<{ text?: string }>;
    };
    const text = Array.isArray(node?.content)
      ? node.content.map((c) => c?.text ?? "").join("").trim()
      : "";
    if (!text) continue;

    const blockType = node.type ?? "action";
    if (blockType === "character") {
      activeSpeaker = text.replace(/\s*\(.*\)$/, "").trim().toUpperCase();
      if (!speakerPitchMap.has(activeSpeaker)) {
        const pitch =
          CHARACTER_PITCH_POOL[
            speakerPitchMap.size % CHARACTER_PITCH_POOL.length
          ] ?? 1.0;
        speakerPitchMap.set(activeSpeaker, pitch);
      }
      continue;
    }

    if (blockType === "dialogue") {
      cues.push({
        index: i,
        speaker: activeSpeaker,
        blockType,
        text,
        pitch: speakerPitchMap.get(activeSpeaker) ?? 1.0,
        rateMultiplier: 1.0,
      });
    } else if (blockType === "sceneHeading" || blockType === "action") {
      activeSpeaker = "NARRATOR";
      cues.push({
        index: i,
        speaker: "NARRATOR",
        blockType,
        text,
        pitch: 1.0,
        rateMultiplier: 0.96,
      });
    }
  }

  return cues;
}
