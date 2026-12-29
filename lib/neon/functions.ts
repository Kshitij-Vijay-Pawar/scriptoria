import "server-only";

export function getNeonFunctionUrl(functionName: string): string {
  const branchId = process.env.NEON_BRANCH_ID;
  const hostSuffix = process.env.NEON_FUNCTION_HOST_SUFFIX;
  if (!branchId || !hostSuffix) {
    throw new Error(
      "Missing NEON_BRANCH_ID or NEON_FUNCTION_HOST_SUFFIX environment variables",
    );
  }
  const cleanSuffix = hostSuffix.replace(/^\./, "");
  return `https://${branchId}-${functionName}.${cleanSuffix}/`;
}

export async function invokeNeonFunction(
  functionName: string,
  init?: RequestInit,
): Promise<{ url: string; status: number; body: string }> {
  const url = getNeonFunctionUrl(functionName);
  const res = await fetch(url, {
    ...init,
    cache: "no-store",
  });
  const body = await res.text();
  return { url, status: res.status, body };
}
