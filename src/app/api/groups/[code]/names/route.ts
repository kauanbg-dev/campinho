import { errorResponse } from "@/lib/errors";
import { addNames } from "@/lib/groups";
import { cleanCode, cleanNames, readBody, requireToken } from "@/lib/validate";

type Context = { params: Promise<{ code: string }> };

export async function POST(request: Request, context: Context) {
  try {
    const { code } = await context.params;
    const body = await readBody(request);
    const group = await addNames(cleanCode(code), requireToken(request), cleanNames(body.names ?? body.name));
    return Response.json(group);
  } catch (error) {
    return errorResponse(error);
  }
}
