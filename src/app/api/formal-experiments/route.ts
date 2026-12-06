import { FormalExperimentError } from "@/application/optimization/formal-experiment-service";
import { isFormalHistoryTesting, listFormalHistory } from "@/lib/http/formal-history-api";
import { errorResponse, HttpError, privateJson } from "@/lib/http/request-security";
import { requireAdmin } from "@/lib/security/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  // Next can delegate an implicit HEAD request to GET.
  if (request.method !== "GET") {
    return privateJson(
      { error: { code: "METHOD_NOT_ALLOWED", message: "Formal history only supports GET." } },
      405,
      { Allow: "GET" },
    );
  }

  try {
    const { environment } = await requireAdmin();
    if (environment !== "testing" || !isFormalHistoryTesting()) {
      throw new HttpError(403, "FORBIDDEN", "Formal history is only available in Testing.");
    }
    if (new URL(request.url).search) {
      throw new HttpError(400, "INVALID_INPUT", "Formal history does not accept query parameters.");
    }
    return privateJson(await listFormalHistory());
  } catch (error) {
    return errorResponse(error instanceof FormalExperimentError
      ? new HttpError(503, "UNAVAILABLE", "Formal history is unavailable.")
      : error);
  }
}
