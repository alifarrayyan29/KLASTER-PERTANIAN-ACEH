import { describe, expect, it } from "vitest";

import { formatAngkaId, formatDesimalId, formatPersenId } from "./format";

describe("format angka id-ID", () => {
  it("memakai titik untuk ribuan", () => {
    expect(formatAngkaId(465522)).toBe("465.522");
    expect(formatAngkaId(290)).toBe("290");
    expect(formatAngkaId(1234567)).toBe("1.234.567");
  });

  it("memakai koma untuk desimal", () => {
    expect(formatDesimalId(59.25)).toBe("59,25");
    expect(formatDesimalId(0.321)).toBe("0,32");
    expect(formatPersenId(59.25)).toBe("59,25%");
    expect(formatPersenId(78.9, 1)).toBe("78,9%");
  });
});
