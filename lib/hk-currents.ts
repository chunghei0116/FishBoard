export type WaterStation = {
  id: string;
  name: string;
  channel: string;
  lng: number;
  lat: number;
  floodBearingDeg: number;
  maxKnots: number;
  phaseOffsetHours: number;
};

export type StationCurrent = {
  station: WaterStation;
  speedKnots: number;
  signedKnots: number;
  bearingDeg: number;
  compassLabel: string;
  phase: "漲潮" | "退潮" | "平潮";
  tideMeters: number;
  conditionLabel: string;
  u: number;
  v: number;
};

export const HK_WATER_STATIONS: WaterStation[] = [
  {
    id: "lei-yue-mun",
    name: "鯉魚門",
    channel: "維多利亞港東口",
    lng: 114.236,
    lat: 22.287,
    floodBearingDeg: 295,
    maxKnots: 2.1,
    phaseOffsetHours: 0.0,
  },
  {
    id: "kap-shui-mun",
    name: "汲水門",
    channel: "馬灣海峽",
    lng: 114.057,
    lat: 22.345,
    floodBearingDeg: 318,
    maxKnots: 2.8,
    phaseOffsetHours: 0.45,
  },
  {
    id: "tung-lung",
    name: "東龍洲",
    channel: "藍塘海峽",
    lng: 114.285,
    lat: 22.256,
    floodBearingDeg: 335,
    maxKnots: 1.7,
    phaseOffsetHours: -0.25,
  },
  {
    id: "sai-kung",
    name: "牛尾海",
    channel: "西貢內海",
    lng: 114.305,
    lat: 22.362,
    floodBearingDeg: 350,
    maxKnots: 0.9,
    phaseOffsetHours: -0.4,
  },
  {
    id: "tolo-channel",
    name: "赤門海峽",
    channel: "吐露港",
    lng: 114.268,
    lat: 22.463,
    floodBearingDeg: 238,
    maxKnots: 1.1,
    phaseOffsetHours: -0.5,
  },
  {
    id: "east-lamma",
    name: "東博寮海峽",
    channel: "港島南區",
    lng: 114.132,
    lat: 22.212,
    floodBearingDeg: 325,
    maxKnots: 1.8,
    phaseOffsetHours: 0.15,
  },
  {
    id: "cheung-chau",
    name: "西博寮海峽",
    channel: "長洲水域",
    lng: 114.035,
    lat: 22.208,
    floodBearingDeg: 8,
    maxKnots: 1.6,
    phaseOffsetHours: 0.35,
  },
  {
    id: "lung-kwu",
    name: "龍鼓水道",
    channel: "屯門西面",
    lng: 113.938,
    lat: 22.368,
    floodBearingDeg: 342,
    maxKnots: 2.3,
    phaseOffsetHours: 0.7,
  },
];

const M2_PERIOD_HOURS = 12.4206;
const S2_PERIOD_HOURS = 12.0;
const DIURNAL_PERIOD_HOURS = 24.84;
// Reference tidal epoch aligned to Hong Kong Waters semi-diurnal phase
const REF_EPOCH_MS = Date.UTC(2026, 0, 1, 0, 0, 0);

const COMPASS_LABELS = ["北", "東北", "東", "東南", "南", "西南", "西", "西北"] as const;

export function compassDirection(bearingDeg: number): string {
  const normalized = ((bearingDeg % 360) + 360) % 360;
  return COMPASS_LABELS[Math.round(normalized / 45) % 8];
}

export function evaluateStationCurrent(
  station: WaterStation,
  timestampMs: number,
): StationCurrent {
  const hours = (timestampMs - REF_EPOCH_MS) / 3_600_000 + station.phaseOffsetHours;
  const m2 = Math.sin((2 * Math.PI * hours) / M2_PERIOD_HOURS);
  const s2 = 0.28 * Math.sin((2 * Math.PI * hours) / S2_PERIOD_HOURS + 0.4);
  const k1 = 0.14 * Math.sin((2 * Math.PI * hours) / DIURNAL_PERIOD_HOURS + 1.1);

  const normalizedSignal = Math.max(-1, Math.min(1, (m2 + s2 + k1) / 1.32));
  const signedKnots = Number((normalizedSignal * station.maxKnots).toFixed(2));
  const speedKnots = Math.abs(signedKnots);

  const rawBearing =
    signedKnots >= 0 ? station.floodBearingDeg : station.floodBearingDeg + 180;
  const bearingDeg = ((Math.round(rawBearing) % 360) + 360) % 360;
  const compassLabel = compassDirection(bearingDeg);

  const phase: StationCurrent["phase"] =
    speedKnots < 0.25 ? "平潮" : signedKnots > 0 ? "漲潮" : "退潮";

  // Approximate tide height (m above Chart Datum) lagging current peak slightly
  const tideSignal =
    0.72 * Math.sin((2 * Math.PI * (hours - 1.4)) / M2_PERIOD_HOURS) +
    0.22 * Math.sin((2 * Math.PI * (hours - 1.2)) / S2_PERIOD_HOURS) +
    0.18 * Math.sin((2 * Math.PI * hours) / DIURNAL_PERIOD_HOURS);
  const tideMeters = Number(Math.max(0.25, Math.min(2.65, 1.38 + tideSignal * 0.85)).toFixed(2));

  const conditionLabel =
    speedKnots < 0.4 ? "平緩水況" : speedKnots < 1.35 ? "適中活水" : "中急潮道";

  const rad = (bearingDeg * Math.PI) / 180;
  const u = Math.sin(rad) * speedKnots;
  const v = Math.cos(rad) * speedKnots;

  return {
    station,
    speedKnots,
    signedKnots,
    bearingDeg,
    compassLabel,
    phase,
    tideMeters,
    conditionLabel,
    u,
    v,
  };
}

export function evaluateAllStations(timestampMs: number): StationCurrent[] {
  return HK_WATER_STATIONS.map((station) => evaluateStationCurrent(station, timestampMs));
}

export function sampleCurrentVector(
  lng: number,
  lat: number,
  snapshots: StationCurrent[],
): { u: number; v: number; speedKnots: number } {
  let weightSum = 0;
  let uSum = 0;
  let vSum = 0;

  for (const item of snapshots) {
    const dx = lng - item.station.lng;
    const dy = lat - item.station.lat;
    const distSq = dx * dx + dy * dy + 0.0004;
    const w = 1 / distSq;
    weightSum += w;
    uSum += item.u * w;
    vSum += item.v * w;
  }

  if (!weightSum) return { u: 0, v: 0, speedKnots: 0 };
  const u = uSum / weightSum;
  const v = vSum / weightSum;
  return { u, v, speedKnots: Math.hypot(u, v) };
}

export function formatHKTime(timestampMs: number): string {
  return new Intl.DateTimeFormat("zh-HK", {
    timeZone: "Asia/Hong_Kong",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(timestampMs));
}
