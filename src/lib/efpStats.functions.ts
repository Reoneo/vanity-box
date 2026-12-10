import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const Input = z.object({ address: z.string().min(1).max(200) });

// Followers and following from the Ethereum Follow Protocol; zeros when the user is unknown.
export const getEfpStats = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data: { address } }) => {
    try {
      const res = await fetch(`https://api.ethfollow.xyz/api/v1/users/${encodeURIComponent(address)}/stats`, {
        headers: { "Content-Type": "application/json" },
      });
      if (!res.ok) return { followers_count: 0, following_count: 0 };
      const efp = (await res.json()) as { followers_count?: number; following_count?: number };
      return { followers_count: efp.followers_count || 0, following_count: efp.following_count || 0 };
    } catch (error) {
      console.error("Error fetching EFP stats:", error);
      return { followers_count: 0, following_count: 0 };
    }
  });
