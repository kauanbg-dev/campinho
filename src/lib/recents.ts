export type RecentPelada = {
  code: string;
  name: string;
  place: string;
  weekdayLabel: string;
  kickoffLabel: string;
  seenAt: number;
};

const KEY = "campinho:recents";
const LIMIT = 12;

export function readRecents(): RecentPelada[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is RecentPelada => {
        return (
          typeof item === "object" &&
          item !== null &&
          typeof (item as RecentPelada).code === "string" &&
          typeof (item as RecentPelada).name === "string"
        );
      })
      .slice(0, LIMIT);
  } catch {
    return [];
  }
}

export function forgetGroup(code: string): RecentPelada[] {
  try {
    const next = readRecents().filter((item) => item.code !== code.toUpperCase());
    localStorage.setItem(KEY, JSON.stringify(next));
    return next;
  } catch {
    return readRecents();
  }
}

export function rememberGroup(group: {
  code: string;
  name: string;
  place: string;
  weekdayLabel: string;
  kickoffLabel: string;
}): void {
  try {
    const next: RecentPelada = {
      code: group.code.toUpperCase(),
      name: group.name,
      place: group.place,
      weekdayLabel: group.weekdayLabel,
      kickoffLabel: group.kickoffLabel,
      seenAt: Date.now(),
    };
    const rest = readRecents().filter((item) => item.code !== next.code);
    localStorage.setItem(KEY, JSON.stringify([next, ...rest].slice(0, LIMIT)));
  } catch {
    // ignore quota / private mode
  }
}
