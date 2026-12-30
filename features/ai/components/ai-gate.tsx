"use client";

import * as React from "react";
import Link from "next/link";
import { KeyRound } from "lucide-react";
import { buttonVariants, EmptyState, Skeleton } from "@/components/ui";
import { useAiStatus } from "@/features/ai/hooks/use-ai-status";
import { cn } from "@/lib/utils";

export function AiGate({ children }: { children: React.ReactNode }) {
  const { aiConfigured, isLoading } = useAiStatus();

  if (isLoading) {
    return <Skeleton className="mx-auto h-64 max-w-4xl" />;
  }

  if (!aiConfigured) {
    return (
      <div className="mx-auto max-w-xl py-12">
        <EmptyState
          icon={<KeyRound className="h-5 w-5" />}
          title="Connect a working AI API key to unlock AI features"
          description="AI pages, Copilot, Story Memory, Continuity AI checks, and Image Studio stay hidden until you add and verify an API key in AI Settings."
          action={
            <Link
              href="/settings/ai"
              className={cn(buttonVariants({ variant: "primary", size: "sm" }))}
            >
              <KeyRound className="h-4 w-4" />
              Open AI Settings
            </Link>
          }
        />
      </div>
    );
  }

  return <>{children}</>;
}
