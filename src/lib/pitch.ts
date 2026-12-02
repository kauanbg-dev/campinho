export type PitchPair = {
  home: number;
  away: number;
};

export type PitchResult = {
  home: number;
  away: number;
  homeGoals: number;
  awayGoals: number;
  winner: number | null;
};

const NAMED: { name: string; rgb: [number, number, number] }[] = [
  { name: "Verde", rgb: [27, 94, 52] },
  { name: "Azul", rgb: [36, 88, 166] },
  { name: "Preto", rgb: [28, 25, 21] },
  { name: "Vermelho", rgb: [155, 44, 44] },
  { name: "Laranja", rgb: [196, 92, 38] },
  { name: "Roxo", rgb: [107, 76, 154] },
  { name: "Branco", rgb: [244, 241, 232] },
  { name: "Amarelo", rgb: [196, 160, 48] },
];

function hexRgb(hex: string): [number, number, number] {
  const value = hex.replace("#", "");
  return [parseInt(value.slice(0, 2), 16), parseInt(value.slice(2, 4), 16), parseInt(value.slice(4, 6), 16)];
}

export function teamColorName(hex: string): string {
  const rgb = hexRgb(hex);
  let best = NAMED[0]!;
  let distance = Infinity;
  for (const color of NAMED) {
    const d =
      (rgb[0] - color.rgb[0]) ** 2 + (rgb[1] - color.rgb[1]) ** 2 + (rgb[2] - color.rgb[2]) ** 2;
    if (d < distance) {
      distance = d;
      best = color;
    }
  }
  return best.name;
}

export function versusLabel(homeColor: string, awayColor: string): string {
  return `${teamColorName(homeColor)} contra ${teamColorName(awayColor)}`;
}

export function teamPairs(teamCount: number): PitchPair[] {
  const pairs: PitchPair[] = [];
  for (let home = 0; home < teamCount; home += 1) {
    for (let away = home + 1; away < teamCount; away += 1) {
      pairs.push({ home, away });
    }
  }
  return pairs;
}

export function liveScore(
  goals: { playerId: string }[],
  homeIds: Set<string>,
  awayIds: Set<string>,
): { home: number; away: number } {
  let home = 0;
  let away = 0;
  for (const goal of goals) {
    if (homeIds.has(goal.playerId)) home += 1;
    else if (awayIds.has(goal.playerId)) away += 1;
  }
  return { home, away };
}

export function partidaWinner(home: number, away: number, homeGoals: number, awayGoals: number): number | null {
  if (homeGoals === awayGoals) return null;
  return homeGoals > awayGoals ? home : away;
}

export function countWins(teamCount: number, results: { winner: number | null }[]): number[] {
  const wins = Array.from({ length: teamCount }, () => 0);
  for (const result of results) {
    if (result.winner === null) continue;
    wins[result.winner] = (wins[result.winner] ?? 0) + 1;
  }
  return wins;
}

export function mostWins(wins: number[]): number[] {
  const best = Math.max(0, ...wins);
  if (best === 0) return [];
  return wins.flatMap((value, index) => (value === best ? [index] : []));
}
