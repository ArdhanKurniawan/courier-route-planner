import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import ScrollableTable from "@/components/common/scrollable-table";

it("names and exposes the scroll area to keyboard users without replacing table semantics", () => {
  render(
    <ScrollableTable label="Daftar depot">
      <table>
        <tbody><tr><td>Gudang</td></tr></tbody>
      </table>
    </ScrollableTable>,
  );

  const region = screen.getByRole("region", { name: "Daftar depot" });
  expect(region).toHaveAttribute("tabindex", "0");
  expect(region).toContainElement(screen.getByRole("table"));
});
