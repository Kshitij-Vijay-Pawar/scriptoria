"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  Brain,
  Clock,
  Download,
  Film,
  FolderKanban,
  GitCommitHorizontal,
  GitFork,
  Globe,
  Image as ImageIcon,
  KeyRound,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  MapPin,
  MessageSquare,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Radar,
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
import { cn } from "@/lib/utils";
import { useEditorStore } from "@/stores/use-editor-store";

type IdeEnvironment = "write" | "visualize" | "publish";

const ENVIRONMENTS: Array<{
  key: IdeEnvironment;
  label: string;
  defaultSlug: string;
  slugs: string[];
}> = [
  {
    key: "write",
    label: "WRITE",
    defaultSlug: "write",
    slugs: [
      "write",
      "review",
      "characters",
      "relationships",
      "locations",
      "world",
      "timeline",
      "trackers",
      "conversations",
      "memory",
      "continuity",
    ],
  },
  {
    key: "visualize",
    label: "VISUALIZE",
    defaultSlug: "boards",
    slugs: ["boards", "visuals", "storyboard", "image-studio"],
  },
  {
    key: "publish",
    label: "PUBLISH",
    defaultSlug: "exports",
    slugs: ["exports", "history", "settings"],
  },
];

const SIDEBAR_GROUPS = [
  {
    label: "Story Development",
    items: [
      { slug: "write", label: "Screenplay Editor", icon: Film },
      { slug: "review", label: "Read & Notes", icon: BookOpen },
      { slug: "boards", label: "Visual Story Boards", icon: LayoutDashboard },
      { slug: "characters", label: "Character Bible", icon: Users },
      { slug: "relationships", label: "Relationship Map", icon: GitFork },
      { slug: "locations", label: "Locations", icon: MapPin },
      { slug: "world", label: "World-Building", icon: Globe },
      { slug: "timeline", label: "Story Timeline", icon: Clock },
      { slug: "trackers", label: "Story Trackers", icon: Radar },
      { slug: "visuals", label: "Moodboards & Assets", icon: ImageIcon },
      { slug: "storyboard", label: "Storyboard", icon: LayoutGrid },
    ],
  },
  {
    label: "AI Studio",
    items: [
      { slug: "conversations", label: "AI Conversations", icon: MessageSquare },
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
  const router = useRouter();
  const theme = useEditorStore((state) => state.theme);
  const toggleTheme = useEditorStore((state) => state.toggleTheme);

  React.useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.dataset.theme = theme;
    }
  }, [theme]);
  const leftSidebarOpen = useEditorStore((state) => state.leftSidebarOpen);
  const toggleLeftSidebar = useEditorStore((state) => state.toggleLeftSidebar);
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);

  // Close mobile drawer automatically on route navigation
  React.useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname]);

  function handleSidebarButtonClick() {
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setMobileNavOpen((prev) => !prev);
    } else {
      toggleLeftSidebar();
    }
  }

  const session = authClient.useSession();
  const user = session.data?.user;

  const projectMatch = pathname.match(/^\/studio\/([^/]+)(?:\/([^/]+))?/);
  const activeProjectId = projectMatch?.[1] ?? null;
  const activeSlug = projectMatch?.[2] ?? "write";

  const activeEnv: IdeEnvironment =
    ENVIRONMENTS.find((env) => env.slugs.includes(activeSlug))?.key ?? "write";

  async function handleSignOut() {
    await authClient.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-canvas text-ink-primary">
      <header className="z-30 flex h-14 shrink-0 items-center justify-between border-b border-border-subtle bg-elevated/95 px-4 backdrop-blur-xs">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={handleSidebarButtonClick}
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
            <BrandLogo className="h-6 w-6 shrink-0" />
            <span className="font-serif text-lg tracking-tight">Scriptoria</span>
          </Link>
        </div>

        {activeProjectId ? (
          <nav
            aria-label="Creative Environments"
            className="hidden items-center gap-1 rounded-lg border border-border-subtle bg-surface p-1 md:flex"
          >
            {ENVIRONMENTS.map((env) => (
              <Link
                key={env.key}
                href={`/studio/${activeProjectId}/${env.defaultSlug}`}
                className={cn(
                  "rounded-md px-3 py-1 text-xs font-medium tracking-wider transition-colors",
                  activeEnv === env.key
                    ? "bg-elevated text-ink-primary shadow-2xs"
                    : "text-ink-secondary hover:text-ink-primary",
                )}
              >
                {env.label}
              </Link>
            ))}
          </nav>
        ) : null}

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

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {mobileNavOpen ? (
          <div
            onClick={() => setMobileNavOpen(false)}
            className="fixed inset-0 top-14 z-30 bg-black/40 backdrop-blur-[1px] lg:hidden"
            aria-hidden="true"
          />
        ) : null}

        <aside
          className={cn(
            "w-64 shrink-0 overflow-y-auto border-r border-border-subtle bg-surface px-3 py-4 transition-transform duration-200",
            "fixed bottom-0 left-0 top-14 z-40 lg:static lg:z-auto lg:w-60",
            mobileNavOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
            !leftSidebarOpen && "lg:hidden",
          )}
        >
            <nav className="space-y-5">
              {activeProjectId ? (
                <div className="grid grid-cols-3 gap-1 rounded-md border border-border-subtle bg-elevated p-1 md:hidden">
                  {ENVIRONMENTS.map((env) => (
                    <Link
                      key={env.key}
                      href={`/studio/${activeProjectId}/${env.defaultSlug}`}
                      className={cn(
                        "rounded-sm px-2 py-1 text-center text-[11px] font-medium tracking-wider transition-colors",
                        activeEnv === env.key
                          ? "bg-surface text-ink-primary shadow-2xs"
                          : "text-ink-secondary hover:text-ink-primary",
                      )}
                    >
                      {env.label}
                    </Link>
                  ))}
                </div>
              ) : null}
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
                    <span>My Movies</span>
                  </Link>
                  <Link
                    href="/feed"
                    className="flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm text-ink-secondary transition-colors hover:bg-elevated/60 hover:text-ink-primary"
                  >
                    <BookOpen className="h-4 w-4" />
                    <span>Read Scripts Feed</span>
                  </Link>
                </div>
              </div>

              {activeProjectId
                ? SIDEBAR_GROUPS.map((group) => (
                    <div key={group.label}>
                      <p className="px-2.5 text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                        {group.label}
                      </p>
                      <div className="mt-2 space-y-0.5">
                        {group.items.map((mod) => {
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
                  ))
                : null}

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
                    href="/settings/editor"
                    className={cn(
                      "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm transition-colors",
                      pathname === "/settings/editor"
                        ? "bg-elevated font-medium text-ink-primary shadow-2xs"
                        : "text-ink-secondary hover:bg-elevated/60 hover:text-ink-primary",
                    )}
                  >
                    <Sliders className="h-4 w-4" />
                    <span>Editor &amp; Themes</span>
                  </Link>
                  <Link
                    href="/settings/ai"
                    className={cn(
                      "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm transition-colors",
                      pathname === "/settings/ai"
                        ? "bg-elevated font-medium text-ink-primary shadow-2xs"
                        : "text-ink-secondary hover:bg-elevated/60 hover:text-ink-primary",
                    )}
                  >
                    <KeyRound className="h-4 w-4" />
                    <span>AI Settings (BYOK)</span>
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

        <main className="min-w-0 flex-1 overflow-y-auto px-3 py-4 sm:px-6 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
