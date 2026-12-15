import "@testing-library/jest-dom/vitest";

// jsdom tidak mengimplementasikan SVGSVGElement.createSVGRect sehingga
// Leaflet salah mendeteksi dukungan SVG dan jatuh ke renderer Canvas.
const svgProto = (
  globalThis as unknown as {
    SVGSVGElement?: { prototype: Record<string, unknown> };
  }
).SVGSVGElement?.prototype;
// jsdom tidak menyediakan ResizeObserver yang dipakai ResponsiveContainer Recharts.
if (!("ResizeObserver" in globalThis)) {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver =
    ResizeObserverStub;
}

if (svgProto && !svgProto.createSVGRect) {
  svgProto.createSVGRect = () => ({ x: 0, y: 0, width: 0, height: 0 });
}
