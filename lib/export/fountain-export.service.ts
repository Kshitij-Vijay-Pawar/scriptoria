import "server-only";
import type { ScriptTree } from "@/lib/screenplay/script.service";

interface TiptapNode {
  type?: string;
  text?: string;
  content?: TiptapNode[];
}

function extractText(node: TiptapNode): string {
  if (typeof node.text === "string") return node.text;
  if (!Array.isArray(node.content)) return "";
  return node.content.map(extractText).join("");
}

/**
 * Serializes a ScriptTree into spec-compliant Fountain (.fountain) plain text.
 */
export function generateFountain(script: ScriptTree): string {
  const lines: string[] = [];

  // Fountain Title Page metadata
  lines.push(`Title: ${script.title}`);
  if (script.subtitle) lines.push(`Credit: ${script.subtitle}`);
  if (script.writtenBy) lines.push(`Author: ${script.writtenBy}`);
  if (script.contactInfo) {
    lines.push(`Contact: ${script.contactInfo.replace(/\n/g, " / ")}`);
  }
  lines.push(`Draft date: Draft ${script.draftNumber}`);
  lines.push("");

  const allScenes = script.acts.flatMap((act) =>
    act.sequences.flatMap((seq) => seq.scenes),
  );

  for (const scene of allScenes) {
    const doc = scene.screenplayBlocks as unknown as TiptapNode;
    const blocks = Array.isArray(doc?.content) ? doc.content : [];

    for (const block of blocks) {
      const text = extractText(block).trim();
      if (!text) continue;

      switch (block.type) {
        case "sceneHeading": {
          const upper = text.toUpperCase();
          const hasPrefix = /^(INT|EXT|EST|INT\.\/EXT|I\/E)\b/.test(upper);
          lines.push(hasPrefix ? upper : `.${upper}`);
          lines.push("");
          break;
        }
        case "character":
          lines.push(text.toUpperCase());
          break;
        case "parenthetical":
          lines.push(text.startsWith("(") ? text : `(${text})`);
          break;
        case "dialogue":
          lines.push(text);
          lines.push("");
          break;
        case "transition": {
          const upper = text.toUpperCase();
          lines.push(upper.endsWith("TO:") ? upper : `> ${upper}`);
          lines.push("");
          break;
        }
        default:
          lines.push(text);
          lines.push("");
          break;
      }
    }
  }

  return `${lines.join("\n").trimEnd()}\n`;
}
