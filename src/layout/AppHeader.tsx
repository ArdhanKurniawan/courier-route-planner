"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useSidebar } from "@/context/SidebarContext";
import { ThemeToggleButton } from "@/components/common/ThemeToggleButton";

const sessionAction =
  "inline-flex min-h-11 shrink-0 items-center rounded-lg border border-gray-300 px-3 text-sm font-medium text-gray-700 hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:opacity-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800";

export default function AppHeader({ authenticated }: { authenticated: boolean }) {
  const { isExpanded, isMobileOpen, toggleSidebar, toggleMobileSidebar } =
    useSidebar();

  return (
    <header className="sticky top-0 z-30 flex w-full items-center gap-3 border-b border-gray-200 bg-white px-4 py-3 md:px-6 dark:border-gray-800 dark:bg-gray-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-white focus:p-3 focus:text-brand-600"
      >
        Lewati ke konten
      </a>
      <button
        id="desktop-navigation-toggle"
        type="button"
        aria-label="Ubah lebar sidebar"
        aria-expanded={isExpanded}
        aria-controls="app-sidebar"
        onClick={toggleSidebar}
        className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-gray-200 text-gray-600 xl:flex dark:border-gray-800 dark:text-gray-400"
      >
        <MenuIcon />
      </button>
      <button
        id="mobile-navigation-toggle"
        type="button"
        aria-label={isMobileOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
        aria-expanded={isMobileOpen}
        aria-controls="app-sidebar"
        onClick={toggleMobileSidebar}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-gray-200 text-gray-600 xl:hidden dark:border-gray-800 dark:text-gray-400"
      >
        <MenuIcon />
      </button>
      <Link
        href="/"
        className="min-w-0 flex-1 text-gray-800 dark:text-white/90"
      >
        <span className="block text-sm font-semibold sm:text-base">
          Courier Route Planner
        </span>
        <span className="hidden text-xs text-gray-500 sm:block dark:text-gray-400">
          Web Admin Route Optimization
        </span>
      </Link>
      <ThemeToggleButton />
      {authenticated ? <LogoutButton /> : (
        <Link href="/login" aria-label="Masuk sebagai admin" prefetch={false} className={sessionAction}>
          Masuk
        </Link>
      )}
    </header>
  );
}

function LogoutButton() {
  const inFlight = useRef(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function logout() {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setFailed(false);
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      if (!response.ok) throw new Error("Logout unavailable.");
      window.location.replace("/login");
    } catch {
      inFlight.current = false;
      setPending(false);
      setFailed(true);
    }
  }

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        disabled={pending}
        onClick={logout}
        className={sessionAction}
      >
        {pending ? "Keluar…" : "Keluar"}
      </button>
      {failed && (
        <p role="alert" className="absolute top-full right-0 mt-2 w-52 rounded-lg border border-gray-200 bg-white p-3 text-sm text-error-700 shadow-sm dark:border-gray-700 dark:bg-gray-900 dark:text-error-400">
          Belum dapat keluar. Silakan coba lagi.
        </p>
      )}
    </div>
  );
}

function MenuIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3 5h14M3 10h14M3 15h14"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
