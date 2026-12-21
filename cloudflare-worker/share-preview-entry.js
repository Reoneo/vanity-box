/**
 * Deployed entry of the `vanity-box-share` worker (id.vanity.box/*): share-preview.js
 * plus the part that turns the card drawing into a JPG file. Kept apart so the
 * app's tests can load share-preview.js without these two packages.
 * Deploy: `bun install && bun run deploy` in this folder (see package.json).
 */
import { initWasm, Resvg } from "@resvg/resvg-wasm";
import resvgWasm from "@resvg/resvg-wasm/index_bg.wasm";
import jpeg from "jpeg-js";
import decodeWebp, { init as initWebp } from "@jsquash/webp/decode";
import webpWasm from "@jsquash/webp/codec/dec/webp_dec.wasm";
import { handle, setImageConverter } from "./share-preview.js";
import { blueskyRoute } from "./bluesky-handle.js";
export { HandleStore } from "./bluesky-handle.js";

// The WebP decoder hands its result to ImageData, which workers do not have.
globalThis.ImageData ??= class ImageData {
  constructor(data, width, height) {
    this.data = data;
    this.width = width;
    this.height = height;
  }
};

let webpReady;

/** A WebP picture as JPG bytes: the card renderer draws WebP as a black square. */
async function webpToJpeg(bytes) {
  webpReady ??= initWebp(webpWasm);
  await webpReady;
  const { data, width, height } = await decodeWebp(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  if (!width || !height || width > 4096 || height > 4096) return null;
  // JPG has no transparency: see-through parts become white, not black.
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a === 255) continue;
    data[i] = Math.round((data[i] * a + 255 * (255 - a)) / 255);
    data[i + 1] = Math.round((data[i + 1] * a + 255 * (255 - a)) / 255);
    data[i + 2] = Math.round((data[i + 2] * a + 255 * (255 - a)) / 255);
    data[i + 3] = 255;
  }
  return new Uint8Array(jpeg.encode({ data, width, height }, 88).data);
}

setImageConverter(webpToJpeg);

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
  async fetch(request, env, ctx) {
    try {
      const answer = await blueskyRoute(request, env);
      return answer ?? handle(request, ctx, rasterize);
    } catch (error) {
      console.error("Bluesky handle service failed", String(error));
      return Response.json({ ok: false, enabled: false, error: "unavailable" }, { status: 503, headers: { "access-control-allow-origin": "*", "cache-control": "no-store" } });
    }
  },
};
