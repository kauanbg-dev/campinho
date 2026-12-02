export const WEEKDAY_LABELS = [
  "Domingo",
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
] as const;

const WEEKDAY_FROM_SHORT: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export type ZonedParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  weekday: number;
};

export function zonedParts(now: Date, timeZone = "America/Sao_Paulo"): ZonedParts {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((part) => [part.type, part.value]),
  );
  let hour = Number(parts.hour);
  if (hour === 24) hour = 0;
  const weekday = WEEKDAY_FROM_SHORT[parts.weekday];
  if (weekday === undefined) {
    throw new Error("dia da semana desconhecido");
  }
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour,
    minute: Number(parts.minute),
    weekday,
  };
}

export function isoFromParts(year: number, month: number, day: number): string {
  const utc = new Date(Date.UTC(year, month - 1, day));
  const y = utc.getUTCFullYear();
  const m = String(utc.getUTCMonth() + 1).padStart(2, "0");
  const d = String(utc.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function todayIso(now = new Date(), timeZone = "America/Sao_Paulo"): string {
  const zoned = zonedParts(now, timeZone);
  return isoFromParts(zoned.year, zoned.month, zoned.day);
}

export function addDays(iso: string, days: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  return isoFromParts(year, month, day + days);
}

export function weekdayOf(iso: string): number {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function nextPlayedOn(
  weekday: number,
  kickoff: string,
  now = new Date(),
  timeZone = "America/Sao_Paulo",
): string {
  const zoned = zonedParts(now, timeZone);
  const [hour, minute] = kickoff.split(":").map(Number);
  let delta = (weekday - zoned.weekday + 7) % 7;
  const nowMinutes = zoned.hour * 60 + zoned.minute;
  const kickMinutes = hour * 60 + minute;
  if (delta === 0 && nowMinutes >= kickMinutes) delta = 7;
  return isoFromParts(zoned.year, zoned.month, zoned.day + delta);
}

export function nextMatchDate(weekday: number, afterIso: string, today: string): string {
  const start = addDays(afterIso, 1);
  const cursor = start > today ? start : today;
  const delta = (weekday - weekdayOf(cursor) + 7) % 7;
  return addDays(cursor, delta);
}

export function formatDayLabel(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const monthName = new Intl.DateTimeFormat("pt-BR", {
    month: "short",
    timeZone: "UTC",
  })
    .format(date)
    .replace(".", "");
  return `${day} de ${monthName}`;
}

export function formatMatchLabel(isoDate: string, weekday: number): string {
  return `${WEEKDAY_LABELS[weekday]}, ${formatDayLabel(isoDate)}`;
}

export function formatKickoff(kickoff: string): string {
  const [hour, minute] = kickoff.split(":");
  if (minute === "00") return `${Number(hour)}h`;
  return `${Number(hour)}h${minute}`;
}
