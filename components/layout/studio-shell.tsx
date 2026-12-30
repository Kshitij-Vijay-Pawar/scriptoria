"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Brain,
  Clock,
  Download,
  Film,
  FolderKanban,
  GitCommitHorizontal,
  Image as ImageIcon,
  KeyRound,
  LayoutDashboard,
  MapPin,
  Menu,
  Moon,
  PanelLeft,
  PanelRight,
  Settings,
  Shield,
  ShieldAlert,
  Sliders,
  Sparkles,
  Sun,
  Users,
} from "lucide-react";
import { authClient } from "@/lib/auth/client";
import { BrandLogo } from "@/components/ui/brand-logo";
import { Button } from "@/components/ui";
import { cn, getDefaultAvatarUrl } from "@/lib/utils";
import { useEditorStore } from "@/stores/use-editor-store";
import { useAiStatus } from "@/features/ai/hooks/use-ai-status";
import { STUDIO_HEADER_SLOT_ID } from "./studio-header-portal";

const SIDEBAR_GROUPS = [
  {
    label: "Story Development",
    items: [
      { slug: "write", label: "Screenplay Editor", icon: Film },
      { slug: "review", label: "Read & Notes", icon: BookOpen },
      { slug: "boards", label: "Visual Story Boards", icon: LayoutDashboard },
      { slug: "characters", label: "Character Bible", icon: Users },
      { slug: "locations", label: "Locations", icon: MapPin },
      { slug: "timeline", label: "Story Timeline", icon: Clock },
      { slug: "visuals", label: "Moodboards & Assets", icon: ImageIcon },
    ],
  },
  {
    label: "AI Studio",
    items: [
      { slug: "memory", label: "Story Memory", icon: Brain },
      { slug: "continuity", label: "Continuity Checker", icon: ShieldAlert },
      { slug: "image-studio", label: "Image Studio", icon: Sparkles },
    ],
  },
  {
    label: "Management",
    items: [
      { slug: "history", label: "Version History", icon: GitCommitHorizontal },
      { slug: "exports", label: "Export Center", icon: Download },
      { slug: "settings", label: "Story Settings", icon: Settings },
    ],
  },
] as const;

export function StudioShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { aiConfigured } = useAiStatus();
  const theme = useEditorStore((state) => state.theme);
  const toggleTheme = useEditorStore((state) => state.toggleTheme);

  React.useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.dataset.theme = theme;
    }
  }, [theme]);
  const leftSidebarMode = useEditorStore((state) => state.leftSidebarMode);
  const setLeftSidebarMode = useEditorStore((state) => state.setLeftSidebarMode);
  const cycleLeftSidebarMode = useEditorStore(
    (state) => state.cycleLeftSidebarMode,
  );
  const rightPanelOpen = useEditorStore((state) => state.rightPanelOpen);
  const toggleRightPanel = useEditorStore((state) => state.toggleRightPanel);
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);

  // Close mobile drawer automatically on route navigation
  React.useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname]);

  function handleLeftLayoutClick() {
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setMobileNavOpen((prev) => !prev);
    } else {
      cycleLeftSidebarMode();
    }
  }

  const isIconsOnly = leftSidebarMode === "icons";

  const session = authClient.useSession();
  const user = session.data?.user;
  const avatarSrc =
    user?.image ||
    getDefaultAvatarUrl(user?.id || user?.email || user?.name || "Felix");

  const projectMatch = pathname.match(/^\/studio\/([^/]+)(?:\/([^/]+))?/);
  const activeProjectId = projectMatch?.[1] ?? null;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-canvas text-ink-primary">
      <header className="z-30 flex h-12 shrink-0 items-center justify-between gap-2 border-b border-border-subtle bg-elevated/95 px-3 backdrop-blur-xs">
        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMobileNavOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            className="h-8 w-8 lg:hidden"
          >
            <Menu className="h-4 w-4" />
          </Button>
          <Link
            href="/studio"
            className="flex items-center gap-2 text-ink-primary"
          >
            <BrandLogo className="h-5 w-5 shrink-0" />
            <span className="hidden font-serif text-base tracking-tight sm:inline">
              Scriptoria
            </span>
          </Link>
        </div>

        {/* Single-header workspace slot (Screenplay / Review toolbars portal here) */}
        <div
          id={STUDIO_HEADER_SLOT_ID}
          className="flex min-w-0 flex-1 items-center justify-between gap-2 overflow-x-auto px-1"
        />

        <div className="flex shrink-0 items-center gap-1.5">
          {/* VS Code-style Layout Controls (Top-Right) */}
          <div className="hidden items-center gap-0.5 rounded-md border border-border-subtle bg-surface p-0.5 lg:flex">
            <button
              type="button"
              onClick={handleLeftLayoutClick}
              title={`Left Sidebar: ${leftSidebarMode === "expanded"
                ? "Icon + Name (click for Icons Only)"
                : leftSidebarMode === "icons"
                  ? "Icons Only (click to Hide)"
                  : "Hidden (click to Show)"
                }`}
              aria-label="Toggle Left Sidebar"
              className={cn(
                "rounded-xs p-1.5 transition-colors cursor-pointer",
                leftSidebarMode !== "hidden"
                  ? "bg-elevated text-ink-primary shadow-2xs"
                  : "text-ink-muted hover:text-ink-primary",
              )}
            >
              <PanelLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={toggleRightPanel}
              title={
                rightPanelOpen
                  ? "Hide Right Sidebar (View & Links / AI Copilot)"
                  : "Show Right Sidebar (View & Links / AI Copilot)"
              }
              aria-label="Toggle Right Sidebar"
              className={cn(
                "rounded-xs p-1.5 transition-colors cursor-pointer",
                rightPanelOpen
                  ? "bg-elevated text-ink-primary shadow-2xs"
                  : "text-ink-muted hover:text-ink-primary",
              )}
            >
              <PanelRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <Button
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            title={theme === "darkroom" ? "Switch to Ink on Paper" : "Switch to Darkroom"}
            className="h-8 w-8"
          >
            {theme === "darkroom" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </Button>

          <Link
            href="/settings/profile"
            title={user?.name || user?.email || "Profile Settings"}
            aria-label="Profile Settings"
            className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border-subtle bg-surface transition-colors hover:border-accent-ink"
          >
            <img
              src={avatarSrc}
              alt={user?.name || "Writer avatar"}
              className="h-full w-full object-cover"
            />
          </Link>
        </div>
      </header>

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {mobileNavOpen ? (
          <div
            onClick={() => setMobileNavOpen(false)}
            className="fixed inset-0 top-12 z-30 bg-black/40 backdrop-blur-[1px] lg:hidden"
            aria-hidden="true"
          />
        ) : null}

        <aside
          className={cn(
            "flex shrink-0 flex-col border-r border-border-subtle bg-surface transition-all duration-200",
            "fixed bottom-0 left-0 top-12 z-40 w-64 lg:static lg:z-auto",
            mobileNavOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
            leftSidebarMode === "expanded" && "lg:w-60",
            leftSidebarMode === "icons" && "lg:w-14",
            leftSidebarMode === "hidden" && "lg:hidden",
          )}
        >
          <div className={cn("flex-1 overflow-y-auto py-4", isIconsOnly ? "px-1.5" : "px-3")}>
            <nav className="space-y-5">
              <div>
                {!isIconsOnly ? (
                  <p className="px-2.5 text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                    Workspace
                  </p>
                ) : null}
                <div className={cn("space-y-0.5", !isIconsOnly && "mt-2")}>
                  <Link
                    href="/studio"
                    title="My Movies"
                    className={cn(
                      "flex items-center rounded-md text-sm transition-colors",
                      isIconsOnly
                        ? "justify-center p-2"
                        : "gap-2.5 px-2.5 py-1.5",
                      pathname === "/studio"
                        ? "bg-elevated font-medium text-ink-primary shadow-2xs"
                        : "text-ink-secondary hover:bg-elevated/60 hover:text-ink-primary",
                    )}
                  >
                    <FolderKanban className="h-4 w-4 shrink-0" />
                    {!isIconsOnly ? <span>My Movies</span> : null}
                  </Link>
                  <Link
                    href="/feed"
                    title="Read Scripts Feed"
                    className={cn(
                      "flex items-center rounded-md text-sm text-ink-secondary transition-colors hover:bg-elevated/60 hover:text-ink-primary",
                      isIconsOnly
                        ? "justify-center p-2"
                        : "gap-2.5 px-2.5 py-1.5",
                    )}
                  >
                    <BookOpen className="h-4 w-4 shrink-0" />
                    {!isIconsOnly ? <span>Read Scripts Feed</span> : null}
                  </Link>
                </div>
              </div>

              {activeProjectId
                ? SIDEBAR_GROUPS.filter(
                    (group) => aiConfigured || group.label !== "AI Studio",
                  ).map((group) => (
                  <div key={group.label}>
                    {!isIconsOnly ? (
                      <p className="px-2.5 text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                        {group.label}
                      </p>
                    ) : (
                      <div className="mx-2 my-2 border-t border-border-subtle" />
                    )}
                    <div className={cn("space-y-0.5", !isIconsOnly && "mt-2")}>
                      {group.items.map((mod) => {
                        const href = `/studio/${activeProjectId}/${mod.slug}`;
                        const Icon = mod.icon;
                        const isActive = pathname.startsWith(href);
                        return (
                          <Link
                            key={mod.slug}
                            href={href}
                            title={mod.label}
                            className={cn(
                              "flex items-center rounded-md text-sm transition-colors",
                              isIconsOnly
                                ? "justify-center p-2"
                                : "gap-2.5 px-2.5 py-1.5",
                              isActive
                                ? "bg-elevated font-medium text-ink-primary shadow-2xs"
                                : "text-ink-secondary hover:bg-elevated/60 hover:text-ink-primary",
                            )}
                          >
                            <Icon className="h-4 w-4 shrink-0" />
                            {!isIconsOnly ? <span>{mod.label}</span> : null}
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                ))
                : null}

              <div>
                {!isIconsOnly ? (
                  <p className="px-2.5 text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                    Settings
                  </p>
                ) : (
                  <div className="mx-2 my-2 border-t border-border-subtle" />
                )}
                <div className={cn("space-y-0.5", !isIconsOnly && "mt-2")}>
                  {[
                    { href: "/settings/profile", label: "Profile", icon: Settings },
                    { href: "/settings/editor", label: "Editor & Themes", icon: Sliders },
                    { href: "/settings/ai", label: "AI Settings (BYOK)", icon: KeyRound },
                    { href: "/settings/security", label: "Security", icon: Shield },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        title={item.label}
                        className={cn(
                          "flex items-center rounded-md text-sm transition-colors",
                          isIconsOnly
                            ? "justify-center p-2"
                            : "gap-2.5 px-2.5 py-1.5",
                          pathname === item.href
                            ? "bg-elevated font-medium text-ink-primary shadow-2xs"
                            : "text-ink-secondary hover:bg-elevated/60 hover:text-ink-primary",
                        )}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        {!isIconsOnly ? <span>{item.label}</span> : null}
                      </Link>
                    );
                  })}
                </div>
              </div>
            </nav>
          </div>

          {/* 3-Mode Left Sidebar Switcher (Icon+Name / Icons Only / Hide) */}
          <div className="hidden border-t border-border-subtle p-2 lg:block">
            {isIconsOnly ? (
              <button
                type="button"
                onClick={cycleLeftSidebarMode}
                title="Switch sidebar mode (currently Icons Only — click to Hide)"
                className="flex w-full items-center justify-center rounded-md p-1.5 text-ink-muted hover:bg-elevated hover:text-ink-primary cursor-pointer"
              >
                <PanelLeft className="h-4 w-4" />
              </button>
            ) : (
              <div className="grid grid-cols-3 gap-1 rounded-md border border-border-subtle bg-elevated p-0.5 text-[10px] font-medium">
                {(
                  [
                    { id: "expanded", label: "Full" },
                    { id: "icons", label: "Icons" },
                    { id: "hidden", label: "Hide" },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setLeftSidebarMode(mode.id)}
                    className={cn(
                      "rounded-xs py-1 text-center transition-colors cursor-pointer",
                      leftSidebarMode === mode.id
                        ? "bg-surface text-ink-primary shadow-2xs"
                        : "text-ink-muted hover:text-ink-primary",
                    )}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>

        <main className="min-w-0 flex-1 overflow-y-auto px-3 py-4 sm:px-6 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
