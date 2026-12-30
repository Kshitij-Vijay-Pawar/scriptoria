import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getDefaultAvatarUrl(seed?: string | null): string {
  const safeSeed = encodeURIComponent((seed ?? "").trim() || "Felix");
  return `https://api.dicebear.com/11.x/avataaars/svg?seed=${safeSeed}`;
}
