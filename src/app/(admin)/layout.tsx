import { AuthConfigurationError } from "@/config/auth";
import AdminShell from "@/layout/AdminShell";
import { HttpError } from "@/lib/http/request-security";
import { requireAdmin } from "@/lib/security/admin";

export const dynamic = "force-dynamic";

async function hasAdminSession() {
  try {
    await requireAdmin();
    return true;
  } catch (error) {
    if (
      error instanceof AuthConfigurationError ||
      (error instanceof HttpError && (error.status === 401 || error.status === 403))
    ) return false;
    throw error;
  }
}

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const authenticated = await hasAdminSession();
  return <AdminShell authenticated={authenticated}>{children}</AdminShell>;
}
