import { errorResponse } from "@/lib/errors";
import { setMaxPlayers } from "@/lib/groups";
import { cleanCode, cleanMaxPlayers, readBody, requireToken } from "@/lib/validate";

type Context = { params: Promise<{ code: string }> };

export async function POST(request: Request, context: Context) {
  try {
    const { code } = await context.params;
    const body = await readBody(request);
    const group = await setMaxPlayers(cleanCode(code), requireToken(request), cleanMaxPlayers(body.maxPlayers));
    return Response.json(group);
  } catch (error) {
    return errorResponse(error);
  }
}
