import { errorResponse } from "@/lib/errors";
import { drawVest, resetVests } from "@/lib/groups";
import { cleanCode, requireToken } from "@/lib/validate";

type Context = { params: Promise<{ code: string }> };

export async function POST(request: Request, context: Context) {
  try {
    const { code } = await context.params;
    const group = await drawVest(cleanCode(code), requireToken(request));
    return Response.json(group);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: Request, context: Context) {
  try {
    const { code } = await context.params;
    const group = await resetVests(cleanCode(code), requireToken(request));
    return Response.json(group);
  } catch (error) {
    return errorResponse(error);
  }
}
