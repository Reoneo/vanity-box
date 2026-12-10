import { createFileRoute } from "@tanstack/react-router";
import { TermsOfUsePage } from "@/app/clientPages";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/terms-of-use")({
  head: () => pageHead("/terms-of-use", "Terms of Use"),
  component: TermsOfUsePage,
});
