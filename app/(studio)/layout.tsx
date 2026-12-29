import { Suspense } from "react";
import { StudioShell } from "@/components/layout/studio-shell";

export default function StudioLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
      <StudioShell>{children}</StudioShell>
    </Suspense>
  );
}
