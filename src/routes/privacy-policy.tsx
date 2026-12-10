import { createFileRoute } from "@tanstack/react-router";
import { PrivacyPolicyPage } from "@/app/clientPages";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/privacy-policy")({
  head: () => pageHead("/privacy-policy", "Privacy Policy"),
  component: PrivacyPolicyPage,
});
