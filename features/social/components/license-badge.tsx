import { Badge } from "@/components/ui";

export function LicenseBadge({
  licenseType,
}: {
  licenseType: "free_to_film" | "read_only";
}) {
  if (licenseType === "free_to_film") {
    return <Badge variant="success">Free to Make Stories</Badge>;
  }
  return <Badge variant="seal">Read Only</Badge>;
}
