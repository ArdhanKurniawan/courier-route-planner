import { FormalHistoryDetailError } from "@/application/optimization/formal-experiment-service";
import { isFormalHistoryTesting, readFormalHistoryDetail } from "@/lib/http/formal-history-api";
import { errorResponse, HttpError, privateJson } from "@/lib/http/request-security";
import { requireAdmin } from "@/lib/security/admin";
import { formalHistoryIdentity } from "@/lib/validation/formal-history";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const detailErrors = {
  UNAVAILABLE: [503, "Formal history detail is unavailable."],
  CORRUPT_HISTORY: [503, "Stored formal history could not be verified."],
  HISTORY_DETAIL_LIMIT: [422, "Stored formal history exceeds the web detail limit."],
} as const;

export async function GET(request: Request) {
  if (request.method !== "GET") {
    return privateJson(
      { error: { code: "METHOD_NOT_ALLOWED", message: "Formal history only supports GET." } },
      405,
      { Allow: "GET" },
    );
  }

  try {
    const { environment } = await requireAdmin();
    if (environment !== "testing" || !isFormalHistoryTesting())
      throw new HttpError(403, "FORBIDDEN", "Formal history is only available in Testing.");

    const { search, searchParams } = new URL(request.url);
    const identity = search.length <= 384 && searchParams.size === 2 &&
      formalHistoryIdentity.safeParse(Object.fromEntries(searchParams));
    if (!identity || !identity.success)
      throw new HttpError(400, "INVALID_INPUT", "A canonical formal execution identity is required.");

    const body = await readFormalHistoryDetail(identity.data, request.signal);
    if (body === null) throw new HttpError(404, "NOT_FOUND", "Stored formal history was not found.");
    return new Response(body, {
      headers: { "Content-Type": "application/json", "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    if (error instanceof HttpError) return errorResponse(error);
    const code = error instanceof FormalHistoryDetailError ? error.code : "UNAVAILABLE";
    const [status, message] = detailErrors[code];
    return errorResponse(new HttpError(status, code, message));
  }
}
