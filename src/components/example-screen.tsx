"use client";

import { useState } from "react";
import { GroupScreen } from "@/components/group-screen";
import {
  applyAddNames,
  applyClose,
  applyColors,
  applyDraw,
  applyEndPartida,
  applyGoal,
  applyPitch,
  applyKeeper,
  applyLineSize,
  applyMaxPlayers,
  applyTeamCount,
  applyRemoveGoal,
  applyRemovePlayer,
  applyRename,
  applyResetVests,
  applyDrawVest,
  applyRsvp,
  demoGroup,
} from "@/lib/demo";
import type { RsvpStatus } from "@/lib/types";

export function ExampleScreen() {
  const [group, setGroup] = useState(demoGroup);
  const [notice, setNotice] = useState<string | null>(null);

  function take(step: { group: ReturnType<typeof demoGroup>; error?: string }) {
    setGroup(step.group);
    setNotice(step.error ?? null);
  }

  return (
    <GroupScreen
      group={group}
      notice={notice}
      pending={false}
      demo
      onRsvp={(status: RsvpStatus) => take(applyRsvp(group, status))}
      onJoin={() => take({ group, error: "No exemplo você já está na lista, como Caio." })}
      onGoal={(playerId) => take(applyGoal(group, playerId))}
      onRemoveGoal={(goalId) => take(applyRemoveGoal(group, goalId))}
      onClose={() => take(applyClose(group))}
      onDraw={() => take(applyDraw(group))}
      onLineSize={(lineSize) => take(applyLineSize(group, lineSize))}
      onMaxPlayers={(maxPlayers) => take(applyMaxPlayers(group, maxPlayers))}
      onTeamCount={(teamCount) => take(applyTeamCount(group, teamCount))}
      onColors={(colors) => take(applyColors(group, colors))}
      onKeeper={(team) => take(applyKeeper(group, team))}
      onAddNames={(names) => take(applyAddNames(group, names))}
      onRename={(playerId, playerName) => take(applyRename(group, playerId, playerName))}
      onRemovePlayer={(playerId) => take(applyRemovePlayer(group, playerId))}
      onPitch={(home, away) => take(applyPitch(group, home, away))}
      onEndPartida={() => take(applyEndPartida(group))}
      onDrawVest={() => take(applyDrawVest(group))}
      onResetVests={() => take(applyResetVests(group))}
    />
  );
}
