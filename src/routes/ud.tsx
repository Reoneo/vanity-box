import { createFileRoute } from "@tanstack/react-router";
import { UdRedirectPage } from "@/app/clientPages";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/ud")({
  head: () => pageHead("/ud"),
  component: UdRedirectPage,
});
