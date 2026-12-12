import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const Input = z.object({
  username: z.string().trim().max(200).optional(),
  fid: z.number().int().positive().optional(),
  walletAddress: z.string().regex(/^0x[a-f0-9]{40}$/i).optional(),
  limit: z.number().int().min(1).max(50).optional(),
  cursor: z.string().max(2000).optional(),
});

export const getFarcasterCasts = createServerFn({ method: "GET" })
  .inputValidator((data: unknown) => Input.parse(data))
  .handler(async ({ data }) => {
    const { fetchFarcasterFeed } = await import("./farcasterFeed.server");
    return fetchFarcasterFeed(data, process.env["NEYNAR_API_KEY"]);
  });