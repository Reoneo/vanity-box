import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { isPreviewFetcher, profileNameFromPath } from "@/lib/profileShare";

const Input = z.object({ name: z.string().min(1).max(200) });

/**
 * The bio shown under a profile's link preview. Looked up only for preview
 * services, so a person opening the page never waits for it; the share worker
 * (cloudflare-worker/share-preview.js, /bio/<name>.json) resolves and keeps it.
 */
export const getProfileBio = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data }) => {
    try {
      const name = profileNameFromPath(`/${data.name}`);
      if (!name || !isPreviewFetcher(getRequestHeader("user-agent"))) return { bio: "" };
      const response = await fetch(`https://id.vanity.box/bio/${encodeURIComponent(name.toLowerCase())}.json`, {
        signal: AbortSignal.timeout(4000),
      });
      if (!response.ok) return { bio: "" };
      const body = (await response.json()) as { bio?: unknown };
      return { bio: typeof body.bio === "string" ? body.bio.slice(0, 400) : "" };
    } catch {
      return { bio: "" };
    }
  });
