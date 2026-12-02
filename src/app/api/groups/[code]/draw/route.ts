import { errorResponse } from "@/lib/errors";
import { drawTeams } from "@/lib/groups";
import { cleanCode, cleanLineSize, readBody, requireToken } from "@/lib/validate";

type Context = { params: Promise<{ code: string }> };

export async function POST(request: Request, context: Context) {
  try {
    const { code } = await context.params;
    const body = await readBody(request);
    const group = await drawTeams(cleanCode(code), requireToken(request), cleanLineSize(body.lineSize));
    return Response.json(group);
  } catch (error) {
    return errorResponse(error);
  }
}
