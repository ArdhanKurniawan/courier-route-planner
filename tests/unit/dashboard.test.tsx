import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Dashboard from "@/app/(admin)/page";
import About from "@/app/(admin)/about/page";

describe("route planner dashboard", () => {
  it("shows the application identity", () => {
    render(<Dashboard />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Courier Route Planner" }),
    ).toBeVisible();
    expect(screen.getByText("Web Admin Route Optimization")).toBeVisible();
  });

  it("links the practical admin workflow and distinguishes stored and local results", () => {
    render(<Dashboard />);

    expect(screen.getByRole("link", { name: "Benchmark Cases" })).toHaveAttribute("href", "/benchmark-cases");
    expect(screen.getByRole("link", { name: "Run Optimization" })).toHaveAttribute("href", "/optimization");
    expect(screen.getByRole("link", { name: "Results" })).toHaveAttribute("href", "/results");
    expect(screen.getByRole("link", { name: "Riwayat formal" })).toHaveAttribute("href", "/experiments#riwayat-formal");
    expect(screen.getByText(/JSONL lokal/)).toBeVisible();
    expect(screen.getByText(/CSV.*Testing/)).toBeVisible();
    expect(screen.queryByText(/Gate 2|Belum diimplementasikan/)).not.toBeInTheDocument();
  });

  it("reports actual MVP scope and environment-gated capabilities in About", () => {
    render(<About />);
    expect(screen.getByText(/Hybrid Nearest Neighbor \+ 2-Opt/)).toBeVisible();
    expect(screen.getByText(/Riwayat formal.*Testing/)).toBeVisible();
    expect(screen.getByText(/penyimpanan riwayat dari browser dinonaktifkan/i)).toBeVisible();
    expect(screen.queryByText(/Gate 2|belum diimplementasikan/)).not.toBeInTheDocument();
  });

  it("links application information to /about", () => {
    render(<Dashboard />);

    expect(
      screen.getByRole("link", { name: "Lihat informasi aplikasi" }),
    ).toHaveAttribute("href", "/about");
  });

  it.each(["Revenue", "Monthly Sales", "Monthly Target"])(
    "keeps the e-commerce demo text %s absent",
    (text) => {
      render(<Dashboard />);

      expect(screen.queryByText(new RegExp(text, "i"))).not.toBeInTheDocument();
    },
  );
});
