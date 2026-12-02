import { errorResponse } from "@/lib/errors";
import { setTeamCount } from "@/lib/groups";
import { cleanCode, cleanTeamCount, readBody, requireToken } from "@/lib/validate";

type Context = { params: Promise<{ code: string }> };

export async function POST(request: Request, context: Context) {
  try {
    const { code } = await context.params;
    const body = await readBody(request);
    const group = await setTeamCount(cleanCode(code), requireToken(request), cleanTeamCount(body.teamCount));
    return Response.json(group);
  } catch (error) {
    return errorResponse(error);
  }
}
