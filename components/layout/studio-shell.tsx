"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Brain,
  Clock,
  Feather,
  Film,
  FolderKanban,
  GitFork,
  Image as ImageIcon,
  LayoutGrid,
  LogOut,
  MapPin,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Shield,
  Sun,
  Users,
} from "lucide-react";
import { authClient } from "@/lib/auth/client";
import { Button } from "@/components/ui";
import { cn } from "@/lib/utils";
import { useEditorStore } from "@/stores/use-editor-store";

const PROJECT_MODULES = [
  { slug: "write", label: "Write", icon: Film },
  { slug: "characters", label: "Characters", icon: Users },
  { slug: "relationships", label: "Relationships", icon: GitFork },
  { slug: "locations", label: "Locations", icon: MapPin },
  { slug: "visuals", label: "Visuals", icon: ImageIcon },
  { slug: "storyboard", label: "Storyboard", icon: LayoutGrid },
  { slug: "memory", label: "Memory", icon: Brain },
  { slug: "timeline", label: "Timeline", icon: Clock },
] as const;

export function StudioShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const theme = useEditorStore((state) => state.theme);
  const toggleTheme = useEditorStore((state) => state.toggleTheme);
  const leftSidebarOpen = useEditorStore((state) => state.leftSidebarOpen);
  const toggleLeftSidebar = useEditorStore((state) => state.toggleLeftSidebar);

  const session = authClient.useSession();
  const user = session.data?.user;

  const projectMatch = pathname.match(/^\/studio\/([^/]+)/);
  const activeProjectId = projectMatch?.[1] ?? null;

  async function handleSignOut() {
    await authClient.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink-primary">
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border-subtle bg-elevated/95 px-4 backdrop-blur-xs">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleLeftSidebar}
            aria-label={leftSidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
          >
            {leftSidebarOpen ? (
              <PanelLeftClose className="h-4 w-4" />
            ) : (
              <PanelLeftOpen className="h-4 w-4" />
            )}
          </Button>
          <Link
            href="/studio"
            className="flex items-center gap-2 text-ink-primary"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-md border border-border-subtle bg-surface text-accent-ink">
              <Feather className="h-3.5 w-3.5" />
            </span>
            <span className="font-serif text-lg tracking-tight">Scriptoria</span>
          </Link>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={toggleTheme}
            aria-label="Toggle theme"
          >
            {theme === "darkroom" ? (
              <>
                <Sun className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Ink on Paper</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Darkroom</span>
              </>
            )}
          </Button>

          <Link
            href="/settings/profile"
            className="hidden items-center gap-2 rounded-md border border-border-subtle bg-surface px-2.5 py-1 text-xs text-ink-secondary hover:text-ink-primary sm:inline-flex"
          >
            <span>{user?.name || user?.email || "Writer"}</span>
          </Link>

          <Button
            variant="ghost"
            size="icon"
            onClick={handleSignOut}
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </header>

      <div className="flex flex-1">
        {leftSidebarOpen ? (
          <aside className="w-56 shrink-0 border-r border-border-subtle bg-surface px-3 py-4">
            <nav className="space-y-6">
              <div>
                <p className="px-2.5 text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                  Workspace
                </p>
                <div className="mt-2 space-y-0.5">
                  <Link
                    href="/studio"
                    className={cn(
                      "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm transition-colors",
                      pathname === "/studio"
                        ? "bg-elevated font-medium text-ink-primary shadow-2xs"
                        : "text-ink-secondary hover:bg-elevated/60 hover:text-ink-primary",
                    )}
                  >
                    <FolderKanban className="h-4 w-4" />
                    <span>Projects</span>
                  </Link>
                </div>
              </div>

              {activeProjectId ? (
                <div>
                  <p className="px-2.5 text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                    Project Modules
                  </p>
                  <div className="mt-2 space-y-0.5">
                    {PROJECT_MODULES.map((mod) => {
                      const href = `/studio/${activeProjectId}/${mod.slug}`;
                      const Icon = mod.icon;
                      const isActive = pathname.startsWith(href);
                      return (
                        <Link
                          key={mod.slug}
                          href={href}
                          className={cn(
                            "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm transition-colors",
                            isActive
                              ? "bg-elevated font-medium text-ink-primary shadow-2xs"
                              : "text-ink-secondary hover:bg-elevated/60 hover:text-ink-primary",
                          )}
                        >
                          <Icon className="h-4 w-4" />
                          <span>{mod.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              <div>
                <p className="px-2.5 text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                  Settings
                </p>
                <div className="mt-2 space-y-0.5">
                  <Link
                    href="/settings/profile"
                    className={cn(
                      "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm transition-colors",
                      pathname === "/settings/profile"
                        ? "bg-elevated font-medium text-ink-primary shadow-2xs"
                        : "text-ink-secondary hover:bg-elevated/60 hover:text-ink-primary",
                    )}
                  >
                    <Settings className="h-4 w-4" />
                    <span>Profile</span>
                  </Link>
                  <Link
                    href="/settings/security"
                    className={cn(
                      "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm transition-colors",
                      pathname === "/settings/security"
                        ? "bg-elevated font-medium text-ink-primary shadow-2xs"
                        : "text-ink-secondary hover:bg-elevated/60 hover:text-ink-primary",
                    )}
                  >
                    <Shield className="h-4 w-4" />
                    <span>Security</span>
                  </Link>
                </div>
              </div>
            </nav>
          </aside>
        ) : null}

        <main className="flex-1 overflow-y-auto px-6 py-8">{children}</main>
      </div>
    </div>
  );
}
