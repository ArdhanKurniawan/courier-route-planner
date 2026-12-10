const standard = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });
const precise = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 3 });

export function formatFormalMetric(value: number | null | undefined, unit: "m" | "km" | "%" | "ms") {
  if (value === null || value === undefined) return "—";
  if (value === 0) return "0";

  const usePrecise = unit === "ms" || unit === "km";
  const formatter = usePrecise ? precise : standard;
  const smallestDisplayed = usePrecise ? 0.001 : 0.01;
  if (Math.abs(value) >= smallestDisplayed) return formatter.format(value);
  return value > 0
    ? `< ${formatter.format(smallestDisplayed)}`
    : `> ${formatter.format(-smallestDisplayed)}`;
}

export function formatFormalDistance(distanceM: number | null) {
  if (distanceM === null) return "—";
  return Math.abs(distanceM) >= 1_000
    ? `${formatFormalMetric(distanceM / 1_000, "km")} km`
    : `${formatFormalMetric(distanceM, "m")} m`;
}
