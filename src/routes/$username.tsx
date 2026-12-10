import { createFileRoute } from "@tanstack/react-router";
import { IndexPage } from "@/app/clientPages";
import { profileHead } from "@/lib/seo";

export const Route = createFileRoute("/$username")({
  // Sent by the server, so every link-preview service gets the profile's name and avatar card.
  head: ({ params }) => profileHead(params.username),
  component: IndexPage,
});
