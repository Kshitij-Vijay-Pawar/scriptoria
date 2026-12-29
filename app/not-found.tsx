import Link from "next/link";
import { buttonVariants } from "@/components/ui";
import { cn } from "@/lib/utils";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-6 text-center text-ink-primary">
      <h1 className="font-serif text-4xl">Page not found</h1>
      <p className="mt-2 max-w-md text-sm text-ink-secondary">
        The scene or workspace you are looking for does not exist or you do not
        have access to it.
      </p>
      <Link
        href="/studio"
        className={cn(buttonVariants({ variant: "primary" }), "mt-6")}
      >
        Return to Studio
      </Link>
    </div>
  );
}
