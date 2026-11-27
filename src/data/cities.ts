/**
 * Центри міст для відстані по прямій. Це не вокзали і не час у дорозі.
 */

export type City = {
  id: string;
  name: string;
  aliases: readonly string[];
  latitude: number;
  longitude: number;
};

export const CITIES: readonly City[] = [
  {
    id: "kyiv",
    name: "Київ",
    aliases: ["київ", "києва", "києві", "києвом", "kyiv", "kiev"],
    latitude: 50.4501,
    longitude: 30.5234,
  },
  {
    id: "lviv",
    name: "Львів",
    aliases: ["львів", "львова", "львові", "львовом", "lviv"],
    latitude: 49.8397,
    longitude: 24.0297,
  },
  {
    id: "ivano-frankivsk",
    name: "Івано-Франківськ",
    aliases: [
      "івано-франківськ",
      "івано франківськ",
      "івано-франківська",
      "івано-франківську",
      "франківськ",
      "ivano-frankivsk",
      "ivano frankivsk",
    ],
    latitude: 48.9226,
    longitude: 24.7111,
  },
  {
    id: "uzhhorod",
    name: "Ужгород",
    aliases: ["ужгород", "ужгорода", "ужгороді", "uzhhorod", "uzhgorod"],
    latitude: 48.6208,
    longitude: 22.2879,
  },
  {
    id: "chernivtsi",
    name: "Чернівці",
    aliases: ["чернівці", "чернівців", "чернівцях", "chernivtsi"],
    latitude: 48.292,
    longitude: 25.9358,
  },
  {
    id: "ternopil",
    name: "Тернопіль",
    aliases: ["тернопіль", "тернополя", "тернополі", "ternopil"],
    latitude: 49.5535,
    longitude: 25.5948,
  },
  {
    id: "vinnytsia",
    name: "Вінниця",
    aliases: ["вінниця", "вінниці", "vinnytsia", "vinnitsa"],
    latitude: 49.2331,
    longitude: 28.4682,
  },
  {
    id: "khmelnytskyi",
    name: "Хмельницький",
    aliases: ["хмельницький", "хмельницького", "хмельницькому", "khmelnytskyi"],
    latitude: 49.4229,
    longitude: 26.9871,
  },
  {
    id: "rivne",
    name: "Рівне",
    aliases: ["рівне", "рівного", "рівному", "rivne"],
    latitude: 50.6199,
    longitude: 26.2516,
  },
  {
    id: "lutsk",
    name: "Луцьк",
    aliases: ["луцьк", "луцька", "луцьку", "lutsk"],
    latitude: 50.7472,
    longitude: 25.3254,
  },
  {
    id: "odesa",
    name: "Одеса",
    aliases: ["одеса", "одеси", "одесі", "odesa", "odessa"],
    latitude: 46.4825,
    longitude: 30.7233,
  },
  {
    id: "dnipro",
    name: "Дніпро",
    aliases: ["дніпро", "дніпра", "дніпрі", "dnipro"],
    latitude: 48.4647,
    longitude: 35.0462,
  },
  {
    id: "kharkiv",
    name: "Харків",
    aliases: ["харків", "харкова", "харкові", "kharkiv"],
    latitude: 49.9935,
    longitude: 36.2304,
  },
  {
    id: "mukachevo",
    name: "Мукачево",
    aliases: ["мукачево", "мукачева", "мукачеві", "mukachevo"],
    latitude: 48.4414,
    longitude: 22.7178,
  },
  {
    id: "rakhiv",
    name: "Рахів",
    aliases: ["рахів", "рахова", "рахові", "rakhiv"],
    latitude: 48.055,
    longitude: 24.2066,
  },
  {
    id: "yasinia",
    name: "Ясіня",
    aliases: ["ясіня", "ясіні", "ясіню", "yasinia", "yasinya"],
    latitude: 48.2725,
    longitude: 24.3747,
  },
  {
    id: "kolomyia",
    name: "Коломия",
    aliases: ["коломия", "коломиї", "коломию", "kolomyia"],
    latitude: 48.5306,
    longitude: 25.0403,
  },
];

export function cityNames(): string[] {
  return CITIES.map((city) => city.name);
}

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/i/g, "і")
    .replace(/['’`]/g, "")
    .replace(/-/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function findCity(query: string): City | undefined {
  const normalizedQuery = normalize(query);
  if (!normalizedQuery) {
    return undefined;
  }

  const exact = CITIES.find((city) =>
    city.aliases.some((alias) => normalize(alias) === normalizedQuery),
  );
  if (exact) {
    return exact;
  }

  return CITIES.find((city) =>
    city.aliases.some((alias) => {
      const normalizedAlias = normalize(alias);
      return (
        normalizedAlias.length >= 5 &&
        (normalizedQuery.includes(normalizedAlias) ||
          normalizedAlias.includes(normalizedQuery))
      );
    }),
  );
}
