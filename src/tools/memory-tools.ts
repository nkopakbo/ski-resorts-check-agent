import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { tool } from "@openai/agents";
import { z } from "zod";

const memoryPath = path.join(process.cwd(), "memory.json");

type MemoryFact = {
  text: string;
  savedAt: string;
};

type MemoryFile = {
  facts: MemoryFact[];
};

function isMissingFile(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "ENOENT"
  );
}

function isMemoryFact(value: unknown): value is MemoryFact {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  if (!("text" in value) || !("savedAt" in value)) {
    return false;
  }
  return typeof value.text === "string" && typeof value.savedAt === "string";
}

async function readMemory(): Promise<MemoryFile> {
  let raw: string;
  try {
    raw = await readFile(memoryPath, "utf8");
  } catch (error) {
    if (isMissingFile(error)) {
      return { facts: [] };
    }
    throw error;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("memory.json пошкоджено: очікується JSON.");
  }

  if (typeof parsed !== "object" || parsed === null || !("facts" in parsed)) {
    throw new Error("memory.json пошкоджено: немає поля facts.");
  }
  if (!Array.isArray(parsed.facts) || !parsed.facts.every(isMemoryFact)) {
    throw new Error("memory.json пошкоджено: facts має бути масивом фактів.");
  }

  return { facts: parsed.facts };
}

async function writeMemory(memory: MemoryFile): Promise<void> {
  await writeFile(memoryPath, `${JSON.stringify(memory, null, 2)}\n`, "utf8");
}

export async function saveMemory(fact: string): Promise<MemoryFile & { saved: true }> {
  console.log(`[tool] save_memory викликано локальним кодом: ${JSON.stringify({ fact })}`);

  const text = fact.trim();
  if (!text) {
    throw new Error("Порожній факт не записую.");
  }

  const memory = await readMemory();
  memory.facts.push({ text, savedAt: new Date().toISOString() });
  await writeMemory(memory);
  return { saved: true, facts: memory.facts };
}

export async function recallMemory(): Promise<MemoryFile> {
  console.log("[tool] recall_memory викликано локальним кодом");
  return readMemory();
}

const saveMemoryParameters = z.object({
  fact: z
    .string()
    .describe("Короткий факт про користувача, який треба зберегти між сесіями."),
});

export const saveMemoryTool = tool({
  name: "save_memory",
  description:
    "Записує нотатку у файл memory.json. Викликай, коли користувач просить запам'ятати факт про себе або записати в нотатки результат іншого інструмента: погоду, сезон, ціни.",
  parameters: saveMemoryParameters,
  execute: async (input) => saveMemory(input.fact),
});

export const recallMemoryTool = tool({
  name: "recall_memory",
  description:
    "Читає всі факти про користувача з memory.json. Викликай, коли питають, що ти про них пам'ятаєш, або коли відповідь залежить від раніше збережених уподобань. Файл переживає перезапуск процесу, на відміну від історії діалогу.",
  parameters: z.object({}),
  execute: async () => recallMemory(),
});

export const memoryTools = [saveMemoryTool, recallMemoryTool];
