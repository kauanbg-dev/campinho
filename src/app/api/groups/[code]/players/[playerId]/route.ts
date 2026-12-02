import { errorResponse } from "@/lib/errors";
import { removePlayer, renamePlayer } from "@/lib/groups";
import { cleanCode, cleanText, readBody, requireToken } from "@/lib/validate";

type Context = { params: Promise<{ code: string; playerId: string }> };

export async function PATCH(request: Request, context: Context) {
  try {
    const { code, playerId } = await context.params;
    const body = await readBody(request);
    const group = await renamePlayer(
      cleanCode(code),
      requireToken(request),
      cleanText(decodeURIComponent(playerId), "jogador", 2, 80),
      cleanText(body.playerName, "nome", 2, 24),
    );
    return Response.json(group);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: Request, context: Context) {
  try {
    const { code, playerId } = await context.params;
    const group = await removePlayer(
      cleanCode(code),
      requireToken(request),
      cleanText(decodeURIComponent(playerId), "jogador", 2, 80),
    );
    return Response.json(group);
  } catch (error) {
    return errorResponse(error);
  }
}
