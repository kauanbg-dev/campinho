import { errorResponse } from "@/lib/errors";
import { setRsvp } from "@/lib/groups";
import { cleanCode, cleanStatus, readBody, requireToken } from "@/lib/validate";

type Context = { params: Promise<{ code: string }> };

export async function POST(request: Request, context: Context) {
  try {
    const { code } = await context.params;
    const body = await readBody(request);
    const group = await setRsvp(cleanCode(code), requireToken(request), cleanStatus(body.status));
    return Response.json(group);
  } catch (error) {
    return errorResponse(error);
  }
}
