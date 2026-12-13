import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AdminLayout from "@/app/(admin)/layout";
import LegacyModule, { generateStaticParams } from "@/app/(admin)/[module]/page";
import { AuthConfigurationError } from "@/config/auth";
import { HttpError } from "@/lib/http/request-security";

const mocks = vi.hoisted(() => {
  const notFoundError = new Error("not found");
  return {
    requireAdmin: vi.fn(),
    routerReplace: vi.fn(),
    replaceDocument: vi.fn(),
    redirect: vi.fn((path: string) => { throw new Error(path); }),
    notFound: vi.fn(() => { throw notFoundError; }),
    notFoundError,
  };
});

vi.mock("@/lib/security/admin", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/layout/AppSidebar", () => ({ default: () => null }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.routerReplace }),
  usePathname: () => "/results",
  redirect: mocks.redirect,
  notFound: mocks.notFound,
}));
vi.mock("@/context/SidebarContext", () => ({
  useSidebar: () => ({
    isDesktop: true, isExpanded: true, isMobileOpen: false, isHovered: false,
  }),
}));
vi.mock("@/context/ThemeContext", () => ({
  useTheme: () => ({ theme: "light", toggleTheme: vi.fn() }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireAdmin.mockResolvedValue({});
  vi.stubGlobal("location", { replace: mocks.replaceDocument });
});
afterEach(() => vi.unstubAllGlobals());

async function renderShell() {
  render(await AdminLayout({ children: <h1>Results</h1> }));
  return within(screen.getByRole("banner"));
}

describe("global admin logout", () => {
  it("posts only after activation and replaces the document to discard the cached admin shell", async () => {
    const reply = Promise.withResolvers<Response>();
    const fetch = vi.fn().mockReturnValue(reply.promise);
    vi.stubGlobal("fetch", fetch);
    const header = await renderShell();
    expect(header.getByRole("button", { name: "Aktifkan tema gelap" })).toBeVisible();
    expect(header.queryByRole("link", { name: "Masuk sebagai admin" })).not.toBeInTheDocument();
    const button = header.getByRole("button", { name: "Keluar" });
    expect(fetch).not.toHaveBeenCalled();

    fireEvent.click(button);
    fireEvent.click(button);
    expect(button).toBeDisabled();
    expect(button).toHaveTextContent("Keluar…");
    expect(fetch).toHaveBeenCalledExactlyOnceWith("/api/auth/logout", {
      method: "POST", credentials: "same-origin", cache: "no-store",
      headers: { "Content-Type": "application/json" }, body: "{}",
    });
    await act(async () => { reply.resolve(Response.json({ ok: true })); });
    expect(mocks.replaceDocument).toHaveBeenCalledExactlyOnceWith("/login");
    expect(mocks.routerReplace).not.toHaveBeenCalled();
  });

  it("shows a recoverable error without routing away when logout fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 403 })));
    const header = await renderShell();
    fireEvent.click(header.getByRole("button", { name: "Keluar" }));
    expect(await header.findByRole("alert")).toHaveTextContent("Belum dapat keluar. Silakan coba lagi.");
    expect(header.getByRole("button", { name: "Keluar" })).toBeEnabled();
    expect(mocks.replaceDocument).not.toHaveBeenCalled();
  });

  it.each([
    new HttpError(401, "UNAUTHORIZED", "Denied"),
    new HttpError(403, "FORBIDDEN", "Denied"),
    new AuthConfigurationError(),
  ])("leaves the shell available without showing logout for %s", async (error) => {
    mocks.requireAdmin.mockRejectedValueOnce(error);
    const header = await renderShell();
    expect(header.queryByRole("button", { name: "Keluar" })).not.toBeInTheDocument();
    expect(header.getByRole("link", { name: "Masuk sebagai admin" })).toHaveAttribute("href", "/login");
    expect(screen.getByRole("heading", { name: "Results" })).toBeVisible();
  });
});

describe("legacy research links", () => {
  it.each(["benchmark-batches", "export-results"])("redirects /%s directly to formal history", async (module) => {
    await expect(LegacyModule({ params: Promise.resolve({ module }) })).rejects.toThrow("/experiments#riwayat-formal");
    expect(mocks.redirect).toHaveBeenCalledExactlyOnceWith("/experiments#riwayat-formal");
  });

  it("recognizes only the two legacy paths", async () => {
    expect(generateStaticParams()).toEqual([{ module: "benchmark-batches" }, { module: "export-results" }]);
    await expect(LegacyModule({ params: Promise.resolve({ module: "unknown" }) })).rejects.toBe(mocks.notFoundError);
    expect(mocks.redirect).not.toHaveBeenCalled();
  });
});
