import { createFileRoute } from "@tanstack/react-router";
import { IndexPage } from "@/app/clientPages";
import { getProfileBio } from "@/lib/profileBio.functions";
import { profileHead } from "@/lib/seo";

export const Route = createFileRoute("/$username")({
  // The bio is read on the server only, for link-preview services; in-app navigation never waits for it.
  loader: async ({ params }) => {
    if (!import.meta.env.SSR) return { bio: "" };
    try {
      return await getProfileBio({ data: { name: params.username } });
    } catch {
      return { bio: "" };
    }
  },
  // Sent by the server, so every link-preview service gets the profile's name, bio and avatar card.
  head: ({ params, loaderData }) => profileHead(params.username, loaderData?.bio),
  component: IndexPage,
});
