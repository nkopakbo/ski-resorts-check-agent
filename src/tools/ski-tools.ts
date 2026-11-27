import { tool } from "@openai/agents";
import { z } from "zod";
import { findResort, resortNames, type Resort } from "../data/resorts.js";

const RESORT_LIST = resortNames().join(", ");

const resortParameters = z.object({
  resort: z
    .string()
    .describe(
      `Назва гірськолижного курорту України. Доступні: ${RESORT_LIST}.`,
    ),
});

type ResortQuery = z.infer<typeof resortParameters>;

function unknownResort(query: string) {
  return {
    found: false as const,
    query,
    message: `Курорт «${query}» не знайдено в довіднику.`,
    availableResorts: resortNames(),
  };
}

function describeWeatherCode(code: number): string {
  if (code === 0) return "ясно";
  if (code <= 3) return "мінлива хмарність";
  if (code === 45 || code === 48) return "туман";
  if (code >= 51 && code <= 57) return "мряка";
  if (code >= 61 && code <= 67) return "дощ";
  if (code >= 71 && code <= 77) return "сніг";
  if (code >= 80 && code <= 82) return "злива";
  if (code >= 85 && code <= 86) return "снігопад";
  if (code >= 95) return "гроза";
  return `код погоди ${code}`;
}

function readNumber(record: Record<string, unknown>, key: string): number | null {
  const value = record[key];
  return typeof value === "number" ? value : null;
}

function readArrayNumber(value: unknown, index: number): number | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const item = value[index];
  return typeof item === "number" ? item : null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  return value as Record<string, unknown>;
}

function parseIsoDate(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }
  const [yearText, monthText, dayText] = value.split("-");
  if (yearText === undefined || monthText === undefined || dayText === undefined) {
    return null;
  }
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return value;
}

function openMeteoUrl(resort: Resort, params: Record<string, string>): URL {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", String(resort.latitude));
  url.searchParams.set("longitude", String(resort.longitude));
  url.searchParams.set("wind_speed_unit", "ms");
  url.searchParams.set("timezone", "Europe/Kyiv");
  if (resort.elevationM !== null) {
    url.searchParams.set("elevation", String(resort.elevationM));
  }
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }
  return url;
}

type OpenMeteoFailure = {
  found: false;
  resort: string;
  message: string;
};

async function fetchOpenMeteo(
  url: URL,
  resortName: string,
): Promise<{ ok: true; body: unknown } | { ok: false; failure: OpenMeteoFailure }> {
  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      ok: false,
      failure: {
        found: false,
        resort: resortName,
        message: `Open-Meteo недоступний: ${message}`,
      },
    };
  }

  if (!response.ok) {
    let message = `Open-Meteo відповів статусом ${response.status}.`;
    try {
      const body = asRecord(await response.json());
      const reason = body?.reason;
      if (typeof reason === "string" && reason.trim()) {
        message = reason;
      }
    } catch {
      // статусу достатньо
    }
    return {
      ok: false,
      failure: { found: false, resort: resortName, message },
    };
  }

  return { ok: true, body: await response.json() };
}

export async function getResortWeather(input: ResortQuery) {
  console.log(
    `[tool] get_resort_weather викликано локальним кодом: ${JSON.stringify(input)}`,
  );

  const resort = findResort(input.resort);
  if (!resort) {
    return unknownResort(input.resort);
  }

  const url = openMeteoUrl(resort, {
    current:
      "temperature_2m,apparent_temperature,weather_code,wind_speed_10m,snowfall,snow_depth",
  });
  const fetched = await fetchOpenMeteo(url, resort.name);
  if (!fetched.ok) {
    return fetched.failure;
  }

  const body: unknown = fetched.body;
  if (typeof body !== "object" || body === null || !("current" in body)) {
    return {
      found: false as const,
      resort: resort.name,
      message: "Open-Meteo повернув відповідь без поточного прогнозу.",
    };
  }

  const current: unknown = body.current;
  if (typeof current !== "object" || current === null) {
    return {
      found: false as const,
      resort: resort.name,
      message: "Open-Meteo повернув порожній поточний прогноз.",
    };
  }

  const currentRecord = current as Record<string, unknown>;
  const weatherCode = readNumber(currentRecord, "weather_code");
  const snowDepthM = readNumber(currentRecord, "snow_depth");
  const elevationM =
    "elevation" in body && typeof body.elevation === "number"
      ? body.elevation
      : resort.elevationM;

  return {
    found: true as const,
    resort: resort.name,
    region: resort.region,
    locality: resort.locality,
    source: "open-meteo",
    sourceUrl: "https://open-meteo.com",
    observedAt: typeof currentRecord.time === "string" ? currentRecord.time : null,
    elevationM,
    temperatureC: readNumber(currentRecord, "temperature_2m"),
    apparentTemperatureC: readNumber(currentRecord, "apparent_temperature"),
    windMs: readNumber(currentRecord, "wind_speed_10m"),
    conditions: weatherCode === null ? null : describeWeatherCode(weatherCode),
    snowfallCm: readNumber(currentRecord, "snowfall"),
    snowDepthCm: snowDepthM === null ? null : Math.round(snowDepthM * 100),
  };
}

export const getResortWeatherTool = tool({
  name: "get_resort_weather",
  description: `Жива погода на гірськолижному курорті України з Open-Meteo: температура, вітер, стан неба, снігопад і висота снігу. Викликай, коли питають про погоду, мороз, сніг або чи є сенс їхати кататися зараз. Курорти: ${RESORT_LIST}.`,
  parameters: resortParameters,
  execute: async (input) => getResortWeather(input),
});

const forecastParameters = z.object({
  resort: z
    .string()
    .describe(`Назва гірськолижного курорту України. Доступні: ${RESORT_LIST}.`),
  date: z
    .string()
    .describe("Календарна дата прогнозу у форматі YYYY-MM-DD."),
});

type ForecastQuery = z.infer<typeof forecastParameters>;

export async function getResortForecast(input: ForecastQuery) {
  console.log(
    `[tool] get_resort_forecast викликано локальним кодом: ${JSON.stringify(input)}`,
  );

  const resort = findResort(input.resort);
  if (!resort) {
    return unknownResort(input.resort);
  }

  const date = parseIsoDate(input.date.trim());
  if (!date) {
    return {
      found: false as const,
      resort: resort.name,
      query: input.date,
      message: "Дата має бути у форматі YYYY-MM-DD.",
    };
  }

  const url = openMeteoUrl(resort, {
    daily:
      "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,snowfall_sum,wind_speed_10m_max",
    start_date: date,
    end_date: date,
  });
  const fetched = await fetchOpenMeteo(url, resort.name);
  if (!fetched.ok) {
    return fetched.failure;
  }

  const body = asRecord(fetched.body);
  const daily = body ? asRecord(body.daily) : null;
  if (!body || !daily) {
    return {
      found: false as const,
      resort: resort.name,
      message: "Open-Meteo повернув відповідь без добового прогнозу.",
    };
  }

  const times = daily.time;
  if (!Array.isArray(times) || !times.every((item) => typeof item === "string")) {
    return {
      found: false as const,
      resort: resort.name,
      message: "Open-Meteo повернув прогноз без дат.",
    };
  }

  const index = times.indexOf(date);
  if (index === -1) {
    return {
      found: false as const,
      resort: resort.name,
      date,
      message: `На ${date} прогнозу немає. Open-Meteo віддав дати: ${times.join(", ") || "жодної"}.`,
    };
  }

  const weatherCode = readArrayNumber(daily.weather_code, index);
  const elevationM =
    typeof body.elevation === "number" ? body.elevation : resort.elevationM;

  return {
    found: true as const,
    resort: resort.name,
    region: resort.region,
    locality: resort.locality,
    date,
    source: "open-meteo",
    sourceUrl: "https://open-meteo.com",
    elevationM,
    temperatureMinC: readArrayNumber(daily.temperature_2m_min, index),
    temperatureMaxC: readArrayNumber(daily.temperature_2m_max, index),
    precipitationProbabilityPercent: readArrayNumber(
      daily.precipitation_probability_max,
      index,
    ),
    snowfallCm: readArrayNumber(daily.snowfall_sum, index),
    windMaxMs: readArrayNumber(daily.wind_speed_10m_max, index),
    conditions: weatherCode === null ? null : describeWeatherCode(weatherCode),
    note: "Добовий прогноз для координат курорту. Це не поточна погода.",
  };
}

export const getResortForecastTool = tool({
  name: "get_resort_forecast",
  description: `Добовий прогноз Open-Meteo на конкретну дату: мінімум і максимум температури, ймовірність опадів, сума снігу, максимальний вітер і стан неба. Викликай, коли питають про погоду на день, вихідні або дату, а не про те, що просто зараз. Дата у форматі YYYY-MM-DD. Курорти: ${RESORT_LIST}.`,
  parameters: forecastParameters,
  execute: async (input) => getResortForecast(input),
});

export const skiTools = [getResortWeatherTool, getResortForecastTool];
