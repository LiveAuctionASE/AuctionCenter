const UNITS: Record<string, number> = {
  ms: 1,
  s: 1000,
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
};

export function parseDurationMs(value: string, fallback: string): number {
  const source = value.trim() || fallback;
  const match = /^(\d+)(ms|s|m|h|d)$/.exec(source);
  if (!match) {
    throw new Error(
      `Invalid duration "${source}". Use a value such as 15m or 7d.`,
    );
  }
  return Number(match[1]) * UNITS[match[2]];
}
