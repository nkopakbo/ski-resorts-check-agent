import type { OutputGuardrail, TextOutput } from "@openai/agents";
import type { GuideContext } from "./context.js";
import { foldUk, functionToolNames } from "./text.js";

const FUTURE_DAY =
  /(?:^|[^а-яіїєґa-z0-9])(?:завтра|післязавтра|вихідн|понеділок|понеділк|вівторок|вівторк|середа|середу|середі|середи(?!н)|четвер(?!т)|пятниц|субот|неділ)|\d{4}-\d{2}-\d{2}|(?:^|[^0-9])\d{1,2}[./]\d{1,2}(?:[./]\d{2,4})?(?![0-9])|(?:^|[^а-яіїєґa-z0-9])(?:січня|січні|лютого|лютому|березня|березні|квітня|квітні|травня|травні|червня|червні|липня|липні|серпня|серпні|вересня|вересні|жовтня|жовтні|листопада|листопаді|грудня|грудні)(?![а-яіїєґa-z0-9])/;

export function asksAboutFutureDay(text: string): boolean {
  return FUTURE_DAY.test(foldUk(text));
}

export type ForecastDecision = {
  tripwireTriggered: boolean;
  message: string;
};

export function decideForecast(userText: string, toolNames: readonly string[]): ForecastDecision {
  const usedCurrentWeather = toolNames.includes("get_resort_weather");
  const usedForecast = toolNames.includes("get_resort_forecast");

  if (asksAboutFutureDay(userText) && usedCurrentWeather && !usedForecast) {
    return {
      tripwireTriggered: true,
      message:
        "Запит про конкретний день, а для погоди викликано лише поточний стан. Для дати потрібен прогноз get_resort_forecast.",
    };
  }

  return {
    tripwireTriggered: false,
    message: "Прогноз відповідає запиту.",
  };
}

function latestUserText(context: { context?: GuideContext } | undefined): string {
  const value = context?.context;
  if (typeof value === "object" && value !== null && typeof value.latestUserText === "string") {
    return value.latestUserText;
  }
  return "";
}

export const forecastGuardrail: OutputGuardrail<TextOutput, GuideContext> = {
  name: "Не той прогноз",
  execute: async ({ context, details }) => {
    const decision = decideForecast(latestUserText(context), functionToolNames(details?.output));
    console.log(
      `[guardrail] Не той прогноз: ${decision.tripwireTriggered ? "зупинено" : "дозволено"}`,
    );
    return {
      tripwireTriggered: decision.tripwireTriggered,
      outputInfo: { message: decision.message },
    };
  },
};
