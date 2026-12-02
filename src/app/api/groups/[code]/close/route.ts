import { errorResponse } from "@/lib/errors";
import { closeMatch } from "@/lib/groups";
import { cleanCode, cleanDayWins, readBody, requireToken } from "@/lib/validate";

type Context = { params: Promise<{ code: string }> };

export async function POST(request: Request, context: Context) {
  try {
    const { code } = await context.params;
    const body = await readBody(request);
    const teamCount = Array.isArray(body.wins) ? body.wins.length : 0;
    const wins = cleanDayWins(body.wins, teamCount);
    const group = await closeMatch(cleanCode(code), requireToken(request), wins);
    return Response.json(group);
  } catch (error) {
    return errorResponse(error);
  }
}
