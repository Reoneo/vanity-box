import { createFileRoute } from "@tanstack/react-router";
import { HOME_SHARE_IMAGE, profileCardSourceUrl, profileNameFromPath } from "@/lib/profileShare";

/**
 * Link-preview image for a profile, served from vanity.box itself as a plain
 * .jpg address (the form the homepage image already uses and every chat app
 * accepts). Public and read-only: it only ever fetches the fixed card address
 * for a validated profile name.
 */
export const Route = createFileRoute("/api/public/og/$file")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const name = profileNameFromPath(`/${params.file.replace(/\.jpe?g$/i, "")}`);
        if (!name) return new Response("Not found", { status: 404 });
        try {
          const upstream = await fetch(profileCardSourceUrl(name), { signal: AbortSignal.timeout(15000) });
          const type = upstream.headers.get("content-type") ?? "";
          if (upstream.ok && type.startsWith("image/")) {
            return new Response(upstream.body, {
              headers: {
                "content-type": type,
                "cache-control": "public, max-age=3600",
                "access-control-allow-origin": "*",
              },
            });
          }
        } catch (error) {
          console.error("Profile preview image failed:", error);
        }
        return new Response(null, {
          status: 302,
          headers: { location: HOME_SHARE_IMAGE, "cache-control": "public, max-age=60" },
        });
      },
    },
  },
});
