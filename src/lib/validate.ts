import { PeladaError } from "@/lib/errors";

export function cleanText(value: unknown, label: string, min: number, max: number): string {
  if (typeof value !== "string") {
    throw new PeladaError(400, `Diz o ${label}.`);
  }
  const text = value.trim().replace(/\s+/g, " ");
  if (text.length < min) {
    throw new PeladaError(400, `O ${label} precisa ter pelo menos ${min} letras.`);
  }
  if (text.length > max) {
    throw new PeladaError(400, `O ${label} passa de ${max} letras.`);
  }
  return text;
}

export function splitNames(raw: string): string[] {
  return raw
    .split(/[\n,;]+|\se\s/gi)
    .map((part) => part.trim().replace(/\s+/g, " "))
    .filter((part) => part.length >= 2);
}

export function cleanNames(value: unknown): string[] {
  const parts =
    typeof value === "string"
      ? splitNames(value)
      : Array.isArray(value)
        ? value.flatMap((item) => (typeof item === "string" ? splitNames(item) : []))
        : [];
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const part of parts) {
    if (part.length > 24) {
      throw new PeladaError(400, "Algum nome passa de 24 letras.");
    }
    const key = part.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(part);
  }
  if (unique.length === 0) {
    throw new PeladaError(400, "Escreve pelo menos um nome.");
  }
  if (unique.length > 20) {
    throw new PeladaError(400, "Põe no máximo 20 nomes de uma vez.");
  }
  return unique;
}

export function cleanCode(value: unknown): string {
  if (typeof value !== "string") {
    throw new PeladaError(400, "Diz o código do campinho.");
  }
  const code = value.trim().toUpperCase().replace(/\s+/g, "");
  if (!/^[A-Z0-9]{6}$/.test(code)) {
    throw new PeladaError(400, "O código tem 6 letras ou números.");
  }
  return code;
}

export function cleanWeekday(value: unknown): number {
  const weekday = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) {
    throw new PeladaError(400, "Escolhe o dia do campinho.");
  }
  return weekday;
}

export function cleanKickoff(value: unknown): string {
  if (typeof value !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    throw new PeladaError(400, "Escolhe um horário válido.");
  }
  return value;
}

export function cleanMaxPlayers(value: unknown): number {
  const max = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(max) || max < 6 || max > 30) {
    throw new PeladaError(400, "As vagas ficam entre 6 e 30.");
  }
  return max;
}

export function cleanLineSize(value: unknown): number {
  const size = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(size) || size < 3 || size > 11) {
    throw new PeladaError(400, "Na linha ficam de 3 a 11.");
  }
  return size;
}

export function cleanColors(value: unknown): string[] {
  if (!Array.isArray(value) || value.length < 2 || value.length > 6) {
    throw new PeladaError(400, "Escolhe a cor de cada time.");
  }
  return value.map((color) => {
    if (typeof color !== "string" || !/^#[0-9a-fA-F]{6}$/.test(color)) {
      throw new PeladaError(400, "Escolhe uma cor válida.");
    }
    return color.toLowerCase();
  });
}

export function cleanTeamCount(value: unknown): number {
  const count = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(count) || count < 2 || count > 6) {
    throw new PeladaError(400, "Os times ficam entre 2 e 6.");
  }
  return count;
}

export function cleanTeamSlot(value: unknown): number {
  const slot = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(slot) || slot < 0 || slot > 5) {
    throw new PeladaError(400, "Escolhe um time da lista.");
  }
  return slot;
}

export function cleanDayWins(value: unknown, teamCount: number): number[] {
  if (teamCount < 2) return [];
  if (value === undefined || value === null) {
    return Array.from({ length: teamCount }, () => 0);
  }
  if (!Array.isArray(value) || value.length !== teamCount) {
    throw new PeladaError(400, "Diz quantas partidas cada time ganhou.");
  }
  return value.map((item) => {
    const wins = typeof item === "number" ? item : Number(item);
    if (!Number.isInteger(wins) || wins < 0 || wins > 30) {
      throw new PeladaError(400, "As vitórias de cada time ficam entre 0 e 30.");
    }
    return wins;
  });
}

export function cleanStatus(value: unknown): "in" | "out" {
  if (value !== "in" && value !== "out") {
    throw new PeladaError(400, "Diz se você vai ou não.");
  }
  return value;
}

export async function readBody(request: Request): Promise<Record<string, unknown>> {
  const text = await request.text();
  if (text.length > 4000) {
    throw new PeladaError(413, "Mensagem grande demais.");
  }
  if (text.trim() === "") return {};
  try {
    const parsed = JSON.parse(text) as unknown;
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      throw new PeladaError(400, "Não entendi o que você enviou.");
    }
    return parsed as Record<string, unknown>;
  } catch (error) {
    if (error instanceof PeladaError) throw error;
    throw new PeladaError(400, "Não entendi o que você enviou.");
  }
}

export function readToken(request: Request): string | null {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+([A-Za-z0-9_-]{20,128})$/.exec(header);
  return match?.[1] ?? null;
}

export function requireToken(request: Request): string {
  const token = readToken(request);
  if (!token) {
    throw new PeladaError(401, "Entra no campinho com o seu nome para fazer isso.");
  }
  return token;
}
