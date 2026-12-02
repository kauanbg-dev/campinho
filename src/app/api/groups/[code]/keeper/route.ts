import { errorResponse } from "@/lib/errors";
import { drawKeeper } from "@/lib/groups";
import { cleanCode, cleanTeamSlot, readBody, requireToken } from "@/lib/validate";

type Context = { params: Promise<{ code: string }> };

export async function POST(request: Request, context: Context) {
  try {
    const { code } = await context.params;
    const body = await readBody(request);
    const group = await drawKeeper(cleanCode(code), requireToken(request), cleanTeamSlot(body.team));
    return Response.json(group);
  } catch (error) {
    return errorResponse(error);
  }
}
