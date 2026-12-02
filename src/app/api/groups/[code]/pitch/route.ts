import { errorResponse } from "@/lib/errors";
import { setPitch } from "@/lib/groups";
import { cleanCode, cleanTeamSlot, readBody, requireToken } from "@/lib/validate";

type Context = { params: Promise<{ code: string }> };

export async function POST(request: Request, context: Context) {
  try {
    const { code } = await context.params;
    const body = await readBody(request);
    const group = await setPitch(
      cleanCode(code),
      requireToken(request),
      cleanTeamSlot(body.home),
      cleanTeamSlot(body.away),
    );
    return Response.json(group);
  } catch (error) {
    return errorResponse(error);
  }
}
