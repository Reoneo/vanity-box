import { createFileRoute } from "@tanstack/react-router";

// Bluesky handle verification for vanity.box itself (carried over from the old build step).
const ATPROTO_DID = "did:plc:bqycbmr2vb3cx5r7i5nr46fl";

export const Route = createFileRoute("/.well-known/atproto-did")({
  server: {
    handlers: {
      GET: () =>
        new Response(ATPROTO_DID + "\n", { headers: { "content-type": "text/plain; charset=utf-8" } }),
    },
  },
});
