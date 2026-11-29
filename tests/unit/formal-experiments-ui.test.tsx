import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import FormalExperimentsPanel from "@/components/experiments/formal-experiments-panel";
import { formalArtifactLimits, parseFormalBenchmarkArtifact } from "@/lib/validation/formal-benchmark-artifact";
import { artifact } from "../fixtures/formal-benchmark-artifact";

function fileFor(text: string) {
  const bytes = new TextEncoder().encode(text);
  const file = new File([bytes], "benchmark.jsonl");
  const read = vi.fn(async () => bytes.buffer);
  Object.defineProperty(file, "arrayBuffer", { value: read });
  return { file, read };
}

describe("formal Experiments preview", () => {
  it("reads an artifact only on action and keeps preview separate from saved history", async () => {
    const { file, read } = fileFor((await artifact({ interrupt: true })).map((record) => JSON.stringify(record)).join("\n") + "\n");
    render(<FormalExperimentsPanel />);
    expect(screen.getByText("Belum ada batch formal tersimpan.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("File JSONL"), { target: { files: [file] } });
    expect(read).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Validasi file" }));
    expect(await screen.findByText("Preview lokal · Validasi awal")).toBeInTheDocument();
    expect(screen.getByText("unit-only")).toBeInTheDocument();
    expect(screen.getAllByText("Terinterupsi").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Simpan ke histori" })).toBeDisabled();
    expect(screen.getByText("Belum ada batch formal tersimpan.")).toBeInTheDocument();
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

  it("uses the full execution identity when switching saved details", async () => {
    const lines = (await artifact()).map((record) => JSON.stringify(record)).join("\n");
    const first = { ...parseFormalBenchmarkArtifact(new TextEncoder().encode(lines)).history, evidence: "snapshot-and-routes-verified" as const };
    const different = lines.replaceAll('"unit-only"', '"another-batch"').replaceAll('"sample"', '"next-dataset"');
    const second = { ...parseFormalBenchmarkArtifact(new TextEncoder().encode(different)).history, evidence: "snapshot-and-routes-verified" as const };
    render(<FormalExperimentsPanel history={[first, second]} />);
    fireEvent.click(screen.getByRole("button", { name: /unit-only/ }));
    expect(screen.getByRole("combobox", { name: "Dataset" })).toHaveValue("sample");
    fireEvent.click(screen.getByRole("button", { name: /another-batch/ }));
    expect(screen.getByRole("combobox", { name: "Dataset" })).toHaveValue("next-dataset");
    expect(screen.getByRole("table", { name: "Rincian attempt dataset terpilih" })).toHaveTextContent("Berhasil");
  });
});
