import { Node, mergeAttributes } from "@tiptap/core";
import type { MentionEntityType } from "@/lib/db/schema/mentions";

export interface EntityMentionAttrs {
  entityType: MentionEntityType;
  entityId: string;
  label: string;
  trigger: string;
  avatarUrl?: string | null;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    entityMention: {
      insertEntityMention: (attrs: EntityMentionAttrs) => ReturnType;
    };
  }
}

export const EntityMentionNode = Node.create({
  name: "entityMention",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      entityType: { default: "character" },
      entityId: { default: "" },
      label: { default: "" },
      trigger: { default: "@" },
      avatarUrl: { default: null },
    };
  },

  parseHTML() {
    return [{ tag: "span[data-entity-mention]" }];
  },

  renderHTML({ HTMLAttributes }) {
    const trigger = String(HTMLAttributes.trigger ?? "@");
    const label = String(HTMLAttributes.label ?? "");
    const avatarUrl = HTMLAttributes.avatarUrl as string | null | undefined;
    const entityType = String(HTMLAttributes.entityType ?? "character");
    const entityId = String(HTMLAttributes.entityId ?? "");

    const children: unknown[] = [];
    if (avatarUrl) {
      children.push([
        "img",
        {
          src: avatarUrl,
          alt: label,
          class: "sp-mention-avatar h-4 w-4 rounded-full object-cover",
        },
      ]);
    }
    children.push(["span", {}, `${trigger}${label}`]);

    return [
      "span",
      mergeAttributes(HTMLAttributes, {
        "data-entity-mention": "true",
        "data-entity-type": entityType,
        "data-entity-id": entityId,
        class: "sp-entity-mention",
      }),
      ...children,
    ] as unknown as readonly [string, ...unknown[]];
  },

  addCommands() {
    return {
      insertEntityMention:
        (attrs: EntityMentionAttrs) =>
        ({ chain }) => {
          return chain()
            .insertContent([
              { type: this.name, attrs },
              { type: "text", text: " " },
            ])
            .run();
        },
    };
  },
});
