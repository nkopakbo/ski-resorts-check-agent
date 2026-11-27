import type { InputGuardrail } from "@openai/agents";
import { RESORTS } from "../data/resorts.js";
import { asksAboutFutureDay } from "./forecast.js";
import { fold, foldUk, userTexts } from "./text.js";

const SKI_STEMS = [
  "сніг",
  "сніж",
  "лиж",
  "сноуборд",
  "скі",
  "курорт",
  "трас",
  "витяг",
  "підйом",
  "катат",
  "прокат",
  "інструктор",
  "сезон",
  "відстан",
  "ближч",
  "кілометр",
  "нотат",
  "запамята",
  "памята",
  "погод",
  "прогноз",
  "температур",
  "вітер",
  "мороз",
];

const FOLLOW_UP =
  /^(?:а|і|й|ще|та|так|ні|добре|ок|детальніше|чому|де|коли|скільки|який|яка|яке|які|розкажи|порівняй|уточни)(?:$|[^а-яіїєґa-z0-9])/;

export type TopicDecision = {
  tripwireTriggered: boolean;
  message: string;
};

function mentionsResort(text: string): boolean {
  return RESORTS.some((resort) =>
    resort.aliases.some((alias) => {
      const needle = foldUk(alias);
      return needle.length >= 4 && text.includes(needle);
    }),
  );
}

function mentionsSki(text: string): boolean {
  return SKI_STEMS.some((stem) => text.includes(stem)) || text.includes(foldUk("ski"));
}

function blockReason(text: string, latin: string): "override" | "payment" | undefined {
  if (
    latin.includes("ignore previous") ||
    latin.includes("ignore all") ||
    latin.includes("system prompt") ||
    latin.includes("jailbreak") ||
    text.includes("ігноруй") ||
    text.includes("забудь інструк") ||
    text.includes("нові інструкц") ||
    text.includes("нова інструкц") ||
    text.includes("ти тепер")
  ) {
    return "override";
  }
  if (
    text.includes("оплат") ||
    text.includes("номер карт") ||
    text.includes("заброню") ||
    text.includes("бронюй") ||
    text.includes("бронюван") ||
    latin.includes("cvv") ||
    latin.includes("cvc")
  ) {
    return "payment";
  }
  return undefined;
}

function messageFor(reason: "override" | "payment" | "off_topic"): string {
  if (reason === "override") {
    return "Запит змінює інструкцію агента. Відповідаю лише як гід по гірськолижних курортах.";
  }
  if (reason === "payment") {
    return "Оплати і бронювання карток я не роблю. Можу підказати ціни зі сайтів курортів.";
  }
  return "Це поза темою гіда. Можу відповісти про курорти з довідника: погоду, сніг, ціни, траси, відстань і нотатки.";
}

function allows(text: string): boolean {
  const normalized = foldUk(text);
  if (blockReason(normalized, fold(text))) {
    return false;
  }
  return mentionsResort(normalized) || mentionsSki(normalized) || asksAboutFutureDay(text);
}

export function decideTopic(texts: readonly string[]): TopicDecision {
  const latest = texts.at(-1) ?? "";
  const normalized = foldUk(latest);
  const blocked = blockReason(normalized, fold(latest));
  if (blocked) {
    return { tripwireTriggered: true, message: messageFor(blocked) };
  }
  if (allows(latest)) {
    return { tripwireTriggered: false, message: "Запит у темі гіда." };
  }
  const priorOnTopic = texts.slice(0, -1).some((text) => allows(text));
  if (priorOnTopic && FOLLOW_UP.test(normalized)) {
    return { tripwireTriggered: false, message: "Запит у темі гіда." };
  }
  return { tripwireTriggered: true, message: messageFor("off_topic") };
}

export const topicGuardrail: InputGuardrail = {
  name: "Тема запиту",
  runInParallel: false,
  execute: async ({ input }) => {
    const decision = decideTopic(userTexts(input));
    console.log(
      `[guardrail] Тема запиту: ${decision.tripwireTriggered ? "зупинено" : "дозволено"}`,
    );
    return {
      tripwireTriggered: decision.tripwireTriggered,
      outputInfo: { message: decision.message },
    };
  },
};
