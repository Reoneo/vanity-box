import { createFileRoute } from "@tanstack/react-router";
import { profileCardSourceUrl, profileNameFromPath } from "@/lib/profileShare";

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
        const source = profileCardSourceUrl(name);
        const tried: string[] = [];
        // Two addresses of the same image service; the second is tried when the first refuses.
        for (const url of [source, source.replace("https://wsrv.nl/", "https://images.weserv.nl/")]) {
          try {
            const upstream = await fetch(url, {
              headers: { accept: "image/jpeg,image/*", "user-agent": "vanity.box link preview" },
              signal: AbortSignal.timeout(15000),
            });
            const type = upstream.headers.get("content-type") ?? "";
            tried.push(`${upstream.status} ${type}`);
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
            tried.push(error instanceof Error ? error.name : "error");
            console.error("Profile preview image failed:", error);
          }
        }
        // Still the profile's own card, fetched by the app itself instead of through this site.
        return new Response(null, {
          status: 302,
          headers: { location: source, "cache-control": "public, max-age=60", "x-preview-upstream": tried.join("; ") },
        });
      },
    },
  },
});
