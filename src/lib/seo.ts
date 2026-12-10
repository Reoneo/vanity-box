import { HOME_SHARE_IMAGE, profileNameFromPath, profilePreviewImageUrl, profileShareUrl } from "@/lib/profileShare";

export const SITE_ORIGIN = "https://vanity.box";
export const HOME_TITLE = "Wallet iD's & Blockchain Profiles";
export const HOME_DESCRIPTION =
  "Vanity connects blockchain wallets, readable names and digital ID profiles. Explore decentralised Web3 identity, tokens, NFTs and wallet activity.";
const HOME_IMAGE_ALT = "Vanity.box V-wallet logo on a black and gold background";

type PageSeo = {
  title: string;
  socialTitle: string;
  description: string;
  url: string;
  image: string;
  imageAlt: string;
  type: "website" | "profile";
};

function seoHead(seo: PageSeo) {
  return {
    meta: [
      { title: seo.title },
      { property: "og:type", content: seo.type },
      { property: "og:url", content: seo.url },
      { property: "og:title", content: seo.socialTitle },
      // No description tags at all for a profile without a bio: the preview is then just its title.
      ...(seo.description
        ? [
            { name: "description", content: seo.description },
            { property: "og:description", content: seo.description },
            { name: "twitter:description", content: seo.description },
          ]
        : []),
      { property: "og:image", content: seo.image },
      { property: "og:image:secure_url", content: seo.image },
      { property: "og:image:type", content: "image/jpeg" },
      { property: "og:image:alt", content: seo.imageAlt },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: seo.socialTitle },
      { name: "twitter:image", content: seo.image },
      { name: "twitter:image:alt", content: seo.imageAlt },
    ],
    links: [{ rel: "canonical", href: seo.url }],
  };
}

/** Preview and search tags for the homepage and the other fixed pages. */
export function pageHead(path: string, title?: string) {
  return seoHead({
    title: title ? `${title} | Vanity.box` : `Vanity.box | ${HOME_TITLE}`,
    socialTitle: title ?? HOME_TITLE,
    description: HOME_DESCRIPTION,
    url: `${SITE_ORIGIN}${path}`,
    image: HOME_SHARE_IMAGE,
    imageAlt: HOME_IMAGE_ALT,
    type: "website",
  });
}

/** A bio as one line of preview text, at most 200 characters. */
export function previewBio(bio: string | null | undefined): string {
  const text = String(bio ?? "").replace(/\s+/g, " ").trim();
  return text.length > 200 ? `${text.slice(0, 199).trimEnd()}…` : text;
}

/** Names are shown in Title Case (Vitalik.Eth); raw wallet addresses stay as they are. */
function displayName(name: string): string {
  if (!name.includes(".")) return name;
  return name.split(".").map((part) => (part ? part.charAt(0).toUpperCase() + part.slice(1) : part)).join(".");
}

/**
 * Preview tags for a profile page, sent by the server so every preview
 * service sees them: "Web3 Profile: <name>" as the title, the profile's bio
 * underneath when it has one, and its avatar card as the picture.
 */
export function profileHead(segment: string, bio?: string | null) {
  const name = profileNameFromPath(`/${segment}`);
  if (!name) return pageHead(`/${segment}`);
  const title = `Web3 Profile: ${displayName(name.toLowerCase())}`;
  return seoHead({
    title,
    socialTitle: title,
    description: previewBio(bio),
    url: profileShareUrl(name),
    image: profilePreviewImageUrl(name),
    imageAlt: `${name} profile picture`,
    type: "profile",
  });
}
