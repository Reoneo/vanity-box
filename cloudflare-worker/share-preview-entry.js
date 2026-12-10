/**
 * Deployed entry of the `vanity-box-share` worker (id.vanity.box/*): share-preview.js
 * plus the part that turns the card drawing into a JPG file. Kept apart so the
 * app's tests can load share-preview.js without these two packages.
 * Deploy: `bun install && bun run deploy` in this folder (see package.json).
 */
import { initWasm, Resvg } from "@resvg/resvg-wasm";
import resvgWasm from "@resvg/resvg-wasm/index_bg.wasm";
import jpeg from "jpeg-js";
import { handle } from "./share-preview.js";

let ready;

async function rasterize(svg) {
  ready ??= initWasm(resvgWasm);
  await ready;
  const resvg = new Resvg(svg, { fitTo: { mode: "width", value: 1200 } });
  const image = resvg.render();
  const jpg = jpeg.encode({ data: image.pixels, width: image.width, height: image.height }, 82).data;
  image.free();
  resvg.free();
  return new Uint8Array(jpg);
}

export default {
  fetch: (request, _env, ctx) => handle(request, ctx, rasterize),
};
