export type RsvpStatus = "in" | "out";

export type Person = {
  id: string;
  name: string;
};

export type Goal = {
  id: string;
  playerId: string;
  playerName: string;
};

export type GoalDay = {
  playedOn: string;
  label: string;
  count: number;
};

export type PastTeam = {
  color: string;
  players: Person[];
  goals: number;
  wins: number;
};

export type PastMatch = {
  playedOn: string;
  label: string;
  scorers: string[];
  teams: PastTeam[];
  winners: number[];
};

export type RankingRow = {
  id: string;
  name: string;
  goals: number;
  presences: number;
  goalDays: GoalDay[];
};

export type SquadPlayer = Person & {
  shirt: number;
};

export type Squad = {
  color: string;
  players: SquadPlayer[];
  keeperShirt: number | null;
};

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

export type PitchView = {
  home: number;
  away: number;
  pairs: PitchPair[];
  liveHome: number;
  liveAway: number;
  results: PitchResult[];
  wins: number[];
  startedAtGoalCount: number;
};

export type Draw = {
  lineSize: number;
  teamCount: number;
  leftover: Person[];
  teams: Squad[];
  outdated: boolean;
};

export type GroupView = {
  code: string;
  name: string;
  place: string;
  weekday: number;
  weekdayLabel: string;
  kickoff: string;
  kickoffLabel: string;
  maxPlayers: number;
  you: Person | null;
  youAreOwner: boolean;
  liberada: boolean;
  lineSize: number;
  teamCount: number;
  colors: string[];
  match: {
    id: string;
    playedOn: string;
    label: string;
    inside: Person[];
    out: Person[];
    waiting: Person[];
    goals: Goal[];
  };
  draw: Draw | null;
  pitch: PitchView | null;
  vests: VestView;
  ranking: RankingRow[];
  history: PastMatch[];
};

export type VestView = {
  holder: Person | null;
  washed: Person[];
  eligible: Person[];
};
