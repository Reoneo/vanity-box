import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const Input = z.object({ channel: z.string().trim().min(1).max(300) });

export const getYoutubeUploads = createServerFn({ method: "GET" })
  .inputValidator((data: unknown) => Input.parse(data))
  .handler(async ({ data }) => {
    const { fetchYoutubeUploads } = await import("./youtube.server");
    return fetchYoutubeUploads(data.channel);
  });
