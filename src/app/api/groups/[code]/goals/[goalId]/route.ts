import { errorResponse } from "@/lib/errors";
import { removeGoal } from "@/lib/groups";
import { cleanCode, cleanText, requireToken } from "@/lib/validate";

type Context = { params: Promise<{ code: string; goalId: string }> };

export async function DELETE(request: Request, context: Context) {
  try {
    const { code, goalId } = await context.params;
    const group = await removeGoal(
      cleanCode(code),
      requireToken(request),
      cleanText(decodeURIComponent(goalId), "gol", 2, 80),
    );
    return Response.json(group);
  } catch (error) {
    return errorResponse(error);
  }
}
