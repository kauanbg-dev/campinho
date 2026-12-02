import { errorResponse } from "@/lib/errors";
import { createGroup } from "@/lib/groups";
import { cleanKickoff, cleanMaxPlayers, cleanText, cleanWeekday, readBody } from "@/lib/validate";

function cleanPlace(value: unknown): string {
  if (typeof value !== "string" || value.trim() === "") return "";
  return cleanText(value, "lugar", 2, 48);
}

export async function POST(request: Request) {
  try {
    const body = await readBody(request);
    const result = await createGroup({
      name: cleanText(body.name, "nome do campinho", 2, 40),
      place: cleanPlace(body.place),
      weekday: cleanWeekday(body.weekday),
      kickoff: cleanKickoff(body.kickoff),
      maxPlayers: cleanMaxPlayers(body.maxPlayers),
      playerName: cleanText(body.playerName, "nome", 2, 24),
    });
    return Response.json(result);
  } catch (error) {
    return errorResponse(error);
  }
}
