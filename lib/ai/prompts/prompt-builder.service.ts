import "server-only";
import type { CopilotActionType } from "@/lib/validators/ai";
import type { FocusedStoryContext } from "../context/story-context.service";

const ACTION_INSTRUCTIONS: Record<CopilotActionType, string> = {
  continue_scene:
    "Continue the active screenplay scene naturally in standard screenplay format (Scene Heading, Action, Character, Parenthetical, Dialogue). Match the established character voices and visual tone.",
  polish_dialogue:
    "Tighten the dialogue for subtext, rhythm, and distinct character voices while preserving the scene's dramatic intent.",
  beat_sheet:
    "Break the active scene into a concise numbered dramatic beat sheet highlighting objective, obstacle, turn, and outcome.",
  scene_critique:
    "Provide constructive, specific editorial notes on pacing, dramatic conflict, visual storytelling, and character motivation.",
  chat:
    "Assist the screenwriter concisely and specifically using only the provided story context.",
  continue:
    "Continue writing seamlessly from the current beat in standard screenplay format while matching tone, pacing, and character voices.",
  rewrite:
    "Rewrite the selected excerpt with fresh phrasing and stronger dramatic clarity while preserving core plot beats.",
  expand:
    "Expand the selected beat with richer visual action, subtext, and sensory detail without padding.",
  shorten:
    "Tighten and compress the selected beat to maximize economy and impact without losing essential story information.",
  improve:
    "Elevate the craft, rhythm, and visual specificity of the selected excerpt while keeping the writer's voice intact.",
  translate:
    "Translate the selected excerpt accurately while preserving screenplay formatting, cultural nuance, and character register.",
  alternative:
    "Offer a bold, distinct alternative take on this beat that explores a different dramatic angle.",
  dialogue:
    "Sharpen the dialogue for subtext, natural cadence, and unmistakable character voice differentiation.",
  emotion:
    "Deepen the emotional resonance and vulnerability of the moment through behavior, subtext, and visual cues.",
  tension:
    "Heighten dramatic tension, stakes, and suspense through pacing, withheld information, and sharper conflict.",
  realism:
    "Ground the beat in authentic, lived-in human behavior, practical detail, and believable dialogue.",
  cinematic:
    "Make the action lines more visual, filmic, and camera-ready — show rather than tell.",
};

export function buildCopilotPrompts(params: {
  actionType: CopilotActionType;
  userPrompt: string;
  selectedText?: string;
  context: FocusedStoryContext;
}): { systemPrompt: string; userPrompt: string } {
  const { actionType, userPrompt, selectedText, context } = params;

  const systemPrompt = [
    "You are Scriptoria Copilot, a seasoned screenwriting collaborator.",
    "Never invent contradictions against established characters, locations, or canonical story facts.",
    ACTION_INSTRUCTIONS[actionType],
  ].join("\n\n");

  const sections: string[] = [];

  if (context.approvedMemories.length > 0) {
    sections.push(
      `## Canonical Story Facts\n${context.approvedMemories.map((m) => `- ${m}`).join("\n")}`,
    );
  }

  if (context.linkedCharacters.length > 0) {
    const chars = context.linkedCharacters
      .map(
        (c) =>
          `- ${c.name} (${c.role})${c.arc ? ` | Arc: ${c.arc}` : ""}${
            c.voiceNotes ? ` | Voice: ${c.voiceNotes}` : ""
          }`,
      )
      .join("\n");
    sections.push(`## Linked Characters\n${chars}`);
  }

  if (context.linkedLocations.length > 0) {
    const locs = context.linkedLocations
      .map(
        (l) =>
          `- ${l.interiorExterior}. ${l.name}${
            l.atmosphereNotes ? ` | Atmosphere: ${l.atmosphereNotes}` : ""
          }`,
      )
      .join("\n");
    sections.push(`## Linked Locations\n${locs}`);
  }

  if (context.previousScene) {
    sections.push(
      `## Previous Scene (${context.previousScene.heading})\n${context.previousScene.text}`,
    );
  }

  sections.push(
    `## Active Scene (${context.activeScene.heading})\n${context.activeScene.text}`,
  );

  if (context.nextScene) {
    sections.push(
      `## Next Scene (${context.nextScene.heading})\n${context.nextScene.text}`,
    );
  }

  if (selectedText) {
    sections.push(`## Selected Excerpt\n${selectedText}`);
  }

  if (userPrompt) {
    sections.push(`## Writer Request\n${userPrompt}`);
  }

  return {
    systemPrompt,
    userPrompt: sections.join("\n\n"),
  };
}
