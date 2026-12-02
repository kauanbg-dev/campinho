import { errorResponse } from "@/lib/errors";
import { addGoal } from "@/lib/groups";
import { cleanCode, cleanText, readBody, requireToken } from "@/lib/validate";

type Context = { params: Promise<{ code: string }> };

export async function POST(request: Request, context: Context) {
  try {
    const { code } = await context.params;
    const body = await readBody(request);
    const group = await addGoal(
      cleanCode(code),
      requireToken(request),
      cleanText(body.playerId, "jogador", 2, 80),
    );
    return Response.json(group);
  } catch (error) {
    return errorResponse(error);
  }
}
