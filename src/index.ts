import * as readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import {
  InputGuardrailTripwireTriggered,
  OutputGuardrailTripwireTriggered,
  run,
  user,
  type AgentInputItem,
  setTracingDisabled
} from "@openai/agents";
import { agent } from "./agent.js";

const conversationHistory: AgentInputItem[] = [];
const rl = readline.createInterface({ input, output });

const demoPrompt =
  "Дізнайся погоду в Буковелі і запиши її в мої нотатки.";

console.log("SkiResortGuide. Напиши повідомлення, demo або exit.");
console.log(
  "Погода зараз і прогноз на дату — Open-Meteo. Відстань — по прямій з довідника. Ціни, сезон і траси — пошук по офіційних сайтах.",
);
console.log(`Тестовий запит на два кроки циклу: ${demoPrompt}`);

while (true) {
  const line = (await rl.question("> ")).trim();
  if (!line) {
    continue;
  }
  if (line.toLowerCase() === "exit") {
    break;
  }

  const message = line.toLowerCase() === "demo" ? demoPrompt : line;
  conversationHistory.push(user(message));

  try {
    setTracingDisabled(true);
    const result = await run(agent, conversationHistory, {
      context: { latestUserText: message },
    });
    conversationHistory.length = 0;
    conversationHistory.push(...result.history);

    for (const item of result.newItems) {
      if (item.type !== "tool_call_item") {
        continue;
      }
      const name =
        item.rawItem.type === "function_call" ? item.rawItem.name : item.rawItem.type;
      console.log(`[loop] модель викликала інструмент: ${name}`);
    }

    console.log(result.finalOutput);
    console.log(
      `[history] елементів у conversationHistory: ${conversationHistory.length}`,
    );
  } catch (error) {
    conversationHistory.pop();
    const refusal = guardrailRefusal(error);
    if (refusal) {
      console.error(refusal);
      continue;
    }
    const messageText = error instanceof Error ? error.message : String(error);
    console.error(`Помилка запуску: ${messageText}`);
  }
}

rl.close();

function guardrailRefusal(error: unknown): string | undefined {
  if (
    !(error instanceof InputGuardrailTripwireTriggered) &&
    !(error instanceof OutputGuardrailTripwireTriggered)
  ) {
    return undefined;
  }
  const info = error.result.output.outputInfo;
  if (typeof info === "object" && info !== null && "message" in info && typeof info.message === "string") {
    return info.message;
  }
  return error.message;
}
