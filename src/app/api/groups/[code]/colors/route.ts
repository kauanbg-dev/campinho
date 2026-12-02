import { errorResponse } from "@/lib/errors";
import { setColors } from "@/lib/groups";
import { cleanCode, cleanColors, readBody, requireToken } from "@/lib/validate";

type Context = { params: Promise<{ code: string }> };

export async function POST(request: Request, context: Context) {
  try {
    const { code } = await context.params;
    const body = await readBody(request);
    const group = await setColors(cleanCode(code), requireToken(request), cleanColors(body.colors));
    return Response.json(group);
  } catch (error) {
    return errorResponse(error);
  }
}
