"use client";

import type { FreeformShapeType } from "./board-engine-helpers";

export interface ExportableCard {
  x: number;
  y: number;
  width: number;
  height: number;
  title: string;
  subtitle?: string;
  color?: string;
  strokeColor?: string;
  textColor?: string;
  kind?: string;
  shapeType?: FreeformShapeType;
  fontSize?: number;
  fontWeight?: "normal" | "bold";
  imageUrl?: string | null;
}

export interface ExportableEdge {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  label?: string;
  color?: string;
}

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Renders board cards, shapes, text blocks, images, and connectors onto an
 * offscreen HTML5 Canvas and downloads as PNG or JPG.
 */
export async function exportBoardToImage(
  title: string,
  cards: ExportableCard[],
  edges: ExportableEdge[],
  format: "png" | "jpeg" = "png",
) {
  if (typeof document === "undefined") return;

  const width = 1400;
  const height = 900;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Archival paper background
  ctx.fillStyle = "#faf8f5";
  ctx.fillRect(0, 0, width, height);

  // Header
  ctx.fillStyle = "#1a1918";
  ctx.font = "bold 20px Georgia, serif";
  ctx.fillText(title, 32, 42);

  // Edges
  for (const edge of edges) {
    ctx.strokeStyle = edge.color ?? "#b44c32";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(edge.x1, edge.y1 + 60);
    ctx.lineTo(edge.x2, edge.y2 + 60);
    ctx.stroke();

    if (edge.label) {
      const mx = (edge.x1 + edge.x2) / 2;
      const my = (edge.y1 + edge.y2) / 2 + 54;
      ctx.fillStyle = "#57534e";
      ctx.font = "12px sans-serif";
      ctx.fillText(edge.label, mx - 20, my);
    }
  }

  // Cards, Shapes, Text, Images
  for (const card of cards) {
    const cx = card.x;
    const cy = card.y + 60;

    if (card.kind === "text") {
      const size = card.fontSize ?? 18;
      const weight = card.fontWeight === "bold" ? "bold " : "";
      ctx.fillStyle = card.textColor ?? "#1a1918";
      ctx.font = `${weight}${size}px sans-serif`;
      const lines = (card.subtitle || card.title).split("\n");
      lines.forEach((line, idx) => {
        ctx.fillText(line.slice(0, 80), cx + 6, cy + size + idx * (size + 6));
      });
      continue;
    }

    if (card.kind === "shape") {
      const fill = card.color ?? "#f3efe6";
      const stroke = card.strokeColor ?? "#1e3a5f";
      ctx.fillStyle = fill;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;

      ctx.beginPath();
      if (card.shapeType === "circle") {
        ctx.ellipse(
          cx + card.width / 2,
          cy + card.height / 2,
          card.width / 2,
          card.height / 2,
          0,
          0,
          Math.PI * 2,
        );
      } else if (card.shapeType === "diamond") {
        ctx.moveTo(cx + card.width / 2, cy);
        ctx.lineTo(cx + card.width, cy + card.height / 2);
        ctx.lineTo(cx + card.width / 2, cy + card.height);
        ctx.lineTo(cx, cy + card.height / 2);
        ctx.closePath();
      } else if (card.shapeType === "triangle") {
        ctx.moveTo(cx + card.width / 2, cy);
        ctx.lineTo(cx + card.width, cy + card.height);
        ctx.lineTo(cx, cy + card.height);
        ctx.closePath();
      } else if (card.shapeType === "pill") {
        const r = Math.min(card.width, card.height) / 2;
        ctx.roundRect(cx, cy, card.width, card.height, r);
      } else {
        ctx.roundRect(cx, cy, card.width, card.height, 8);
      }
      ctx.fill();
      ctx.stroke();

      if (card.title) {
        ctx.fillStyle = card.textColor ?? "#1a1918";
        ctx.font = "bold 13px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(
          card.title.slice(0, 32),
          cx + card.width / 2,
          cy + card.height / 2 + 5,
        );
        ctx.textAlign = "start";
      }
      continue;
    }

    if (card.kind === "image" && card.imageUrl) {
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#cfc8bc";
      ctx.lineWidth = 1.5;
      ctx.fillRect(cx, cy, card.width, card.height);
      ctx.strokeRect(cx, cy, card.width, card.height);

      const loaded = await loadImageSafe(card.imageUrl);
      if (loaded) {
        const imgH = Math.max(40, card.height - 28);
        ctx.drawImage(loaded, cx + 4, cy + 4, card.width - 8, imgH);
      }
      if (card.title) {
        ctx.fillStyle = "#1a1918";
        ctx.font = "12px sans-serif";
        ctx.fillText(card.title.slice(0, 30), cx + 8, cy + card.height - 8);
      }
      continue;
    }

    ctx.fillStyle = card.color ?? "#ffffff";
    ctx.strokeStyle = "#cfc8bc";
    ctx.lineWidth = 1.5;
    ctx.fillRect(cx, cy, card.width, card.height);
    ctx.strokeRect(cx, cy, card.width, card.height);

    ctx.fillStyle = "#1a1918";
    ctx.font = "bold 13px sans-serif";
    ctx.fillText(card.title.slice(0, 28), cx + 12, cy + 26);

    if (card.subtitle) {
      ctx.fillStyle = "#57534e";
      ctx.font = "11px sans-serif";
      ctx.fillText(card.subtitle.slice(0, 34), cx + 12, cy + 46);
    }
  }

  const mime = format === "jpeg" ? "image/jpeg" : "image/png";
  const url = canvas.toDataURL(mime, 0.92);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.${format === "jpeg" ? "jpg" : "png"}`;
  link.click();
}
