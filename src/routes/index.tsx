import { createFileRoute } from "@tanstack/react-router";
import { IndexPage } from "@/app/clientPages";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/")({
  head: () => pageHead("/"),
  component: IndexPage,
});
