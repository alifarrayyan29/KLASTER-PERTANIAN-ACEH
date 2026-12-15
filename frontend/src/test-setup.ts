import "@testing-library/jest-dom/vitest";

// jsdom tidak mengimplementasikan SVGSVGElement.createSVGRect sehingga
// Leaflet salah mendeteksi dukungan SVG dan jatuh ke renderer Canvas.
const svgProto = (
  globalThis as unknown as {
    SVGSVGElement?: { prototype: Record<string, unknown> };
  }
).SVGSVGElement?.prototype;
if (svgProto && !svgProto.createSVGRect) {
  svgProto.createSVGRect = () => ({ x: 0, y: 0, width: 0, height: 0 });
}
