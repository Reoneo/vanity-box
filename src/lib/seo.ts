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
      { name: "description", content: seo.description },
      { property: "og:type", content: seo.type },
      { property: "og:url", content: seo.url },
      { property: "og:title", content: seo.socialTitle },
      { property: "og:description", content: seo.description },
      { property: "og:image", content: seo.image },
      { property: "og:image:secure_url", content: seo.image },
      { property: "og:image:type", content: "image/jpeg" },
      { property: "og:image:alt", content: seo.imageAlt },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: seo.socialTitle },
      { name: "twitter:description", content: seo.description },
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

/**
 * Preview tags for a profile page, sent by the server so every preview
 * service sees the profile's name and avatar card. Never includes the bio.
 */
export function profileHead(segment: string) {
  const name = profileNameFromPath(`/${segment}`);
  if (!name) return pageHead(`/${segment}`);
  const title = `${name} — Vanity ID | Web3 Profile`;
  return seoHead({
    title,
    socialTitle: title,
    description: `Explore ${name}'s Vanity ID: linked blockchain wallets, social links, NFTs and Web3 activity on Vanity.box.`,
    url: profileShareUrl(name),
    image: profilePreviewImageUrl(name),
    imageAlt: `${name} profile picture`,
    type: "profile",
  });
}
