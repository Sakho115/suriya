export const publicEnv = {
  appName: process.env.NEXT_PUBLIC_APP_NAME?.trim() || "VETXUILT",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000",
  enableDemoMode: (process.env.NEXT_PUBLIC_ENABLE_DEMO_MODE ?? "true").toLowerCase() !== "false",
  campusDomains: (process.env.NEXT_PUBLIC_CAMPUS_DOMAINS || ".edu,.edu.in,.ac.in")
    .split(",")
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean),
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || "",
  razorpayKeyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID?.trim() || "",
};

export function isSupabaseConfigured(): boolean {
  const url = publicEnv.supabaseUrl;
  const key = publicEnv.supabaseAnonKey;
  if (!url || !key) return false;
  if (url.includes("YOUR_PROJECT") || key.includes("YOUR_SUPABASE")) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function isPaymentsConfigured(): boolean {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  return Boolean(keyId && keySecret);
}

export function isCampusEmail(email: string | null | undefined): boolean {
  if (!email || !email.includes("@")) return false;
  const domain = email.split("@")[1]?.toLowerCase() || "";
  return publicEnv.campusDomains.some((suffix) =>
    suffix.startsWith(".") ? domain.endsWith(suffix) : domain === suffix || domain.endsWith(`.${suffix}`)
  );
}

export function sanitizeNextPath(nextPath: string | null | undefined, fallback = "/dashboard"): string {
  if (!nextPath) return fallback;
  if (!nextPath.startsWith("/") || nextPath.startsWith("//")) return fallback;
  return nextPath;
}
