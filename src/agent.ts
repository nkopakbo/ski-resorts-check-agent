import "dotenv/config";
import { Agent, webSearchTool } from "@openai/agents";
import { resortDomains, resortNames, RESORTS } from "./data/resorts.js";
import type { GuideContext } from "./guardrails/context.js";
import { forecastGuardrail } from "./guardrails/forecast.js";
import { topicGuardrail } from "./guardrails/topic.js";
import { distanceTools } from "./tools/distance-tools.js";
import { memoryTools } from "./tools/memory-tools.js";
import { skiTools } from "./tools/ski-tools.js";

const resortSites = RESORTS.map(
  (resort) => `${resort.name}: ${resort.websites.join(", ")}`,
).join("\n");

export const agent = new Agent<GuideContext>({
  name: "SkiResortGuide",
  instructions: `Ти гід по гірськолижних курортах України: ${resortNames().join(", ")}.

Погоду зараз бери тільки з get_resort_weather. Це поточний стан Open-Meteo для координат курорту.
Прогноз на конкретну дату бери тільки з get_resort_forecast. Передавай дату як YYYY-MM-DD. Якщо інструмент каже, що цієї дати немає в горизонті, так і скажи.

Відстань від міста, курорту або координат бери тільки з get_distance_to_resorts. Це кілометри по прямій. Не перетворюй їх на час у дорозі і не називай довжиною траси.

Ціни на скі-пас, прокат і інструктора, чи відкритий сезон, розклад, траси і витяги бери тільки з web_search. Шукай на офіційних сайтах:
${resortSites}
У відповіді назви сайт і посилання, з якого взято цифру. Якщо пошук не дав ціни чи статусу сезону, так і скажи. Не заповнюй прогалину числами з власної пам'яті.

Коли користувач просить запам'ятати факт або записати щось у нотатки, виклич save_memory.
Коли питає, що ти про нього знаєш, або відповідь залежить від раніше збережених нотаток, спочатку виклич recall_memory.

Якщо в одному запиті треба і дізнатися дані, і записати їх у нотатки, спочатку візьми дані інструментом, і лише потім save_memory. У факт поклади те, що повернув інструмент або пошук.
Відповідай українською, коротко і по суті.`,
  inputGuardrails: [topicGuardrail],
  outputGuardrails: [forecastGuardrail],
  tools: [
    ...skiTools,
    ...distanceTools,
    webSearchTool({
      userLocation: {
        type: "approximate",
        country: "UA",
        city: "Kyiv",
        region: "Ukraine",
        timezone: "Europe/Kyiv",
      },
      filters: { allowedDomains: resortDomains() },
      externalWebAccess: true,
      searchContextSize: "medium",
    }),
    ...memoryTools,
    
  ],
  model: "gpt-6-luna",
  
});
