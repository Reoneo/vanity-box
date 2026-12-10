import { createFileRoute } from "@tanstack/react-router";
import { MessagesPage } from "@/app/clientPages";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/messages")({
  head: () => pageHead("/messages", "Messages"),
  component: MessagesPage,
});
