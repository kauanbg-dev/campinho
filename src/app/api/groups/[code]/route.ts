import { errorResponse } from "@/lib/errors";
import { loadGroup } from "@/lib/groups";
import { cleanCode, readToken } from "@/lib/validate";

type Context = { params: Promise<{ code: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const { code } = await context.params;
    const group = await loadGroup(cleanCode(code), readToken(request));
    return Response.json(group);
  } catch (error) {
    return errorResponse(error);
  }
}
