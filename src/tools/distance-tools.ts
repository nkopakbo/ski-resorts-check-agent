import { tool } from "@openai/agents";
import { z } from "zod";
import { cityNames, findCity } from "../data/cities.js";
import { findResort, RESORTS } from "../data/resorts.js";

const distanceParameters = z.object({
  city: z
    .string()
    .nullish()
    .describe(
      "Місто або курорт, звідки рахувати відстань. null, якщо передаєш latitude і longitude.",
    ),
  latitude: z
    .number()
    .nullish()
    .describe("Широта точки відправлення. null, якщо передаєш місто."),
  longitude: z
    .number()
    .nullish()
    .describe("Довгота точки відправлення. null, якщо передаєш місто."),
});

export type DistanceQuery = z.infer<typeof distanceParameters>;

type Origin = {
  name: string;
  kind: "city" | "resort" | "coordinates";
  latitude: number;
  longitude: number;
};

function distanceKm(
  latitudeA: number,
  longitudeA: number,
  latitudeB: number,
  longitudeB: number,
): number {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const latitudeDelta = toRadians(latitudeB - latitudeA);
  const longitudeDelta = toRadians(longitudeB - longitudeA);
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(toRadians(latitudeA)) *
      Math.cos(toRadians(latitudeB)) *
      Math.sin(longitudeDelta / 2) ** 2;
  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

function roundKm(value: number): number {
  return Math.round(value * 10) / 10;
}

function missingOrigin() {
  return {
    found: false as const,
    message:
      "Потрібне місто з довідника, курорт або обидві координати: latitude і longitude.",
    availableCities: cityNames(),
  };
}

function resolveOrigin(input: DistanceQuery): Origin | { found: false; message: string; availableCities?: string[]; query?: string } {
  const latitude = input.latitude;
  const longitude = input.longitude;
  const hasLatitude = typeof latitude === "number";
  const hasLongitude = typeof longitude === "number";

  if (hasLatitude !== hasLongitude) {
    return {
      found: false,
      message: "Передай і latitude, і longitude. Одна координата не задає точку.",
    };
  }

  if (typeof latitude === "number" && typeof longitude === "number") {
    if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      return {
        found: false,
        message: "Координати поза діапазоном: широта від -90 до 90, довгота від -180 до 180.",
      };
    }
    return {
      name: "координати",
      kind: "coordinates",
      latitude,
      longitude,
    };
  }

  const cityQuery = input.city;
  if (typeof cityQuery !== "string" || cityQuery.trim() === "") {
    return missingOrigin();
  }

  const query = cityQuery.trim();
  const city = findCity(query);
  if (city) {
    return {
      name: city.name,
      kind: "city",
      latitude: city.latitude,
      longitude: city.longitude,
    };
  }

  const resort = findResort(query);
  if (resort) {
    return {
      name: resort.name,
      kind: "resort",
      latitude: resort.latitude,
      longitude: resort.longitude,
    };
  }

  return {
    found: false,
    query,
    message: `«${query}» немає ні серед міст, ні серед курортів довідника.`,
    availableCities: cityNames(),
  };
}

export function getDistanceToResorts(input: DistanceQuery) {
  console.log(
    `[tool] get_distance_to_resorts викликано локальним кодом: ${JSON.stringify(input)}`,
  );

  const origin = resolveOrigin(input);
  if ("found" in origin) {
    return origin;
  }

  const resorts = RESORTS.map((resort) => ({
    resort: resort.name,
    region: resort.region,
    locality: resort.locality,
    distanceKm: roundKm(
      distanceKm(origin.latitude, origin.longitude, resort.latitude, resort.longitude),
    ),
  })).sort((left, right) => left.distanceKm - right.distanceKm);

  return {
    found: true as const,
    origin: {
      name: origin.name,
      kind: origin.kind,
      latitude: origin.latitude,
      longitude: origin.longitude,
    },
    distanceKind: "straight_line_km" as const,
    note: "Кілометри по прямій між точками довідника. Це не довжина дороги і не час у дорозі.",
    resorts,
  };
}

export const getDistanceToResortsTool = tool({
  name: "get_distance_to_resorts",
  description:
    "Відстань по прямій від міста, курорту або координат до кожного гірськолижного курорту з довідника, від найближчого. Викликай, коли питають куди ближче, скільки кілометрів або з якого міста їхати. Не використовуй результат як час поїздки чи кілометраж траси. Якщо задані і місто, і обидві координати, беруться координати.",
  parameters: distanceParameters,
  execute: async (input) => getDistanceToResorts(input),
});

export const distanceTools = [getDistanceToResortsTool];
