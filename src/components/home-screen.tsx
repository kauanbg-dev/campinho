"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, clearToken, storeToken } from "@/lib/client";
import { forgetGroup, readRecents, rememberGroup, type RecentPelada } from "@/lib/recents";
import type { GroupView } from "@/lib/types";

const DAYS = [
  [4, "Quinta"],
  [5, "Sexta"],
  [6, "Sábado"],
  [0, "Domingo"],
  [1, "Segunda"],
  [2, "Terça"],
  [3, "Quarta"],
] as const;

const TIMES = Array.from({ length: 16 }, (_, index) => {
  const hour = 16 + Math.floor(index / 2);
  const minute = index % 2 === 0 ? "00" : "30";
  return `${String(hour).padStart(2, "0")}:${minute}`;
});

export function HomeScreen() {
  const router = useRouter();
  const [step, setStep] = useState<"pick" | "enter" | "create">("pick");
  const [name, setName] = useState("");
  const [place, setPlace] = useState("");
  const [weekday, setWeekday] = useState("4");
  const [kickoff, setKickoff] = useState("19:00");
  const [maxPlayers, setMaxPlayers] = useState("12");
  const [playerName, setPlayerName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [recents, setRecents] = useState<RecentPelada[]>([]);

  useEffect(() => {
    setRecents(readRecents());
  }, []);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      const result = await api<{ token: string; group: GroupView }>("/api/groups", {
        body: {
          name,
          place,
          weekday: Number(weekday),
          kickoff,
          maxPlayers: Number(maxPlayers),
          playerName,
        },
      });
      storeToken(result.group.code, result.token);
      rememberGroup(result.group);
      router.push(`/j/${result.group.code}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não deu para criar o campinho.");
      setPending(false);
    }
  }

  function enter(event: React.FormEvent) {
    event.preventDefault();
    const next = code.trim().toUpperCase().replace(/\s+/g, "");
    if (!/^[A-Z0-9]{6}$/.test(next)) {
      setError("O código tem 6 letras ou números.");
      return;
    }
    router.push(`/j/${next}`);
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-6 px-5 py-8 sm:py-12">
      <p className="text-[15px] font-semibold tracking-tight text-white">Campinho</p>

      {step === "pick" ? (
        <div className="flex flex-col gap-3">
          <Button type="button" className="h-14 w-full bg-white text-base text-[#163828] hover:bg-white/90" onClick={() => setStep("enter")}>
            Entrar com o código
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-14 w-full border-white/50 bg-white/10 text-base text-white hover:bg-white/20 hover:text-white"
            onClick={() => setStep("create")}
          >
            Criar a pelada
          </Button>
        </div>
      ) : null}

      {step === "enter" ? (
        <form onSubmit={enter} className="flex flex-col gap-3 rounded-xl bg-[#f4f3ef] p-4">
          <Input
            id="codigo"
            value={code}
            onChange={(event) => setCode(event.target.value.toUpperCase())}
            placeholder="Código"
            autoCapitalize="characters"
            maxLength={6}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            className="tracking-[0.18em]"
            autoFocus
          />
          <Button type="submit" className="h-12 w-full">
            Entrar
          </Button>
          <button
            type="button"
            className="min-h-11 text-sm text-muted-foreground"
            onClick={() => {
              setError(null);
              setStep("pick");
            }}
          >
            Voltar
          </button>
        </form>
      ) : null}

      {step === "create" ? (
        <form onSubmit={(event) => void create(event)} className="flex flex-col gap-4 rounded-xl bg-[#f4f3ef] p-4">
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="nome">Nome do jogo</Label>
              <Input id="nome" value={name} onChange={(event) => setName(event.target.value)} placeholder="Quinta no campinho" maxLength={40} required autoComplete="off" enterKeyHint="next" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="lugar">Lugar</Label>
              <Input id="lugar" value={place} onChange={(event) => setPlace(event.target.value)} placeholder="Society da rua 4" maxLength={48} autoComplete="street-address" enterKeyHint="next" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="dia">Dia</Label>
                <select
                  id="dia"
                  value={weekday}
                  onChange={(event) => setWeekday(event.target.value)}
                  className="field"
                >
                  {DAYS.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="hora">Hora</Label>
                <select
                  id="hora"
                  value={kickoff}
                  onChange={(event) => setKickoff(event.target.value)}
                  required
                  className="field"
                >
                  {TIMES.map((time) => (
                    <option key={time} value={time}>
                      {time.endsWith(":00") ? `${Number(time.slice(0, 2))}h` : `${Number(time.slice(0, 2))}h${time.slice(3)}`}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="vagas">Vagas</Label>
                <Input id="vagas" type="number" inputMode="numeric" min={6} max={30} value={maxPlayers} onChange={(event) => setMaxPlayers(event.target.value)} required enterKeyHint="next" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="eu">Seu nome</Label>
                <Input id="eu" value={playerName} onChange={(event) => setPlayerName(event.target.value)} placeholder="Como te chamam" autoComplete="nickname" maxLength={24} required enterKeyHint="done" />
              </div>
            </div>
          </div>
          <Button type="submit" className="h-12 w-full" disabled={pending}>
            {pending ? "Espera…" : "Criar a pelada"}
          </Button>
          <button
            type="button"
            className="min-h-11 text-sm text-muted-foreground"
            onClick={() => {
              setError(null);
              setStep("pick");
            }}
          >
            Voltar
          </button>
        </form>
      ) : null}

      {error ? (
        <p role="alert" className="text-sm text-white">
          {error}
        </p>
      ) : null}

      {recents.length > 0 ? (
        <section className="flex flex-col gap-2">
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-white/70">Suas peladas</p>
          <ul className="overflow-hidden rounded-xl bg-[#f4f3ef]">
            {recents.map((item) => (
              <li key={item.code} className="flex items-stretch border-b border-border last:border-b-0">
                <Link href={`/j/${item.code}`} className="flex min-h-14 min-w-0 flex-1 flex-col justify-center px-4 py-3">
                  <span className="font-medium">{item.name}</span>
                  <span className="text-sm text-muted-foreground">
                    {item.weekdayLabel} · {item.kickoffLabel}
                    {item.place ? ` · ${item.place}` : ""}
                    <span className="ml-2 tracking-wide">{item.code}</span>
                  </span>
                </Link>
                <button
                  type="button"
                  className="min-h-14 shrink-0 px-4 text-sm text-muted-foreground"
                  aria-label={`Tira ${item.name} da lista`}
                  onClick={() => {
                    clearToken(item.code);
                    setRecents(forgetGroup(item.code));
                  }}
                >
                  Apagar
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
