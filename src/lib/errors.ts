export class PeladaError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  if ("code" in error && error.code === "23505") return true;
  const message = "message" in error && typeof error.message === "string" ? error.message : "";
  return message.toLowerCase().includes("unique") || message.toLowerCase().includes("duplicate");
}

export function errorResponse(error: unknown): Response {
  if (error instanceof PeladaError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  const message = error instanceof Error ? error.message : "erro";
  console.error("campinho", message);
  return Response.json(
    { error: "Não deu para completar agora. Tenta de novo." },
    { status: 500 },
  );
}
