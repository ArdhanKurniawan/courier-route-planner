import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Dashboard from "@/app/(admin)/page";
import About from "@/app/(admin)/about/page";

afterEach(() => vi.unstubAllEnvs());

describe("route planner dashboard", () => {
  it("shows the application identity", () => {
    render(<Dashboard />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Courier Route Planner" }),
    ).toBeVisible();
    expect(
      screen.getByText("Sistem Perencanaan dan Optimasi Rute Pengiriman Kurir"),
    ).toBeVisible();
    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "Apa itu Courier Route Planner?",
      }),
    ).toBeVisible();
    expect(screen.getByText(/satu kurir.*kembali ke gudang/i)).toBeVisible();
    const example = screen.getByRole("figure");
    expect(example).toHaveTextContent(
      /Gudang.*Pelanggan A.*Pelanggan B.*Pelanggan C.*Gudang/,
    );
    expect(example).toHaveTextContent(/ilustrasi.*bukan.*jalan/i);
  });

  it("links the seven steps in the order an admin needs them", () => {
    render(<Dashboard />);

    const guide = screen.getByRole("list", {
      name: "Cara menggunakan aplikasi",
    });
    const steps = within(guide).getAllByRole("listitem");
    expect(steps).toHaveLength(7);
    const links = steps.map((step) => {
      expect(within(step).getByRole("heading", { level: 3 })).toBeVisible();
      return within(step)
        .getAllByRole("link")
        .map((link) => [link.textContent, link.getAttribute("href")]);
    });
    expect(links).toEqual([
      [["Depot", "/depots"]],
      [["Scenarios", "/scenarios"]],
      [
        ["Orders", "/orders"],
        ["Dummy Generator", "/dummy-generator"],
      ],
      [
        ["Scenarios", "/scenarios"],
        ["Depot", "/depots"],
        ["Orders", "/orders"],
      ],
      [["Benchmark Cases", "/benchmark-cases"]],
      [["Run Optimization", "/optimization"]],
      [
        ["Run Optimization", "/optimization"],
        ["Experiments", "/experiments"],
      ],
    ]);
    expect(steps[0]).toHaveTextContent(/Tambah depot.*titik berangkat dan pulang/i);
    expect(steps[1]).toHaveTextContent(/gudang aktif.*Target Pelanggan.*Tambah Scenario/i);
    expect(steps[2]).toHaveTextContent(/nama samaran.*koordinat yang disetujui.*Tambah Order/i);
    expect(steps[3]).toHaveTextContent(
      /gudang aktif.*latitude dan longitude.*perbaiki.*Tinjau & Simpan Salinan.*pratinjau/i,
    );
    expect(screen.queryByRole("link", { name: "Map" })).not.toBeInTheDocument();
    expect(steps[4]).toHaveTextContent(
      /Simpan Salinan.*di halaman pratinjau.*Distance Matrix/i,
    );
    expect(steps[4]).toHaveTextContent(
      /Distance Matrix.*tersimpan.*pembuatan matriks diaktifkan di lingkungan ini.*koordinat boleh dikirim.*Buat distance matrix/i,
    );
    expect(steps[5]).toHaveTextContent(
      /NN.*Hybrid NN \+ 2-Opt.*matriks.*yang sama/i,
    );
    expect(steps[6]).toHaveTextContent(/urutan.*jarak.*penghematan/i);
    expect(steps[6]).toHaveTextContent(/Tampilkan visualisasi rute.*jika tersedia.*Tampilkan geometri jalan \(online\)/i);
    expect(steps[6]).toHaveTextContent(
      /mengirim koordinat rute ke JustRouting.*Jarak tetap berasal dari matriks tersimpan/i,
    );
    expect(steps[6]).toHaveTextContent(/tanpa.*JSONL.*Experiments.*formal/i);
  });

  it("explains access and the coordinate policy before matrix generation", () => {
    render(<Dashboard />);
    expect(screen.getByText(/publik.*masuk sebagai admin/i)).toBeVisible();
    expect(
      screen.getByText(/Production.*akademik nonkomersial.*layanan.*publik/i),
    ).toBeVisible();
    expect(
      screen.getByText(/sintetis.*publik.*non-sensitif.*disetujui/i),
    ).toBeVisible();
    expect(screen.getByText(/jangan.*data pribadi/i)).toBeVisible();
    expect(screen.getByText(/pembuatan matriks.*lingkungan/i)).toBeVisible();
  });

  it("labels the savings example and avoids promises of a shorter or optimal tour", () => {
    const { container } = render(<Dashboard />);
    const example = screen.getByRole("region", { name: "Cara membaca hasil" });
    expect(example).toHaveTextContent(/ilustrasi.*bukan hasil penelitian/i);
    expect(example).toHaveTextContent(/10 km.*8 km.*2 km.*20%/);
    expect(example).toHaveTextContent(/Rute awal \(NN\).*10 km.*Rute perbaikan \(Hybrid NN \+ 2-Opt\).*8 km/i);
    expect(example).toHaveTextContent(/penghematan.*nol/i);
    expect(example).toHaveTextContent(/tidak menjamin.*terpendek/i);
    expect(container).not.toHaveTextContent(
      /selalu lebih pendek|pasti optimal|Gate 2|Belum diimplementasikan/i,
    );
  });

  it("separates local analysis from stored read-only data and disabled imports", () => {
    render(<Dashboard />);
    const extras = screen.getByRole("region", { name: "Fitur tambahan" });
    const links = within(extras);
    expect(
      links.getByRole("link", { name: "Dummy Generator" }),
    ).toHaveAttribute("href", "/dummy-generator");
    expect(links.getByRole("link", { name: "Results" })).toHaveAttribute(
      "href",
      "/results",
    );
    expect(links.getByRole("link", { name: "Riwayat formal" })).toHaveAttribute(
      "href",
      "/experiments#riwayat-formal",
    );
    expect(extras).toHaveTextContent(
      /Results.*JSONL lokal.*browser.*preliminary/i,
    );
    expect(extras).toHaveTextContent(
      /Riwayat formal.*CSV.*lingkungan ini/i,
    );
    expect(extras).toHaveTextContent(
      /impor formal.*penyimpanan riwayat.*dinonaktifkan/i,
    );
  });

  it.each([
    ["enabled", /buat titik pelanggan sintetis/i],
    ["recovery", /hanya verifikasi operasi yang tertunda/i],
    ["disabled", /fitur ini belum diaktifkan/i],
  ])("describes Production Dummy Generator in %s mode", (mode, message) => {
    vi.stubEnv("APP_ENV", "production");
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("VERCEL_TARGET_ENV", "production");
    vi.stubEnv("DUMMY_GENERATOR_PRODUCTION_MODE", mode);
    render(<Dashboard />);
    expect(within(screen.getByRole("region", { name: "Fitur tambahan" }))
      .getByText(message)).toBeVisible();
    const step = within(screen.getByRole("list", { name: "Cara menggunakan aplikasi" }))
      .getAllByRole("listitem")[2];
    const generatorLink = within(step).queryByRole("link", { name: "Dummy Generator" });
    if (mode === "enabled") expect(generatorLink).toHaveAttribute("href", "/dummy-generator");
    else expect(generatorLink).not.toBeInTheDocument();
  });

  it("lets readers open the glossary and find all eleven explanations", () => {
    render(<Dashboard />);
    const summary = screen.getByText("Kamus istilah", { selector: "summary" });
    const glossary = summary.closest("details")!;
    expect(glossary.open).toBe(false);
    summary.click();
    expect(glossary.open).toBe(true);
    const terms = within(glossary).getAllByRole("term");
    expect(terms.map((term) => term.textContent)).toEqual([
      "Depot",
      "Order",
      "Scenario",
      "Freeze",
      "Benchmark Case",
      "Distance Matrix",
      "NN",
      "2-Opt",
      "Hybrid NN + 2-Opt",
      "Improvement",
      "JSONL",
    ]);
    const definitions = within(glossary).getAllByRole("definition");
    expect(definitions).toHaveLength(terms.length);
    definitions.forEach((definition) =>
      expect(definition).not.toBeEmptyDOMElement(),
    );
    expect(glossary).toHaveTextContent(/terdekat.*belum dikunjungi/i);
    expect(glossary).toHaveTextContent(/membalik.*jarak.*berkurang/i);
  });

  it("reports actual MVP scope and environment-gated capabilities in About", () => {
    render(<About />);
    expect(screen.getByText(/Hybrid Nearest Neighbor \+ 2-Opt/)).toBeVisible();
    expect(screen.getByText(/Riwayat formal.*CSV.*lingkungan ini/)).toBeVisible();
    expect(
      screen.getByText(/penyimpanan riwayat dari browser dinonaktifkan/i),
    ).toBeVisible();
    expect(
      screen.queryByText(/Gate 2|belum diimplementasikan/),
    ).not.toBeInTheDocument();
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
