import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { Blob as NodeBlob } from "node:buffer";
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

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("formal Experiments preview", () => {
  it("reads an artifact only on action and keeps preview separate from saved history", async () => {
    const { file, read } = fileFor((await artifact({ interrupt: true })).map((record) => JSON.stringify(record)).join("\n") + "\n");
    const fetch = vi.fn().mockResolvedValue(Response.json({}, { status: 503 }));
    vi.stubGlobal("fetch", fetch);
    render(<><FormalExperimentsPanel /><FormalHistoryPanel enabled /></>);
    expect(await screen.findByText("Riwayat formal belum dapat dimuat.")).toBeInTheDocument();
    const history = screen.getByRole("region", { name: "Riwayat formal" });
    expect(history).toHaveAttribute("id", "riwayat-formal");
    expect(history).toHaveAttribute("tabindex", "-1");
    expect(within(history).getByText("Lihat detail", { selector: "strong" })).toBeVisible();
    expect(within(history).getByText("Unduh CSV attempt", { selector: "strong" })).toBeVisible();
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
      .toEqual(["Parsial", "Preliminary", "3", "1", "0", "1", "2", "2026-11-29 07:23:12.310 UTC", "—", "Lihat detail"]);
    expect(secondRow).toHaveTextContent(secondRef);
    expect(secondRow).toHaveTextContent("Lengkap");
    expect(secondRow).toHaveTextContent("2026-11-29 07:25:12.310 UTC");
    expect(thirdRow).toHaveTextContent("Terinterupsi");
    expect(thirdRow).not.toHaveTextContent(thirdRef);
    expect(screen.getAllByRole("button", { name: "Lihat detail" })).toHaveLength(3);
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
    expect(screen.getByText("Riwayat formal tidak tersedia di lingkungan ini.")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Riwayat formal" })).toHaveAttribute("id", "riwayat-formal");
    expect(screen.queryByText(/Unduh CSV attempt/)).not.toBeInTheDocument();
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

function storedDetail(identity = partial.identity, attempts = 1) {
  return {
    ...partial,
    identity,
    status: "complete",
    evidence: "snapshot-and-routes-verified",
    completedAt: "2026-11-29T07:25:12.310Z",
    counts: { planned: attempts, actual: attempts, succeeded: attempts, failed: 0, incomplete: 0 },
    provider: "just-routing",
    profile: "driving",
    algorithmVersion: "nn-two-opt/v1",
    timingKind: "performance.now",
    datasets: [{
      datasetId: "sample",
      role: "pilot",
      benchmarkCaseId: "9007199254740993",
      distanceMatrixId: "9007199254740994",
      inputHash: "b".repeat(64),
      matrixHash: "a".repeat(64),
      actualOrderCount: 10,
      matrixGeneratedAt: "2026-11-29T07:18:12.310Z",
    }],
    attempts: Array.from({ length: attempts }, (_, index) => ({
      datasetId: "sample",
      runOrdinal: index + 1,
      runRole: "measured",
      status: "succeeded",
      reason: null,
      elapsedMs: 0,
      result: { baseline: { totalDistanceM: 0 }, hybrid: { totalDistanceM: 0 },
        improvementPercentage: null, distanceSavedM: 0, routeValid: true },
    })),
  };
}

function observeDownload() {
  const create = vi.fn<(blob: NodeBlob) => string>(() => "blob:formal-attempts");
  const revoke = vi.fn<(url: string) => void>();
  vi.stubGlobal("Blob", NodeBlob);
  vi.stubGlobal("URL", Object.assign(class extends URL {}, { createObjectURL: create, revokeObjectURL: revoke }));
  const links: Array<{ filename: string; url: string }> = [];
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    links.push({ filename: this.download, url: this.href });
  });
  return { create, revoke, click, links };
}

const downloadLabel = "Unduh CSV attempt";

describe("formal history detail", () => {
  it("loads only on selection and paginates using the same projected response", async () => {
    const detail = Promise.withResolvers<Response>();
    const fetch = vi.fn().mockResolvedValueOnce(Response.json({ data: [partial] }))
      .mockReturnValueOnce(detail.promise);
    const download = observeDownload();
    vi.stubGlobal("fetch", fetch);
    render(<StrictMode><FormalHistoryPanel enabled /></StrictMode>);
    const button = await screen.findByRole("button", { name: "Lihat detail" });
    expect(screen.queryByRole("button", { name: downloadLabel })).not.toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(1);
    fireEvent.click(button);
    fireEvent.click(button);
    expect(screen.getByRole("status")).toHaveTextContent("Memuat detail riwayat formal");
    expect(screen.queryByRole("button", { name: downloadLabel })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tutup detail" })).toHaveFocus();
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch.mock.calls[1][0]).toBe("/api/formal-experiments/detail?batchId=shared-label&environmentRef=" + firstRef);
    detail.resolve(Response.json({ data: storedDetail(partial.identity, 26) }));

    const table = await screen.findByRole("table", { name: "Attempt formal" });
    const summary = within(screen.getByRole("region", { name: "Ringkasan hasil per dataset" }));
    expect(summary.getByText("Pilot · 10 Order")).toBeInTheDocument();
    expect(summary.getAllByText("n = 26")).toHaveLength(4);
    expect(summary.getByText("n = 0")).toBeInTheDocument();
    expect(within(table).getAllByRole("row")).toHaveLength(26);
    expect(screen.getByText("snapshot-and-routes-verified")).toBeInTheDocument();
    expect(screen.getByText("Case #9007199254740993")).toBeInTheDocument();
    const firstRow = within(table).getAllByRole("row")[1];
    expect(within(firstRow).getAllByRole("cell").map((cell) => cell.textContent))
      .toEqual(["sample", "Terukur", "Berhasil", "0", "0", "0", "—", "0", "Ya", "—"]);
    fireEvent.click(screen.getByRole("button", { name: "Halaman berikutnya" }));
    expect(within(table).getAllByRole("row")).toHaveLength(2);
    expect(within(table).getByRole("rowheader", { name: "26" })).toBeInTheDocument();
    expect(download.create).not.toHaveBeenCalled();
    const downloadButton = screen.getByRole("button", { name: downloadLabel });
    expect(fireEvent.keyDown(downloadButton, { key: "Enter", repeat: true })).toBe(false);
    expect(fireEvent.keyDown(downloadButton, { key: "Enter", repeat: false })).toBe(true);
    fireEvent.click(downloadButton, { detail: 1 });
    fireEvent.click(downloadButton, { detail: 2 });
    expect(download.create).toHaveBeenCalledTimes(1);
    expect(download.links).toEqual([{
      filename: `formal-attempts-shared-label-${firstRef}.csv`, url: "blob:formal-attempts",
    }]);
    const blob = download.create.mock.calls[0][0];
    expect(blob.type).toBe("text/csv;charset=utf-8");
    const rows = (await blob.text()).trimEnd().split("\r\n").slice(1);
    expect(rows).toHaveLength(26);
    expect(rows[0]).toContain(",sample,pilot,1,measured,succeeded,");
    expect(rows[25]).toContain(",sample,pilot,26,measured,succeeded,");
    expect(document.querySelector("a[download]")).toBeNull();
    await vi.waitFor(() => expect(download.revoke).toHaveBeenCalledExactlyOnceWith("blob:formal-attempts"));
    expect(fetch).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByRole("button", { name: "Tutup detail" }));
    expect(screen.queryByRole("table", { name: "Attempt formal" })).not.toBeInTheDocument();
    expect(button).toHaveFocus();
  });

  it("shows planned slots and unavailable measurements for a partial storage artifact", async () => {
    const data = storedDetail();
    const download = observeDownload();
    const header = { ...partial, counts: { planned: 1, actual: 0, succeeded: 0, failed: 0, incomplete: 1 } };
    const fetch = vi.fn().mockResolvedValueOnce(Response.json({ data: [header] }))
      .mockResolvedValueOnce(Response.json({ data: {
        ...data, status: "partial", completedAt: null, counts: header.counts,
        attempts: [{ ...data.attempts[0], status: "unexecuted", elapsedMs: null, result: null }],
      } }));
    vi.stubGlobal("fetch", fetch);
    render(<FormalHistoryPanel enabled />);
    fireEvent.click(await screen.findByRole("button", { name: "Lihat detail" }));

    const summary = within(await screen.findByRole("region", { name: "Ringkasan hasil per dataset" }));
    expect(summary.getByText("Belum ada attempt terukur yang berhasil.")).toBeInTheDocument();
    expect(summary.getByText(/Direncanakan 1 · Aktual 0 · Berhasil 0 · Gagal 0/)).toBeInTheDocument();
    expect(summary.getByText(/belum tercatat dimulai 1/)).toBeInTheDocument();
    expect(within(screen.getByRole("table", { name: "Attempt formal" }))
      .getByText("Belum tercatat dimulai")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: downloadLabel }));
    const rows = (await download.create.mock.calls[0][0].text()).trimEnd().split("\r\n").slice(1);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toContain(",sample,pilot,1,measured,unexecuted,");
    expect(rows[0].split(",").slice(20, 26)).toEqual(["", "", "", "", "", ""]);
    await vi.waitFor(() => expect(download.revoke).toHaveBeenCalledExactlyOnceWith("blob:formal-attempts"));
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("removes download access for the previously selected batch while replacement loads", async () => {
    const replacement = Promise.withResolvers<Response>();
    const nextIdentity = { ...partial.identity, environmentRef: secondRef };
    const fetch = vi.fn().mockResolvedValueOnce(Response.json({ data: [partial, { ...partial, identity: nextIdentity }] }))
      .mockResolvedValueOnce(Response.json({ data: storedDetail() }))
      .mockReturnValueOnce(replacement.promise);
    const download = observeDownload();
    vi.stubGlobal("fetch", fetch);
    render(<FormalHistoryPanel enabled />);
    const buttons = await screen.findAllByRole("button", { name: "Lihat detail" });
    fireEvent.click(buttons[0]);
    const oldDownload = await screen.findByRole("button", { name: downloadLabel });
    fireEvent.click(buttons[1]);
    expect(oldDownload).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: downloadLabel })).not.toBeInTheDocument();
    expect(download.create).not.toHaveBeenCalled();
    replacement.resolve(Response.json({ data: storedDetail(nextIdentity) }));
    fireEvent.click(await screen.findByRole("button", { name: downloadLabel }));
    expect(download.links[0].filename).toBe(`formal-attempts-shared-label-${secondRef}.csv`);
    await vi.waitFor(() => expect(download.revoke).toHaveBeenCalledExactlyOnceWith("blob:formal-attempts"));
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it("shows a safe error and cleans up when the browser download fails", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(Response.json({ data: [partial] }))
      .mockResolvedValueOnce(Response.json({ data: storedDetail() }));
    const download = observeDownload();
    download.click.mockImplementationOnce(() => { throw new Error("private browser error"); });
    vi.stubGlobal("fetch", fetch);
    render(<FormalHistoryPanel enabled />);
    fireEvent.click(await screen.findByRole("button", { name: "Lihat detail" }));
    const downloadButton = await screen.findByRole("button", { name: downloadLabel });
    fireEvent.click(downloadButton, { detail: 1 });
    expect(screen.getByRole("alert")).toHaveTextContent("CSV attempt belum dapat diunduh.");
    expect(screen.queryByText("private browser error")).not.toBeInTheDocument();
    expect(document.querySelector("a[download]")).toBeNull();
    await vi.waitFor(() => expect(download.revoke).toHaveBeenCalledExactlyOnceWith("blob:formal-attempts"));
    fireEvent.click(downloadButton, { detail: 0 });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(download.links).toHaveLength(1);
    await vi.waitFor(() => expect(download.revoke).toHaveBeenCalledTimes(2));
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("localizes kilometers in the measured summary and meters in the attempt table", async () => {
    const data = storedDetail();
    const rawDistance = 10749.300000000001;
    const fetch = vi.fn().mockResolvedValueOnce(Response.json({ data: [partial] }))
      .mockResolvedValueOnce(Response.json({ data: {
        ...data,
        attempts: [{
          ...data.attempts[0], elapsedMs: 0.0000125,
          result: { ...data.attempts[0].result, baseline: { totalDistanceM: rawDistance },
            hybrid: { totalDistanceM: rawDistance }, improvementPercentage: 0 },
        }],
      } }));
    vi.stubGlobal("fetch", fetch);
    render(<FormalHistoryPanel enabled />);
    fireEvent.click(await screen.findByRole("button", { name: "Lihat detail" }));

    const summary = within(await screen.findByRole("region", { name: "Ringkasan hasil per dataset" }));
    const attempts = within(screen.getByRole("table", { name: "Attempt formal" }));
    expect(summary.getAllByText("10,749 km")).toHaveLength(2);
    expect(summary.getByText("< 0,001")).toBeInTheDocument();
    expect(attempts.getAllByText("10.749,3")).toHaveLength(2);
    expect(attempts.getByText("< 0,001")).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it.each([
    [404, "NOT_FOUND", "Batch formal tidak ditemukan."],
    [422, "HISTORY_DETAIL_LIMIT", "Batch melebihi batas detail web."],
    [503, "CORRUPT_HISTORY", "Integritas riwayat formal tidak dapat diverifikasi."],
    [503, "UNAVAILABLE", "Detail riwayat formal belum dapat dimuat."],
    [403, "FORBIDDEN", "Akses detail riwayat formal ditolak."],
  ] as const)("renders the safe detail error for %s %s without a retry", async (status, code, message) => {
    const fetch = vi.fn().mockResolvedValueOnce(Response.json({ data: [partial] }))
      .mockResolvedValueOnce(Response.json({ error: { code, message: "private server detail" } }, { status }));
    vi.stubGlobal("fetch", fetch);
    render(<FormalHistoryPanel enabled />);
    fireEvent.click(await screen.findByRole("button", { name: "Lihat detail" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.queryByRole("button", { name: downloadLabel })).not.toBeInTheDocument();
    expect(screen.queryByText("private server detail")).not.toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("cancels replaced and closed requests and ignores late results", async () => {
    const first = Promise.withResolvers<Response>();
    const second = Promise.withResolvers<Response>();
    const fetch = vi.fn().mockResolvedValueOnce(Response.json({ data: [
      partial,
      { ...partial, identity: { ...partial.identity, environmentRef: secondRef } },
    ] })).mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    vi.stubGlobal("fetch", fetch);
    render(<FormalHistoryPanel enabled />);
    const buttons = await screen.findAllByRole("button", { name: "Lihat detail" });
    fireEvent.click(buttons[0]);
    fireEvent.click(buttons[1]);
    expect(fetch.mock.calls[1][1].signal.aborted).toBe(true);
    expect(fetch.mock.calls[2][0]).toContain(secondRef);
    await act(async () => { first.resolve(Response.json({ data: storedDetail() })); });
    expect(screen.getByRole("status")).toHaveTextContent("Memuat detail riwayat formal");
    fireEvent.click(screen.getByRole("button", { name: "Tutup detail" }));
    expect(fetch.mock.calls[2][1].signal.aborted).toBe(true);
    await act(async () => {
      second.resolve(Response.json({ data: storedDetail({ ...partial.identity, environmentRef: secondRef }) }));
    });
    expect(screen.queryByRole("table", { name: "Attempt formal" })).not.toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(3);
  });
});
