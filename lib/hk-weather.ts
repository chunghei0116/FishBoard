import { HK_WATER_STATIONS } from "./hk-currents";

export interface HKCoastalStation {
  id: string;
  name: string;
  hkoPlace: string;
  region: string;
  lat: number;
  lng: number;
  tideStationId: string;
}

export interface HKWeatherWarning {
  code: string;
  name: string;
  actionCode?: string;
}

export interface HKStationReading {
  station: HKCoastalStation;
  temperature: number | null;
  rainfallMm: number | null;
}

export interface HKWeatherPayload {
  live: boolean;
  source: "HKO";
  updatedAt: string | null;
  temperature: number | null;
  humidity: number | null;
  uvIndex: number | null;
  uvDesc: string | null;
  iconCode: number | null;
  warnings: HKWeatherWarning[];
  forecastDesc: string | null;
  outlook: string | null;
  stations: HKStationReading[];
}

export const HK_COASTAL_STATIONS: HKCoastalStation[] = [
  {
    id: "saikung",
    name: "西貢",
    hkoPlace: "西貢",
    region: "東部水域",
    lat: 22.376,
    lng: 114.274,
    tideStationId: "mirs-bay",
  },
  {
    id: "cheungchau",
    name: "長洲",
    hkoPlace: "長洲",
    region: "南丫及離島",
    lat: 22.201,
    lng: 114.027,
    tideStationId: "lamma-channel",
  },
  {
    id: "tko",
    name: "將軍澳",
    hkoPlace: "將軍澳",
    region: "清水灣及將軍澳",
    lat: 22.316,
    lng: 114.256,
    tideStationId: "tathong-channel",
  },
  {
    id: "tsingyi",
    name: "青衣",
    hkoPlace: "青衣",
    region: "汲水門及馬灣",
    lat: 22.344,
    lng: 114.108,
    tideStationId: "kap-shui-mun",
  },
  {
    id: "tuenmun",
    name: "屯門",
    hkoPlace: "屯門",
    region: "西部水域",
    lat: 22.386,
    lng: 113.964,
    tideStationId: "urms-road",
  },
  {
    id: "cheklapkok",
    name: "赤鱲角",
    hkoPlace: "赤鱲角",
    region: "大嶼山北",
    lat: 22.31,
    lng: 113.922,
    tideStationId: "urms-road",
  },
  {
    id: "wongchukhang",
    name: "黃竹坑",
    hkoPlace: "黃竹坑",
    region: "港島南區",
    lat: 22.248,
    lng: 114.174,
    tideStationId: "east-lamma",
  },
  {
    id: "hko",
    name: "天文台",
    hkoPlace: "香港天文台",
    region: "維多利亞港",
    lat: 22.302,
    lng: 114.174,
    tideStationId: "victoria-harbour",
  },
];

export function getTideStationForCoastal(station: HKCoastalStation) {
  return (
    HK_WATER_STATIONS.find((s) => s.id === station.tideStationId) ??
    HK_WATER_STATIONS[0]
  );
}

interface RawRhrread {
  temperature?: { data?: Array<{ place?: string; value?: number }> };
  humidity?: { data?: Array<{ value?: number }> };
  rainfall?: { data?: Array<{ place?: string; max?: number }> };
  uvindex?: { data?: Array<{ value?: number; desc?: string }> } | "";
  icon?: number[];
  updateTime?: string;
}

interface RawWarnsum {
  [key: string]: {
    code?: string;
    name?: string;
    actionCode?: string;
  };
}

interface RawFlw {
  forecastDesc?: string;
  outlook?: string;
}

export function parseHKOWeather(
  rhrread: RawRhrread | null,
  warnsum: RawWarnsum | null,
  flw: RawFlw | null,
): HKWeatherPayload {
  const tempMap = new Map<string, number>();
  for (const item of rhrread?.temperature?.data ?? []) {
    if (item.place && typeof item.value === "number") {
      tempMap.set(item.place, item.value);
    }
  }

  const rainMap = new Map<string, number>();
  for (const item of rhrread?.rainfall?.data ?? []) {
    if (item.place && typeof item.max === "number") {
      rainMap.set(item.place, item.max);
    }
  }

  const stations: HKStationReading[] = HK_COASTAL_STATIONS.map((station) => ({
    station,
    temperature: tempMap.get(station.hkoPlace) ?? null,
    rainfallMm: rainMap.get(station.name) ?? rainMap.get(station.hkoPlace) ?? null,
  }));

  const hkoTemp =
    tempMap.get("香港天文台") ??
    stations.find((s) => s.temperature !== null)?.temperature ??
    null;

  const humidity = rhrread?.humidity?.data?.[0]?.value ?? null;
  const uvData =
    rhrread?.uvindex && typeof rhrread.uvindex === "object"
      ? rhrread.uvindex.data?.[0]
      : undefined;

  const warnings: HKWeatherWarning[] = [];
  if (warnsum && typeof warnsum === "object") {
    for (const [key, item] of Object.entries(warnsum)) {
      if (!item || typeof item !== "object" || !item.name) continue;
      if (item.actionCode === "CANCEL") continue;
      warnings.push({
        code: item.code || key,
        name: item.name,
        actionCode: item.actionCode,
      });
    }
  }

  return {
    live: Boolean(rhrread && (hkoTemp !== null || humidity !== null)),
    source: "HKO",
    updatedAt: rhrread?.updateTime ?? null,
    temperature: hkoTemp,
    humidity,
    uvIndex: typeof uvData?.value === "number" ? uvData.value : null,
    uvDesc: uvData?.desc ?? null,
    iconCode: Array.isArray(rhrread?.icon) ? (rhrread.icon[0] ?? null) : null,
    warnings,
    forecastDesc: flw?.forecastDesc?.trim() || null,
    outlook: flw?.outlook?.trim() || null,
    stations,
  };
}

export function fallbackHKOWeather(): HKWeatherPayload {
  return {
    live: false,
    source: "HKO",
    updatedAt: null,
    temperature: null,
    humidity: null,
    uvIndex: null,
    uvDesc: null,
    iconCode: null,
    warnings: [],
    forecastDesc: null,
    outlook: null,
    stations: HK_COASTAL_STATIONS.map((station) => ({
      station,
      temperature: null,
      rainfallMm: null,
    })),
  };
}

export function formatWeatherUpdateTime(iso: string | null): string {
  if (!iso) return "更新中";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "更新中";
  return new Intl.DateTimeFormat("zh-HK", {
    timeZone: "Asia/Hong_Kong",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}
