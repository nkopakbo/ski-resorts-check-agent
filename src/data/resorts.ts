/**
 * Довідник, куди йти за даними: координати для прогнозу і офіційні сайти для пошуку.
 * Ціни, сезон і траси тут не зберігаються.
 */

export type Resort = {
  id: string;
  name: string;
  aliases: readonly string[];
  region: string;
  locality: string;
  latitude: number;
  longitude: number;
  /** Висота, для якої просимо прогноз. null — Open-Meteo бере рельєф у цій точці. */
  elevationM: number | null;
  websites: readonly string[];
};

export const RESORTS: readonly Resort[] = [
  {
    id: "bukovel",
    name: "Буковель",
    aliases: ["буковель", "буковелі", "буковеля", "буковелю", "bukovel"],
    region: "Івано-Франківська область",
    locality: "Поляниця",
    latitude: 48.35422,
    longitude: 24.416728,
    elevationM: 1372,
    websites: ["https://bukovel.com"],
  },
  {
    id: "dragobrat",
    name: "Драгобрат",
    aliases: ["драгобрат", "драгобраті", "драгобрату", "dragobrat", "drago-brat"],
    region: "Закарпатська область",
    locality: "полонина Драгобрат, над Ясінею",
    latitude: 48.2323,
    longitude: 24.2318,
    elevationM: 1400,
    websites: ["https://www.drago-brat.com"],
  },
  {
    id: "slavske",
    name: "Славське",
    aliases: ["славське", "славському", "славська", "тростян", "тростянь", "slavske"],
    region: "Львівська область",
    locality: "смт Славське",
    latitude: 48.8566,
    longitude: 23.390911,
    elevationM: 1232,
    websites: ["https://trostian.at.ua", "https://zaharberkut.net"],
  },
  {
    id: "plai",
    name: "Плай",
    aliases: ["плай", "плаю", "плаєм", "плаї", "play", "plai", "plaj"],
    region: "Львівська область",
    locality: "село Плав'є",
    latitude: 48.901173,
    longitude: 23.288316,
    elevationM: 1040,
    websites: ["https://play-karpaty.com"],
  },
  {
    id: "pylypets",
    name: "Пилипець",
    aliases: ["пилипець", "пилипці", "пилипця", "гимба", "pylypets"],
    region: "Закарпатська область",
    locality: "село Пилипець, гора Гимба",
    latitude: 48.6591,
    longitude: 23.27964,
    elevationM: 1491,
    websites: ["https://pylypets.com.ua"],
  },
  {
    id: "migovo",
    name: "Мигове",
    aliases: ["мигове", "миговому", "мигова", "migovo"],
    region: "Чернівецька область",
    locality: "село Мигове",
    latitude: 48.134172,
    longitude: 25.348775,
    elevationM: null,
    websites: ["https://www.migovo.com.ua"],
  },
  {
    id: "krasia",
    name: "Красія",
    aliases: ["красiя", "красiї", "красія", "красії", "krasia", "krasiya"],
    region: "Закарпатська область",
    locality: "село Вишка",
    latitude: 48.949664,
    longitude: 22.659958,
    elevationM: 1036,
    websites: ["https://krasiya.com.ua"],
  },
];

export function resortNames(): string[] {
  return RESORTS.map((resort) => resort.name);
}

export function resortDomains(): string[] {
  const hosts = new Set<string>();
  for (const resort of RESORTS) {
    for (const website of resort.websites) {
      const hostname = new URL(website).hostname;
      hosts.add(hostname);
      hosts.add(hostname.replace(/^www\./, ""));
    }
  }
  return [...hosts];
}

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/i/g, "і")
    .replace(/['’`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function findResort(query: string): Resort | undefined {
  const normalizedQuery = normalize(query);
  if (!normalizedQuery) {
    return undefined;
  }

  const exact = RESORTS.find((resort) =>
    resort.aliases.some((alias) => normalize(alias) === normalizedQuery),
  );
  if (exact) {
    return exact;
  }

  return RESORTS.find((resort) =>
    resort.aliases.some((alias) => {
      const normalizedAlias = normalize(alias);
      return (
        normalizedAlias.length >= 5 &&
        (normalizedQuery.includes(normalizedAlias) ||
          normalizedAlias.includes(normalizedQuery))
      );
    }),
  );
}
