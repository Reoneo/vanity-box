import { createFileRoute } from "@tanstack/react-router";
import { HOME_SHARE_IMAGE, profileCardSourceUrl, profileNameFromPath } from "@/lib/profileShare";

const IMAGE_HEADERS = { "content-type": "image/jpeg", "access-control-allow-origin": "*" };

/** The homepage picture as a file, never a redirect: some preview apps do not follow one. */
async function homePicture(): Promise<Response> {
  const fallback = await fetch(HOME_SHARE_IMAGE);
  return new Response(fallback.body, {
    status: fallback.ok ? 200 : 502,
    headers: { ...IMAGE_HEADERS, "cache-control": "public, max-age=300" },
  });
}

// Public and read-only: the link-preview picture for /<name>, a plain JPG on this
// domain like the homepage picture. Drawn by the id.vanity.box worker.
export const Route = createFileRoute("/api/public/og/$file")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const name = profileNameFromPath(`/${params.file.replace(/\.jpe?g$/i, "")}`);
        if (!name) return new Response("Not found", { status: 404 });
        try {
          const card = await fetch(profileCardSourceUrl(name, new URL(request.url).searchParams.get("v") ?? undefined), { signal: AbortSignal.timeout(40_000) });
          const type = card.headers.get("content-type") ?? "";
          if (!card.ok || !type.startsWith("image/jpeg")) return await homePicture();
          const bytes = await card.arrayBuffer();
          return new Response(bytes, {
            status: 200,
            headers: {
              ...IMAGE_HEADERS,
              "content-length": String(bytes.byteLength),
              "cache-control": card.headers.get("cache-control") ?? "public, max-age=300",
            },
          });
        } catch {
          return await homePicture();
        }
      },
    },
  },
});
