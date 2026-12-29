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

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

const FDX_TYPE_MAP: Record<string, string> = {
  sceneHeading: "Scene Heading",
  action: "Action",
  character: "Character",
  parenthetical: "Parenthetical",
  dialogue: "Dialogue",
  transition: "Transition",
};

/**
 * Serializes a ScriptTree into valid Final Draft (.fdx) XML.
 */
export function generateFdx(script: ScriptTree): string {
  const paragraphs: string[] = [];

  const allScenes = script.acts.flatMap((act) =>
    act.sequences.flatMap((seq) => seq.scenes),
  );

  for (const scene of allScenes) {
    const doc = scene.screenplayBlocks as unknown as TiptapNode;
    const blocks = Array.isArray(doc?.content) ? doc.content : [];

    for (const block of blocks) {
      const text = extractText(block).trim();
      if (!text) continue;

      const fdxType = FDX_TYPE_MAP[block.type ?? "action"] ?? "Action";
      const normalizedText =
        block.type === "sceneHeading" ||
        block.type === "character" ||
        block.type === "transition"
          ? text.toUpperCase()
          : text;

      const numberAttr =
        block.type === "sceneHeading" && scene.sceneNumber
          ? ` Number="${escapeXml(scene.sceneNumber)}"`
          : "";

      paragraphs.push(
        `    <Paragraph Type="${fdxType}"${numberAttr}><Text>${escapeXml(
          normalizedText,
        )}</Text></Paragraph>`,
      );
    }
  }

  return [
    `<?xml version="1.0" encoding="UTF-8" standalone="no" ?>`,
    `<FinalDraft DocumentType="Script" Template="No" Version="5">`,
    `  <Content>`,
    ...paragraphs,
    `  </Content>`,
    `  <TitlePage>`,
    `    <Content>`,
    `      <Paragraph Alignment="Center"><Text>${escapeXml(script.title.toUpperCase())}</Text></Paragraph>`,
    `      <Paragraph Alignment="Center"><Text>Written by</Text></Paragraph>`,
    `      <Paragraph Alignment="Center"><Text>${escapeXml(script.writtenBy || "Anonymous")}</Text></Paragraph>`,
    `    </Content>`,
    `  </TitlePage>`,
    `</FinalDraft>`,
    "",
  ].join("\n");
}
