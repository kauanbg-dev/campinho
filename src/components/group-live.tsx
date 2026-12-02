"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { GroupScreen } from "@/components/group-screen";
import { api, clearToken, readStoredToken, storeToken } from "@/lib/client";
import { rememberGroup } from "@/lib/recents";
import type { GroupView, RsvpStatus } from "@/lib/types";

export function GroupLive({ code }: { code: string }) {
  const normalized = code.toUpperCase();
  const valid = /^[A-Z0-9]{6}$/.test(normalized);
  const [group, setGroup] = useState<GroupView | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(valid);
  const [loadError, setLoadError] = useState<string | null>(
    valid ? null : "O código tem 6 letras ou números.",
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const load = useCallback(async () => {
    if (!valid) return;
    setLoading(true);
    setLoadError(null);
    const stored = readStoredToken(normalized);
    try {
      const next = await api<GroupView>(`/api/groups/${normalized}`, { token: stored });
      if (stored && !next.you) clearToken(normalized);
      setToken(stored && next.you ? stored : null);
      setGroup(next);
      rememberGroup(next);
      document.title = `${next.name} · Campinho`;
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Não achei esse campinho.");
    } finally {
      setLoading(false);
    }
  }, [normalized, valid]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [load]);

  async function run(task: () => Promise<GroupView | { token: string; group: GroupView }>) {
    setNotice(null);
    setPending(true);
    try {
      const result = await task();
      if ("token" in result) {
        storeToken(normalized, result.token);
        setToken(result.token);
        setGroup(result.group);
        rememberGroup(result.group);
      } else {
        if (token && !result.you) {
          clearToken(normalized);
          setToken(null);
        }
        setGroup(result);
        rememberGroup(result);
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Não deu para completar agora.");
    } finally {
      setPending(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto flex w-full max-w-md flex-col gap-4 px-5 py-10">
        <p className="text-[15px] font-semibold tracking-tight text-white">Campinho</p>
        <p className="text-white/80">Abrindo o campinho…</p>
        <div className="h-8 w-2/3 animate-pulse rounded-md bg-white/20" />
        <div className="h-24 animate-pulse rounded-xl bg-white/15" />
        <div className="h-40 animate-pulse rounded-xl bg-white/15" />
      </div>
    );
  }

  if (!group) {
    return (
      <div className="mx-auto flex w-full max-w-md flex-col gap-4 px-5 py-10">
        <Link href="/" className="text-[15px] font-semibold tracking-tight text-white">
          Campinho
        </Link>
        <h1 className="text-2xl text-white">Não achei esse campinho</h1>
        <p role="alert" className="text-white/80">
          {loadError}
        </p>
        <Link href="/" className="text-white underline underline-offset-4">
          Voltar e tentar outro código
        </Link>
      </div>
    );
  }

  return (
    <GroupScreen
      group={group}
      notice={notice}
      pending={pending}
      onRsvp={(status: RsvpStatus) =>
        run(() => api<GroupView>(`/api/groups/${normalized}/rsvp`, { token, body: { status } }))
      }
      onJoin={(playerName) =>
        run(() =>
          api<{ token: string; group: GroupView }>(`/api/groups/${normalized}/join`, {
            body: { playerName },
          }),
        )
      }
      onGoal={(playerId) =>
        run(() => api<GroupView>(`/api/groups/${normalized}/goals`, { token, body: { playerId } }))
      }
      onRemoveGoal={(goalId) =>
        run(() =>
          api<GroupView>(`/api/groups/${normalized}/goals/${goalId}`, { method: "DELETE", token }),
        )
      }
      onClose={() => run(() => api<GroupView>(`/api/groups/${normalized}/close`, { token, body: {} }))}
      onDraw={() =>
        run(() => api<GroupView>(`/api/groups/${normalized}/draw`, { token, body: { lineSize: group.lineSize } }))
      }
      onLineSize={(lineSize) =>
        run(() => api<GroupView>(`/api/groups/${normalized}/line`, { token, body: { lineSize } }))
      }
      onMaxPlayers={(maxPlayers) =>
        run(() => api<GroupView>(`/api/groups/${normalized}/vagas`, { token, body: { maxPlayers } }))
      }
      onTeamCount={(teamCount) =>
        run(() => api<GroupView>(`/api/groups/${normalized}/teams`, { token, body: { teamCount } }))
      }
      onColors={(colors) =>
        run(() => api<GroupView>(`/api/groups/${normalized}/colors`, { token, body: { colors } }))
      }
      onKeeper={(team) =>
        run(() => api<GroupView>(`/api/groups/${normalized}/keeper`, { token, body: { team } }))
      }
      onAddNames={(names) =>
        run(() => api<GroupView>(`/api/groups/${normalized}/names`, { token, body: { names } }))
      }
      onRename={(playerId, playerName) =>
        run(() =>
          api<GroupView>(`/api/groups/${normalized}/players/${playerId}`, {
            method: "PATCH",
            token,
            body: { playerName },
          }),
        )
      }
      onRemovePlayer={(playerId) =>
        run(() =>
          api<GroupView>(`/api/groups/${normalized}/players/${playerId}`, { method: "DELETE", token }),
        )
      }
      onPitch={(home, away) =>
        run(() => api<GroupView>(`/api/groups/${normalized}/pitch`, { token, body: { home, away } }))
      }
      onEndPartida={() => run(() => api<GroupView>(`/api/groups/${normalized}/partida`, { token, body: {} }))}
      onDrawVest={() => run(() => api<GroupView>(`/api/groups/${normalized}/vests`, { token, body: {} }))}
      onResetVests={() =>
        run(() => api<GroupView>(`/api/groups/${normalized}/vests`, { method: "DELETE", token }))
      }
    />
  );
}
