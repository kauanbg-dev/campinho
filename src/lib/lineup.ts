export const LINE_MIN = 3;
export const LINE_MAX = 11;
export const COLOR_SLOTS = 6;

export const DEFAULT_COLORS = ["#1b5e34", "#2458a6", "#1c1915", "#9b2c2c", "#c45c26", "#6b4c9a"];

export function planTeams(confirmed: number, lineSize: number): { teamCount: number; leftover: number } {
  if (!Number.isInteger(confirmed) || confirmed < 0) {
    return { teamCount: 0, leftover: 0 };
  }
  if (!Number.isInteger(lineSize) || lineSize < LINE_MIN) {
    return { teamCount: 0, leftover: confirmed };
  }
  const teamCount = Math.floor(confirmed / lineSize);
  return { teamCount, leftover: confirmed - teamCount * lineSize };
}

export function splitSizes(confirmed: number, teamCount: number, lineSize: number): number[] {
  if (!Number.isInteger(confirmed) || confirmed < 0) return [];
  if (!Number.isInteger(teamCount) || teamCount < 2 || teamCount > COLOR_SLOTS) return [];
  if (!Number.isInteger(lineSize) || lineSize < LINE_MIN || confirmed < teamCount * 2) return [];
  const playing = Math.min(confirmed, teamCount * lineSize);
  if (playing < teamCount * 2) return [];
  const base = Math.floor(playing / teamCount);
  let extra = playing % teamCount;
  return Array.from({ length: teamCount }, () => {
    const size = base + (extra > 0 ? 1 : 0);
    if (extra > 0) extra -= 1;
    return size;
  });
}

export function lineupSentence(confirmed: number, lineSize: number, teamCount: number): string {
  const sizes = splitSizes(confirmed, teamCount, lineSize);
  const times = teamCount === 1 ? "1 time" : `${teamCount} times`;
  if (sizes.length === 0) {
    return `${confirmed} na lista, ${lineSize} por time. Com ${times} ainda não fecha.`;
  }
  const leftover = confirmed - sizes.reduce((sum, size) => sum + size, 0);
  const sobra = leftover === 0 ? "Fecha todo mundo." : leftover === 1 ? "Um fica de fora." : `${leftover} ficam de fora.`;
  return `${confirmed} na lista, ${lineSize} por time, ${times}. ${sobra}`;
}

export function parseColors(value: string): string[] {
  const colors = [...DEFAULT_COLORS];
  value.split(",").forEach((part, index) => {
    const color = part.trim().toLowerCase();
    if (index < COLOR_SLOTS && /^#[0-9a-f]{6}$/.test(color)) colors[index] = color;
  });
  return colors;
}

export function inkOn(hex: string): string {
  const value = Number.parseInt(hex.slice(1), 16);
  const red = (value >> 16) & 255;
  const green = (value >> 8) & 255;
  const blue = value & 255;
  const light = (0.2126 * red + 0.7152 * green + 0.0722 * blue) / 255;
  return light > 0.62 ? "#1c1915" : "#f6f3ea";
}
