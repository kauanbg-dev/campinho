"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { lineupSentence, splitSizes } from "@/lib/lineup";
import { formatTally } from "@/lib/history";
import { mostWins, teamColorName, versusLabel } from "@/lib/pitch";
import { cn } from "@/lib/utils";
import type { Draw, Goal, GroupView, PastMatch, Person, PitchResult, PitchView, RsvpStatus } from "@/lib/types";

type GroupScreenProps = {
  group: GroupView;
  notice: string | null;
  pending: boolean;
  demo?: boolean;
  onRsvp: (status: RsvpStatus) => void | Promise<void>;
  onJoin: (name: string) => void | Promise<void>;
  onGoal: (playerId: string) => void | Promise<void>;
  onRemoveGoal: (goalId: string) => void | Promise<void>;
  onClose: () => void | Promise<void>;
  onDraw: () => void | Promise<void>;
  onLineSize: (lineSize: number) => void | Promise<void>;
  onMaxPlayers: (maxPlayers: number) => void | Promise<void>;
  onTeamCount: (teamCount: number) => void | Promise<void>;
  onColors: (colors: string[]) => void | Promise<void>;
  onKeeper: (team: number) => void | Promise<void>;
  onAddNames: (names: string) => void | Promise<void>;
  onRename: (playerId: string, name: string) => void | Promise<void>;
  onRemovePlayer: (playerId: string) => void | Promise<void>;
  onDrawVest: () => void | Promise<void>;
  onResetVests: () => void | Promise<void>;
  onPitch: (home: number, away: number) => void | Promise<void>;
  onEndPartida: () => void | Promise<void>;
};

function lastGoalId(goals: Goal[], playerId: string): string | null {
  for (let index = goals.length - 1; index >= 0; index -= 1) {
    if (goals[index]?.playerId === playerId) return goals[index].id;
  }
  return null;
}

type PodiumPlace = 1 | 2 | 3;

function podiumPlace(index: number, goals: number): PodiumPlace | null {
  if (goals <= 0 || index > 2) return null;
  return (index + 1) as PodiumPlace;
}

function RankMedal({ place }: { place: PodiumPlace }) {
  if (place === 1) {
    return (
      <span className="grid size-6 place-items-center" title="Artilheiro" aria-label="1º lugar">
        <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
          <path
            fill="#E2B13C"
            d="M5 7.5 8.2 10 12 5l3.8 5L19 7.5 17.5 14H6.5L5 7.5Z"
          />
          <rect x="7" y="14" width="10" height="2.2" rx="0.8" fill="#E2B13C" />
          <rect x="8.2" y="16.8" width="7.6" height="2.4" rx="1" fill="#C9952A" />
        </svg>
      </span>
    );
  }
  const fill = place === 2 ? "#A8B2BC" : "#C47A3A";
  const label = place === 2 ? "2º lugar" : "3º lugar";
  return (
    <span className="grid size-6 place-items-center" title={label} aria-label={label}>
      <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
        <circle cx="12" cy="13" r="7" fill={fill} />
        <circle cx="12" cy="13" r="4.6" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="1.4" />
        <text
          x="12"
          y="15.2"
          textAnchor="middle"
          fontSize="7.5"
          fontWeight="700"
          fill="rgba(20,24,28,0.72)"
        >
          {place}
        </text>
      </svg>
    </span>
  );
}

function MatchScoreboard({
  people,
  goals,
  pending,
  canEdit,
  onAdd,
  onRemove,
}: {
  people: Person[];
  goals: Goal[];
  pending: boolean;
  canEdit: boolean;
  onAdd: (playerId: string) => void;
  onRemove: (goalId: string) => void;
}) {
  const counts = new Map<string, number>();
  for (const goal of goals) {
    counts.set(goal.playerId, (counts.get(goal.playerId) ?? 0) + 1);
  }
  const total = goals.length;
  const rows = [...people].sort((left, right) => {
    const delta = (counts.get(right.id) ?? 0) - (counts.get(left.id) ?? 0);
    return delta !== 0 ? delta : left.name.localeCompare(right.name, "pt");
  });
  const podiumIds = rows
    .filter((person) => (counts.get(person.id) ?? 0) > 0)
    .slice(0, 3)
    .map((person) => person.id);

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex items-end justify-between gap-3 px-4 py-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">Placar</p>
          <p className="mt-1 text-[2rem] leading-none tabular-nums">{total}</p>
        </div>
        <p className="pb-1 text-sm text-muted-foreground">{total === 1 ? "gol no jogo" : "gols no jogo"}</p>
      </div>
      {rows.length === 0 ? (
        <p className="border-t border-border px-4 py-3 text-sm text-muted-foreground">Confirma quem vai antes de anotar o gol.</p>
      ) : (
        <ul>
          {rows.map((person) => {
            const count = counts.get(person.id) ?? 0;
            const undoId = lastGoalId(goals, person.id);
            const place = podiumPlace(podiumIds.indexOf(person.id), count);
            return (
              <li key={person.id} className="flex items-center gap-2 border-t border-border px-2 py-1.5">
                <span className="grid w-7 shrink-0 place-items-center">
                  {place ? <RankMedal place={place} /> : <span className="size-5" aria-hidden />}
                </span>
                <span className="min-w-0 flex-1 truncate text-base">{person.name}</span>
                {canEdit && undoId ? (
                  <button
                    type="button"
                    className="grid size-11 place-items-center text-lg text-muted-foreground disabled:opacity-40"
                    disabled={pending}
                    aria-label={`Tirar um gol de ${person.name}`}
                    onClick={() => onRemove(undoId)}
                  >
                    −
                  </button>
                ) : (
                  <span className="size-11" aria-hidden />
                )}
                <span className="w-8 text-center text-lg tabular-nums">{count}</span>
                {canEdit ? (
                  <button
                    type="button"
                    className="grid size-11 place-items-center text-lg disabled:opacity-40"
                    disabled={pending}
                    aria-label={`Gol de ${person.name}`}
                    onClick={() => onAdd(person.id)}
                  >
                    +
                  </button>
                ) : (
                  <span className="size-11" aria-hidden />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function PillNav<T extends string>({
  value,
  onChange,
  items,
}: {
  value: T;
  onChange: (next: T) => void;
  items: { id: T; label: string }[];
}) {
  return (
    <div
      className="grid w-full gap-1 rounded-xl bg-muted p-1"
      style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
    >
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className={cn(
            "min-h-12 rounded-lg px-1 text-sm font-medium",
            value === item.id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground",
          )}
          aria-pressed={value === item.id}
          onClick={() => onChange(item.id)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

function HistoryList({ matches }: { matches: PastMatch[] }) {
  const [openKey, setOpenKey] = useState<string | null>(null);
  return (
    <ul className="flex flex-col gap-4">
      {matches.map((match) => (
        <li key={match.playedOn} className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="border-b border-border px-4 py-3">
            <p className="text-base font-medium">{match.label}</p>
            <p className="mt-1 text-sm text-muted-foreground">{formatTally(match.scorers)}</p>
          </div>
          {match.teams.length === 0 ? (
            <p className="px-4 py-3 text-sm text-muted-foreground">Não teve sorteio nesse dia.</p>
          ) : (
            <ul>
              {match.teams.map((team, index) => {
                const key = `${match.playedOn}-${index}`;
                const open = openKey === key;
                const won = match.winners.includes(index) && match.winners.length === 1;
                const tied = match.winners.includes(index) && match.winners.length > 1;
                return (
                  <li key={key} className="border-b border-border last:border-b-0">
                    <button
                      type="button"
                      className="flex min-h-14 w-full items-center gap-3 px-4 text-left"
                      onClick={() => setOpenKey(open ? null : key)}
                      aria-expanded={open}
                    >
                      <span className="inline-block size-3 shrink-0 rounded-full" style={{ background: team.color }} aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">Time {index + 1}</span>
                        <span className="block text-sm text-muted-foreground">
                          {won ? "Ganhou o dia" : tied ? "Empate" : "No dia"}
                          {team.wins > 0 ? ` · ${team.wins} ${team.wins === 1 ? "partida" : "partidas"}` : ""}
                          {` · ${team.goals} ${team.goals === 1 ? "gol" : "gols"}`}
                        </span>
                      </span>
                      <span className="text-sm text-muted-foreground">{open ? "fechar" : "ver quem"}</span>
                    </button>
                    {open ? (
                      <ul className="bg-muted/50 px-4 pb-3">
                        {team.players.map((person) => (
                          <li key={person.id} className="flex min-h-11 items-center border-t border-border text-base">
                            {person.name}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}

function PitchStrip({
  draw,
  pitch,
  pending,
  canEdit,
  onPitch,
  onEnd,
}: {
  draw: Draw;
  pitch: PitchView;
  pending: boolean;
  canEdit: boolean;
  onPitch: (home: number, away: number) => void;
  onEnd: () => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const skipScroll = useRef(false);
  const settle = useRef<number | null>(null);
  const currentIndex = Math.max(
    0,
    pitch.pairs.findIndex((pair) => pair.home === pitch.home && pair.away === pitch.away),
  );

  useEffect(() => {
    const node = scroller.current;
    if (!node) return;
    skipScroll.current = true;
    node.scrollTo({ left: currentIndex * node.clientWidth, behavior: "auto" });
    const timer = window.setTimeout(() => {
      skipScroll.current = false;
    }, 80);
    return () => window.clearTimeout(timer);
  }, [currentIndex]);

  function go(delta: number) {
    const next = Math.min(pitch.pairs.length - 1, Math.max(0, currentIndex + delta));
    const pair = pitch.pairs[next];
    if (!pair || next === currentIndex) return;
    onPitch(pair.home, pair.away);
  }

  function onScroll() {
    if (skipScroll.current) return;
    const node = scroller.current;
    if (!node || node.clientWidth === 0) return;
    if (settle.current) window.clearTimeout(settle.current);
    settle.current = window.setTimeout(() => {
      const index = Math.round(node.scrollLeft / node.clientWidth);
      const pair = pitch.pairs[index];
      if (!pair || (pair.home === pitch.home && pair.away === pitch.away)) return;
      onPitch(pair.home, pair.away);
    }, 180);
  }

  return (
    <section className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        {pitch.pairs.length > 1 ? "Passe para o lado, ou use as setas, para ver o outro confronto." : "Os dois times estão em campo."}
      </p>
      {pitch.pairs.length > 1 ? (
        <div className="flex gap-2">
          <Button type="button" variant="outline" className="h-12 flex-1" disabled={pending || currentIndex === 0} onClick={() => go(-1)}>
            Anterior
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-12 flex-1"
            disabled={pending || currentIndex >= pitch.pairs.length - 1}
            onClick={() => go(1)}
          >
            Próximo
          </Button>
        </div>
      ) : null}
      <div
        ref={scroller}
        onScroll={onScroll}
        className="-mx-1 flex snap-x snap-mandatory overflow-x-auto pb-1"
      >
        {pitch.pairs.map((pair) => {
          const home = draw.teams[pair.home];
          const away = draw.teams[pair.away];
          if (!home || !away) return null;
          const live = pair.home === pitch.home && pair.away === pitch.away;
          return (
            <article
              key={`${pair.home}-${pair.away}`}
              className="w-full min-w-full shrink-0 snap-center px-1"
            >
              <div className="overflow-hidden rounded-2xl border border-border bg-card">
                <p className="px-4 pt-4 text-center text-base font-medium">
                  {versusLabel(home.color, away.color)}
                </p>
                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 py-5">
                  <div className="flex flex-col items-center gap-2">
                    <span className="size-10 rounded-full" style={{ background: home.color }} />
                    <span className="text-sm">{teamColorName(home.color)}</span>
                  </div>
                  <p className="text-center text-3xl tabular-nums">
                    {live ? pitch.liveHome : "–"}
                    <span className="mx-1 text-lg text-muted-foreground">x</span>
                    {live ? pitch.liveAway : "–"}
                  </p>
                  <div className="flex flex-col items-center gap-2">
                    <span className="size-10 rounded-full" style={{ background: away.color }} />
                    <span className="text-sm">{teamColorName(away.color)}</span>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
      {pitch.wins.some((value) => value > 0) ? (
        <p className="text-sm text-muted-foreground">
          {draw.teams
            .map((team, index) => `${teamColorName(team.color)} ${pitch.wins[index] ?? 0}`)
            .join(" · ")}
        </p>
      ) : null}
      {canEdit ? (
        <Button type="button" className="h-12 w-full" disabled={pending} onClick={onEnd}>
          Encerrar partida
        </Button>
      ) : null}
    </section>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">{children}</p>;
}

function PlayerRow({
  person,
  yours,
  note,
  keeper,
  onOpen,
}: {
  person: Person;
  yours: boolean;
  note?: string;
  keeper?: boolean;
  onOpen?: () => void;
}) {
  const row = (
    <>
      <span className="min-w-0 flex-1 truncate text-left">
        {person.name}
        {yours ? <span className="text-muted-foreground"> · você</span> : null}
        {!keeper && note ? <span className="text-muted-foreground"> · {note}</span> : null}
      </span>
      {keeper ? (
        <span className="shrink-0 rounded-full bg-[#1f6a42] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#e9f6ee] shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]">
          Gol
        </span>
      ) : null}
    </>
  );
  return (
    <li className="border-b border-border last:border-b-0">
      {onOpen ? (
        <button
          type="button"
          className="flex min-h-12 w-full items-center gap-2 py-2 text-base"
          onClick={onOpen}
        >
          {row}
        </button>
      ) : (
        <span className="flex min-h-12 items-center gap-2 py-2 text-base">{row}</span>
      )}
    </li>
  );
}

function TeamColumn({
  index,
  color,
  players,
  keeperShirt,
  youId,
  pending,
  canDraw,
  onKeeper,
}: {
  index: number;
  color: string;
  players: { id: string; name: string; shirt: number }[];
  keeperShirt: number | null;
  youId?: string;
  pending: boolean;
  canDraw: boolean;
  onKeeper: () => void;
}) {
  const keeper = players.find((person) => person.shirt === keeperShirt);
  return (
    <section className="overflow-hidden rounded-lg border border-border bg-card">
      <h3 className="flex items-center gap-2 border-b border-border px-3 py-2.5 text-sm font-medium">
        <span className="inline-block size-2.5 rounded-full" style={{ background: color }} aria-hidden />
        Time {index + 1}
        <span className="ml-auto font-normal text-muted-foreground">{players.length}</span>
      </h3>
      <ul className="px-3">
        {players.map((person) => (
          <PlayerRow
            key={person.id}
            person={person}
            yours={person.id === youId}
            keeper={person.shirt === keeperShirt}
            note={`${person.shirt}`}
          />
        ))}
      </ul>
      {canDraw ? (
        <button
          type="button"
          className="min-h-12 w-full border-t border-border px-3 py-3 text-left text-sm text-muted-foreground disabled:opacity-50"
          disabled={pending}
          onClick={onKeeper}
        >
          {keeper ? `${keeper.name} no gol. Trocar` : "Quem pega o gol?"}
        </button>
      ) : keeper ? (
        <p className="border-t border-border px-3 py-3 text-sm text-muted-foreground">{keeper.name} no gol.</p>
      ) : null}
    </section>
  );
}

function Roster({
  title,
  people,
  youId,
  onOpen,
}: {
  title: string;
  people: Person[];
  youId?: string;
  onOpen?: (person: Person) => void;
}) {
  if (people.length === 0) return null;
  return (
    <section>
      <div className="mb-1 flex items-baseline justify-between">
        <SectionLabel>{title}</SectionLabel>
        <span className="text-sm text-muted-foreground">{people.length}</span>
      </div>
      <ul className="rounded-lg border border-border bg-card px-3">
        {people.map((person) => (
          <PlayerRow
            key={person.id}
            person={person}
            yours={person.id === youId}
            onOpen={onOpen ? () => onOpen(person) : undefined}
          />
        ))}
      </ul>
    </section>
  );
}

export function GroupScreen({
  group,
  notice,
  pending,
  demo = false,
  onRsvp,
  onJoin,
  onGoal,
  onRemoveGoal,
  onClose,
  onDraw,
  onLineSize,
  onMaxPlayers,
  onTeamCount,
  onColors,
  onKeeper,
  onAddNames,
  onRename,
  onRemovePlayer,
  onDrawVest,
  onResetVests,
  onPitch,
  onEndPartida,
}: GroupScreenProps) {
  const [name, setName] = useState("");
  const [guestNames, setGuestNames] = useState("");
  const [copied, setCopied] = useState(false);
  const [closing, setClosing] = useState(false);
  const [editing, setEditing] = useState<Person | null>(null);
  const [editName, setEditName] = useState("");
  const [area, setArea] = useState<"hoje" | "antes">("hoje");
  const [hojeTab, setHojeTab] = useState<"lista" | "jogo" | "gols" | "colete">("lista");
  const [antesTab, setAntesTab] = useState<"pessoas" | "times">("pessoas");
  const [openRank, setOpenRank] = useState<string | null>(null);
  const rankingPodiumIds = group.ranking.filter((row) => row.goals > 0).slice(0, 3).map((row) => row.id);
  const [partidaResult, setPartidaResult] = useState<PitchResult | null>(null);
  const resultsCount = useRef(group.pitch?.results.length ?? 0);
  const full = group.match.inside.length >= group.maxPlayers;
  const youIn = group.you ? group.match.inside.some((person) => person.id === group.you?.id) : false;
  const youOut = group.you ? group.match.out.some((person) => person.id === group.you?.id) : false;

  useEffect(() => {
    const count = group.pitch?.results.length ?? 0;
    if (count > resultsCount.current) {
      setPartidaResult(group.pitch?.results[count - 1] ?? null);
    }
    resultsCount.current = count;
  }, [group.pitch?.results]);

  function openPerson(person: Person) {
    setEditing(person);
    setEditName(person.name);
  }

  async function share() {
    const url = `${window.location.origin}/j/${group.code}`;
    const text = demo
      ? "Exemplo do Campinho, com gente inventada. Cria o seu para mandar um código de verdade."
      : [group.name, `${group.weekdayLabel}, ${group.kickoffLabel}${group.place ? ` · ${group.place}` : ""}`, `Entra com o código ${group.code}`, url].join("\n");
    try {
      if (!demo && typeof navigator.share === "function") {
        await navigator.share({ title: group.name, text, url });
        return;
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  async function join(event: React.FormEvent) {
    event.preventDefault();
    await onJoin(name);
  }

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-md flex-col gap-4 px-4 py-5 sm:px-5 sm:py-10">
      <header className="flex items-center justify-between gap-3">
        <Link href="/" className="text-[15px] font-semibold tracking-tight text-white">
          Campinho
        </Link>
        <button
          type="button"
          onClick={() => void share()}
          className="min-h-11 rounded-md border border-white/30 bg-white/15 px-3 text-sm tracking-wide text-white"
        >
          {group.code}
          <span className="ml-2 text-white/70">{copied ? "copiou" : "copiar"}</span>
        </button>
      </header>

      <div className="flex flex-col gap-6 rounded-2xl bg-[#f4f3ef] p-4 sm:p-5">

      {demo ? (
        <p className="text-sm leading-6 text-muted-foreground">
          Exemplo. Nada salva.{" "}
          <Link href="/" className="text-foreground underline underline-offset-2">
            Cria a sua
          </Link>
        </p>
      ) : null}

      {notice ? (
        <p role="alert" className="text-sm text-destructive">
          {notice}
        </p>
      ) : null}

      <Dialog open={Boolean(partidaResult)} onOpenChange={(open) => !open && setPartidaResult(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {partidaResult && group.draw
                ? partidaResult.winner === null
                  ? "Empate"
                  : `${teamColorName(group.draw.teams[partidaResult.winner]?.color ?? "#1b5e34")} ganhou`
                : "Partida"}
            </DialogTitle>
            <DialogDescription>
              {partidaResult
                ? `${partidaResult.homeGoals} a ${partidaResult.awayGoals}. O placar desta partida zerou; o dia continua.`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" onClick={() => setPartidaResult(null)}>
              Ok
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div>
        <h1 className="text-[1.45rem] leading-tight">{group.name}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {group.match.label} · {group.kickoffLabel}
          {group.place ? ` · ${group.place}` : ""}
        </p>
        <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-2 text-sm">
          <span>
            {group.match.inside.length}/{group.maxPlayers} confirmados
          </span>
          {group.you ? (
            <select
              aria-label="Vagas"
              value={group.maxPlayers}
              disabled={pending}
              onChange={(event) => void onMaxPlayers(Number(event.target.value))}
              className="field h-11 w-auto min-w-[7.5rem] max-w-[10rem]"
            >
              {Array.from({ length: 25 }, (_, index) => index + 6).map((size) => (
                <option key={size} value={size}>
                  {size} vagas
                </option>
              ))}
            </select>
          ) : null}
        </p>
      </div>

      {group.you ? (
        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            className="h-12"
            variant={youIn ? "default" : "outline"}
            aria-pressed={youIn}
            disabled={pending || (full && !youIn)}
            onClick={() => void onRsvp("in")}
          >
            Eu vou
          </Button>
          <Button
            type="button"
            className="h-12"
            variant={youOut ? "destructive" : "outline"}
            aria-pressed={youOut}
            disabled={pending}
            onClick={() => void onRsvp("out")}
          >
            Hoje não
          </Button>
        </div>
      ) : (
        <form onSubmit={(event) => void join(event)} className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
          <Label htmlFor="seu-nome">Seu nome</Label>
          <Input
            id="seu-nome"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Como te chamam"
            maxLength={24}
            enterKeyHint="done"
            autoComplete="nickname"
            required
          />
          <Button type="submit" className="h-12" disabled={pending}>
            Entra na lista
          </Button>
        </form>
      )}

      {full && group.you && !youIn ? (
        <p className="text-sm text-muted-foreground">Tá cheio. Quando alguém cair fora, a vaga abre.</p>
      ) : null}

      <div className="flex min-w-0 flex-col gap-3">
        <div className="sticky top-0 z-10 space-y-2 bg-[#f4f3ef] py-1">
        <PillNav
          value={area}
          onChange={setArea}
          items={[
            { id: "hoje", label: "Hoje" },
            { id: "antes", label: "Antes" },
          ]}
        />
        {area === "hoje" ? (
          <PillNav
            value={hojeTab}
            onChange={setHojeTab}
            items={[
              { id: "lista", label: "Lista" },
              { id: "jogo", label: "Times" },
              { id: "gols", label: "Gols" },
              { id: "colete", label: "Colete" },
            ]}
          />
        ) : (
          <PillNav
            value={antesTab}
            onChange={setAntesTab}
            items={[
              { id: "pessoas", label: "Ranking" },
              { id: "times", label: "Times" },
            ]}
          />
        )}
        </div>

        {area === "hoje" && hojeTab === "lista" ? (
        <div className="flex flex-col gap-5 pt-1">
          {group.match.inside.length === 0 ? (
            <p className="text-sm text-muted-foreground">Ainda ninguém falou que vai.</p>
          ) : (
            <Roster
              title="Vai"
              people={group.match.inside}
              youId={group.you?.id}
              onOpen={group.you ? openPerson : undefined}
            />
          )}
          <Roster
            title="Não respondeu"
            people={group.match.waiting}
            youId={group.you?.id}
            onOpen={group.you ? openPerson : undefined}
          />
          <Roster
            title="Caiu fora"
            people={group.match.out}
            youId={group.you?.id}
            onOpen={group.you ? openPerson : undefined}
          />
          {group.you ? <p className="text-sm text-muted-foreground">Toca no nome para corrigir ou tirar.</p> : null}
          {group.you && !full ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const next = guestNames.trim();
                if (!next) return;
                void Promise.resolve(onAddNames(next)).then(() => setGuestNames(""));
              }}
              className="flex flex-col gap-2"
            >
              <Label htmlFor="nomes">Pôr na lista</Label>
              <Input
                id="nomes"
                value={guestNames}
                onChange={(event) => setGuestNames(event.target.value)}
                placeholder="Juca, Lila, Teo"
                maxLength={200}
                enterKeyHint="send"
                autoComplete="off"
              />
              <Button type="submit" variant="outline" className="h-12 w-full" disabled={pending}>
                Põe
              </Button>
            </form>
          ) : null}
          <Dialog
            open={Boolean(editing)}
            onOpenChange={(open) => {
              if (!open) setEditing(null);
            }}
          >
            <DialogContent>
              <form
                className="flex flex-col gap-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  const next = editName.trim();
                  if (!editing || !next) return;
                  void Promise.resolve(onRename(editing.id, next)).then(() => setEditing(null));
                }}
              >
                <DialogHeader>
                  <DialogTitle>Nome</DialogTitle>
                  <DialogDescription>
                    {editing?.id === group.you?.id
                      ? "Esse é o seu nome. Se tirar, você sai da lista neste celular."
                      : "Corrige ou tira. Gols e ranking dessa pessoa saem junto."}
                  </DialogDescription>
                </DialogHeader>
                <Label htmlFor="corrigir">Nome</Label>
                <Input
                  id="corrigir"
                  value={editName}
                  onChange={(event) => setEditName(event.target.value)}
                  maxLength={24}
                  autoComplete="nickname"
                  enterKeyHint="done"
                />
                <DialogFooter>
                  <Button type="submit" className="h-12" disabled={pending}>
                    Salva
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-12"
                    disabled={pending}
                    onClick={() => {
                      if (!editing) return;
                      void Promise.resolve(onRemovePlayer(editing.id)).then(() => setEditing(null));
                    }}
                  >
                    Tira
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
        ) : null}

        {area === "hoje" && hojeTab === "jogo" ? (
        <div className="flex flex-col gap-4 pt-1">
          <p className="text-sm leading-6 text-muted-foreground">
            {lineupSentence(group.match.inside.length, group.lineSize, group.teamCount)}
          </p>
          {group.you ? (
            <details className="rounded-xl border border-border bg-card px-4 py-2">
              <summary className="flex min-h-12 cursor-pointer list-none items-center text-sm font-medium">
                Ajustar times
              </summary>
              <div className="grid grid-cols-2 gap-3 pb-3">
                <label className="flex flex-col gap-1.5 text-sm">
                  Por time
                  <select
                    value={group.lineSize}
                    disabled={pending}
                    onChange={(event) => void onLineSize(Number(event.target.value))}
                    className="field"
                  >
                    {Array.from({ length: 9 }, (_, index) => index + 3).map((size) => (
                      <option key={size} value={size}>
                        {size}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1.5 text-sm">
                  Quantos times
                  <select
                    value={group.teamCount}
                    disabled={pending}
                    onChange={(event) => void onTeamCount(Number(event.target.value))}
                    className="field"
                  >
                    {Array.from({ length: 5 }, (_, index) => index + 2).map((count) => (
                      <option key={count} value={count}>
                        {count}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <fieldset className="flex flex-col gap-2 pb-3">
                <legend className="text-sm text-muted-foreground">Cor do colete</legend>
                <div className="flex flex-wrap gap-3">
                  {Array.from({ length: group.teamCount }, (_, index) => (
                    <label key={index} className="flex items-center gap-2 text-sm">
                      {index + 1}
                      <input
                        type="color"
                        aria-label={`Cor do time ${index + 1}`}
                        value={group.colors[index] ?? "#1b3a32"}
                        disabled={pending}
                        className="size-11 min-h-11 min-w-11 border border-border bg-card p-0.5"
                        onChange={(event) => {
                          const next = [...group.colors];
                          next[index] = event.target.value;
                          void onColors(next.slice(0, 6));
                        }}
                      />
                    </label>
                  ))}
                </div>
              </fieldset>
            </details>
          ) : null}
          {splitSizes(group.match.inside.length, group.teamCount, group.lineSize).length < 2 ? (
            <p className="text-sm text-muted-foreground">Falta gente. Cada time precisa de pelo menos duas pessoas.</p>
          ) : group.you ? (
            <Button type="button" className="h-12 w-full" disabled={pending} onClick={() => void onDraw()}>
              {group.draw ? "Misturar de novo" : "Sortear"}
            </Button>
          ) : (
            <p className="text-sm text-muted-foreground">Entra na lista para sortear.</p>
          )}
          {group.draw?.outdated ? (
            <p className="text-sm text-muted-foreground">Mudou a lista. Esse sorteio ficou velho.</p>
          ) : null}
          {group.draw && !group.draw.outdated && group.pitch ? (
            <PitchStrip
              draw={group.draw}
              pitch={group.pitch}
              pending={pending}
              canEdit={Boolean(group.you)}
              onPitch={(home, away) => void onPitch(home, away)}
              onEnd={() => void onEndPartida()}
            />
          ) : null}
          {group.draw && !group.draw.outdated ? (
            <div className="grid gap-3">
              {group.draw.teams.map((team, index) => (
                <TeamColumn
                  key={`${team.color}-${index}`}
                  index={index}
                  color={team.color}
                  players={team.players}
                  keeperShirt={team.keeperShirt}
                  youId={group.you?.id}
                  pending={pending}
                  canDraw={Boolean(group.you)}
                  onKeeper={() => void onKeeper(index)}
                />
              ))}
            </div>
          ) : null}
          {group.draw && !group.draw.outdated && group.draw.leftover.length > 0 ? (
            <Roster title="De fora" people={group.draw.leftover} youId={group.you?.id} />
          ) : null}
          {group.you && group.draw && !group.draw.outdated ? (
            <Dialog open={closing} onOpenChange={setClosing}>
              <Button type="button" variant="outline" className="h-12 w-full" onClick={() => setClosing(true)}>
                Encerrar pelada de hoje
              </Button>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Encerra a pelada de hoje?</DialogTitle>
                  <DialogDescription>
                    {(() => {
                      const champs = mostWins(group.pitch?.wins ?? []);
                      if (champs.length === 1 && group.draw) {
                        const team = group.draw.teams[champs[0]!];
                        return team
                          ? `O ${teamColorName(team.color)} mais ganhou hoje. A lista zera e abre o próximo ${group.weekdayLabel.toLowerCase()}.`
                          : `A lista zera e abre o próximo ${group.weekdayLabel.toLowerCase()}.`;
                      }
                      if (champs.length > 1) {
                        return `Empate no dia. A lista zera e abre o próximo ${group.weekdayLabel.toLowerCase()}.`;
                      }
                      return `Ainda ninguém fechou uma partida. A lista zera e abre o próximo ${group.weekdayLabel.toLowerCase()}.`;
                    })()}
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setClosing(false)}>
                    Voltar
                  </Button>
                  <Button
                    type="button"
                    disabled={pending}
                    onClick={() => {
                      void Promise.resolve(onClose())
                        .then(() => setClosing(false))
                        .catch(() => undefined);
                    }}
                  >
                    Encerrar
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          ) : null}
        </div>
        ) : null}

        {area === "hoje" && hojeTab === "gols" ? (
        <div className="flex flex-col gap-4 pt-1">
          {group.match.inside.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {group.you ? "Confirma quem vai antes de anotar o gol." : "Entra na lista para anotar um gol."}
            </p>
          ) : (
            <MatchScoreboard
              people={
                group.pitch && group.draw
                  ? [
                      ...(group.draw.teams[group.pitch.home]?.players ?? []),
                      ...(group.draw.teams[group.pitch.away]?.players ?? []),
                    ]
                  : group.match.inside
              }
              goals={group.match.goals}
              pending={pending}
              canEdit={Boolean(group.you)}
              onAdd={(playerId) => void onGoal(playerId)}
              onRemove={(goalId) => void onRemoveGoal(goalId)}
            />
          )}
          {group.pitch && group.draw ? (
            <p className="text-sm text-muted-foreground">
              Gols desta partida: {versusLabel(group.draw.teams[group.pitch.home]?.color ?? "#1b5e34", group.draw.teams[group.pitch.away]?.color ?? "#c45c26")}.
            </p>
          ) : null}
        </div>
        ) : null}

        {area === "hoje" && hojeTab === "colete" ? (
        <div className="flex flex-col gap-4 pt-1">
          <p className="text-sm leading-6 text-muted-foreground">
            Quem lava o colete. Quem já lavou nesta rodada não entra de novo.
          </p>
          {group.vests.holder ? (
            <p className="rounded-xl border border-border bg-card px-4 py-4 text-base">
              Agora é {group.vests.holder.name}.
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">Ainda ninguém levou nesta rodada.</p>
          )}
          {group.you ? (
            group.vests.eligible.length > 0 ? (
              <Button type="button" className="h-12 w-full" disabled={pending} onClick={() => void onDrawVest()}>
                Sortear
              </Button>
            ) : (
              <p className="text-sm text-muted-foreground">
                {group.match.inside.length === 0
                  ? "Confirma quem vai antes de sortear."
                  : "Todo mundo que veio hoje já lavou."}
              </p>
            )
          ) : (
            <p className="text-sm text-muted-foreground">Entra na lista para sortear.</p>
          )}
          {group.vests.eligible.length > 0 ? (
            <p className="text-sm text-muted-foreground">
              Podem sair: {group.vests.eligible.map((person) => person.name).join(", ")}.
            </p>
          ) : null}
          {group.vests.washed.length > 0 ? (
            <section>
              <SectionLabel>Já lavaram</SectionLabel>
              <ul className="mt-1 rounded-xl border border-border bg-card px-4">
                {group.vests.washed.map((person) => (
                  <li key={person.id} className="flex min-h-12 items-center border-b border-border last:border-b-0">
                    {person.name}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {group.you && group.vests.washed.length > 0 ? (
            <Button type="button" variant="outline" className="h-12 w-full" disabled={pending} onClick={() => void onResetVests()}>
              Nova rodada
            </Button>
          ) : null}
        </div>
        ) : null}

        {area === "antes" && antesTab === "pessoas" ? (
        <div className="flex flex-col gap-4 pt-1">
          <p className="text-sm text-muted-foreground">Gols e quantos jogos cada um foi. Toca no nome para ver as datas.</p>
          <ol className="overflow-hidden rounded-xl border border-border bg-card">
            {group.ranking.map((row, index) => {
              const open = openRank === row.id;
              const place = podiumPlace(rankingPodiumIds.indexOf(row.id), row.goals);
              return (
                <li key={row.id} className="border-b border-border last:border-b-0">
                  <button
                    type="button"
                    className="grid min-h-14 w-full grid-cols-[1.75rem_1fr_auto] items-center gap-3 px-4 text-left"
                    onClick={() => setOpenRank(open ? null : row.id)}
                    aria-expanded={open}
                  >
                    <span className="grid place-items-center">
                      {place ? (
                        <RankMedal place={place} />
                      ) : (
                        <span className="tabular-nums text-muted-foreground">{index + 1}</span>
                      )}
                    </span>
                    <span className="truncate">{row.name}</span>
                    <span className="text-sm text-muted-foreground">
                      {row.goals} gols · {row.presences} jogos
                    </span>
                  </button>
                  {open && row.goalDays.length > 0 ? (
                    <p className="px-4 pb-3 pl-12 text-sm text-muted-foreground">
                      {row.goalDays
                        .map((day) => (day.count > 1 ? `${day.label} (${day.count})` : day.label))
                        .join(" · ")}
                    </p>
                  ) : null}
                  {open && row.goalDays.length === 0 ? (
                    <p className="px-4 pb-3 pl-12 text-sm text-muted-foreground">Ainda sem gol.</p>
                  ) : null}
                </li>
              );
            })}
          </ol>
        </div>
        ) : null}

        {area === "antes" && antesTab === "times" ? (
        <div className="flex flex-col gap-4 pt-1">
          <p className="text-sm leading-6 text-muted-foreground">
            Peladas que já fecharam. O time com mais gols naquele dia ganhou. Toca para ver quem jogou.
          </p>
          {group.history.length === 0 ? (
            <p className="text-sm text-muted-foreground">Fecha o jogo em Hoje → Gols para guardar os times aqui.</p>
          ) : (
            <HistoryList matches={group.history} />
          )}
        </div>
        ) : null}
      </div>
      </div>
    </div>
  );
}
