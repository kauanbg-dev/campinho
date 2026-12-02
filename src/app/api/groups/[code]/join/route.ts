import { errorResponse } from "@/lib/errors";
import { joinGroup } from "@/lib/groups";
import { cleanCode, cleanText, readBody } from "@/lib/validate";

type Context = { params: Promise<{ code: string }> };

export async function POST(request: Request, context: Context) {
  try {
    const { code } = await context.params;
    const body = await readBody(request);
    const result = await joinGroup(cleanCode(code), cleanText(body.playerName, "nome", 2, 24));
    return Response.json(result);
  } catch (error) {
    return errorResponse(error);
  }
}
