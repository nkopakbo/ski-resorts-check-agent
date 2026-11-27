export function fold(value: string): string {
  return value
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/-/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function foldUk(value: string): string {
  return fold(value).replace(/i/g, "і");
}

export function contentText(content: unknown): string {
  if (typeof content === "string") {
    return content;
  }
  if (!Array.isArray(content)) {
    return "";
  }
  const parts: string[] = [];
  for (const part of content) {
    if (typeof part === "object" && part !== null && "text" in part && typeof part.text === "string") {
      parts.push(part.text);
    }
  }
  return parts.join("\n");
}

export function userTexts(input: unknown): string[] {
  if (typeof input === "string") {
    return input.trim() ? [input] : [];
  }
  if (!Array.isArray(input)) {
    return [];
  }

  const texts: string[] = [];
  for (const item of input) {
    if (typeof item !== "object" || item === null || !("role" in item) || item.role !== "user") {
      continue;
    }
    if (!("content" in item)) {
      continue;
    }
    const text = contentText(item.content).trim();
    if (text) {
      texts.push(text);
    }
  }
  return texts;
}

export function functionToolNames(output: unknown): string[] {
  if (!Array.isArray(output)) {
    return [];
  }
  const names: string[] = [];
  for (const item of output) {
    const name = readFunctionName(item);
    if (name) {
      names.push(name);
    }
  }
  return names;
}

function readFunctionName(item: unknown): string | undefined {
  if (typeof item !== "object" || item === null) {
    return undefined;
  }
  if ("type" in item && item.type === "function_call" && "name" in item && typeof item.name === "string") {
    return item.name;
  }
  if ("rawItem" in item) {
    return readFunctionName(item.rawItem);
  }
  return undefined;
}
