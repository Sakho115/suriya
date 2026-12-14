export function formatCurrencyINR(amount: number | null | undefined): string {
  if (amount == null || Number.isNaN(amount)) return "—";
  return `₹${Number(amount).toLocaleString("en-IN")}`;
}

export function formatBudgetRange(
  min: number | null | undefined,
  max: number | null | undefined
): string {
  if (min != null && max != null) {
    return `${formatCurrencyINR(min)}–${formatCurrencyINR(max)}`;
  }
  if (min != null) return `From ${formatCurrencyINR(min)}`;
  if (max != null) return `Up to ${formatCurrencyINR(max)}`;
  return "Budget negotiable";
}

export function sanitizeStorageFileName(fileName: string): string {
  const trimmed = fileName.trim().toLowerCase();
  const safe = trimmed.replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "");
  return safe || "file";
}

export function formatStatusLabel(status: string | null | undefined): string {
  if (!status) return "Unknown";
  return status
    .replace(/_/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function getInitials(name: string | null | undefined, fallback = "V"): string {
  if (!name?.trim()) return fallback;
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
