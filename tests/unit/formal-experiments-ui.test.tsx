import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import FormalExperimentsPanel from "@/components/experiments/formal-experiments-panel";
import FormalHistoryPanel from "@/components/experiments/formal-history-panel";
import { formalArtifactLimits } from "@/lib/validation/formal-benchmark-artifact";
import { artifact } from "../fixtures/formal-benchmark-artifact";

function fileFor(text: string) {
  const bytes = new TextEncoder().encode(text);
  const file = new File([bytes], "benchmark.jsonl");
  const read = vi.fn(async () => bytes.buffer);
  Object.defineProperty(file, "arrayBuffer", { value: read });
  return { file, read };
}

afterEach(() => vi.unstubAllGlobals());

describe("formal Experiments preview", () => {
  it("reads an artifact only on action and keeps preview separate from saved history", async () => {
    const { file, read } = fileFor((await artifact({ interrupt: true })).map((record) => JSON.stringify(record)).join("\n") + "\n");
    const fetch = vi.fn().mockResolvedValue(Response.json({}, { status: 503 }));
    vi.stubGlobal("fetch", fetch);
    render(<><FormalExperimentsPanel /><FormalHistoryPanel enabled /></>);
    expect(await screen.findByText("Riwayat formal belum dapat dimuat.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("File JSONL"), { target: { files: [file] } });
    expect(read).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Validasi file" }));
    expect(await screen.findByText("Preview lokal · Validasi awal")).toBeInTheDocument();
    expect(screen.getByText("unit-only")).toBeInTheDocument();
    expect(screen.getAllByText("Terinterupsi").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Simpan ke histori" })).toBeDisabled();
    expect(screen.getByText("Riwayat formal belum dapat dimuat.")).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("shows sanitized validation errors and leaves persistence disabled", async () => {
    const { file } = fileFor('{"private-field":"private-content"}\n');
    render(<FormalExperimentsPanel />);
    fireEvent.change(screen.getByLabelText("File JSONL"), { target: { files: [file] } });
    fireEvent.click(screen.getByRole("button", { name: "Validasi file" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("File JSONL tidak valid");
    expect(screen.queryByText(/private-content/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Simpan ke histori" })).toBeDisabled();
  });

  it("rejects oversized files before reading bytes", () => {
    const { file, read } = fileFor("{}");
    Object.defineProperty(file, "size", { value: formalArtifactLimits.bytes + 1 });
    render(<FormalExperimentsPanel />);
    fireEvent.change(screen.getByLabelText("File JSONL"), { target: { files: [file] } });
    fireEvent.click(screen.getByRole("button", { name: "Validasi file" }));
    expect(screen.getByRole("alert")).toHaveTextContent("File melebihi batas");
    expect(read).not.toHaveBeenCalled();
  });

});

const firstRef = "70af8c50-2e9d-47f3-8ec7-a8ec00000001";
const secondRef = "70af8c50-2e9d-47f3-8ec7-a8ec00000002";
const thirdRef = "70af8c50-2e9d-47f3-8ec7-a8ec00000003";
const partial = {
  identity: { batchId: "shared-label", environmentRef: firstRef },
  evidence: "preliminary",
  status: "partial",
  counts: { planned: 3, actual: 1, succeeded: 0, failed: 1, incomplete: 2 },
  startedAt: "2026-11-29T07:23:12.310Z",
  completedAt: null,
};

describe("formal history list", () => {
  it("shows loading then empty and issues one GET under Strict Mode", async () => {
    const request = Promise.withResolvers<Response>();
    const fetch = vi.fn().mockReturnValue(request.promise);
    vi.stubGlobal("fetch", fetch);

    render(<StrictMode><FormalHistoryPanel enabled /></StrictMode>);
    expect(screen.getByRole("status")).toHaveTextContent("Memuat riwayat formal");
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith("/api/formal-experiments", { cache: "no-store" });
    request.resolve(Response.json({ data: [] }));
    expect(await screen.findByText("Belum ada batch formal tersimpan.")).toBeInTheDocument();
  });

  it("shows actual counts and timestamps and disambiguates repeated labels only", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ data: [
      partial,
      {
        ...partial,
        identity: { batchId: "shared-label", environmentRef: secondRef },
        status: "complete",
        counts: { planned: 3, actual: 3, succeeded: 1, failed: 2, incomplete: 0 },
        completedAt: "2026-11-29T07:25:12.310Z",
      },
      {
        ...partial,
        identity: { batchId: "another-label", environmentRef: thirdRef },
        status: "interrupted",
        completedAt: "2026-11-29T07:25:12.310Z",
      },
    ] })));

    render(<FormalHistoryPanel enabled />);
    const table = await screen.findByRole("table", { name: "Hingga 25 batch formal tersimpan terbaru" });
    const [, firstRow, secondRow, thirdRow] = within(table).getAllByRole("row");
    expect(firstRow).toHaveTextContent(firstRef);
    expect(firstRow).toHaveTextContent("Parsial");
    expect(firstRow).toHaveTextContent("Preliminary");
    expect(within(firstRow).getAllByRole("cell").map((cell) => cell.textContent))
      .toEqual(["Parsial", "Preliminary", "3", "1", "0", "1", "2", "2026-11-29 07:23:12.310 UTC", "—"]);
    expect(secondRow).toHaveTextContent(secondRef);
    expect(secondRow).toHaveTextContent("Lengkap");
    expect(secondRow).toHaveTextContent("2026-11-29 07:25:12.310 UTC");
    expect(thirdRow).toHaveTextContent("Terinterupsi");
    expect(thirdRow).not.toHaveTextContent(thirdRef);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it.each([401, 403])("shows denied access without leaking the response (%s)", async (status) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ error: "private" }, { status })));
    render(<FormalHistoryPanel enabled />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Akses riwayat formal ditolak.");
    expect(screen.queryByText("private")).not.toBeInTheDocument();
  });

  it("fails safely on a malformed success response", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ data: [null] })));
    render(<FormalHistoryPanel enabled />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Riwayat formal belum dapat dimuat.");
  });

  it("does not fetch while disabled and ignores an older request when re-enabled", async () => {
    const previous = Promise.withResolvers<Response>();
    const next = Promise.withResolvers<Response>();
    const fetch = vi.fn().mockReturnValueOnce(previous.promise).mockReturnValueOnce(next.promise);
    vi.stubGlobal("fetch", fetch);

    const { rerender } = render(<FormalHistoryPanel enabled={false} />);
    expect(screen.getByText("Riwayat formal hanya tersedia di Testing.")).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
    rerender(<FormalHistoryPanel enabled />);
    rerender(<FormalHistoryPanel enabled={false} />);
    rerender(<FormalHistoryPanel enabled />);

    next.resolve(Response.json({ data: [] }));
    expect(await screen.findByText("Belum ada batch formal tersimpan.")).toBeInTheDocument();
    await act(async () => { previous.resolve(Response.json({ data: [partial] })); });
    expect(screen.getByText("Belum ada batch formal tersimpan.")).toBeInTheDocument();
    expect(screen.queryByText("shared-label")).not.toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
