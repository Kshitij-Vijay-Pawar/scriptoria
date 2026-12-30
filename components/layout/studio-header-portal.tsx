"use client";

import * as React from "react";
import { createPortal } from "react-dom";

export const STUDIO_HEADER_SLOT_ID = "studio-header-slot";

/**
 * Portals workspace toolbar controls into the single top StudioShell header
 * so there is never a stacked second header bar.
 */
export function StudioHeaderPortal({
  children,
}: {
  children: React.ReactNode;
}) {
  const [slot, setSlot] = React.useState<HTMLElement | null>(null);

  React.useEffect(() => {
    setSlot(document.getElementById(STUDIO_HEADER_SLOT_ID));
  }, []);

  if (!slot) return null;
  return createPortal(children, slot);
}
