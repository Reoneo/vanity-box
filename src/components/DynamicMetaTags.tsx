import { Helmet } from "react-helmet-async";
import sharingImage from "@/assets/vanity-sharing.jpg.asset.json";
import { profilePreviewImageUrl } from "@/lib/profileShare";

interface DynamicMetaTagsProps {
  username?: string;
  displayName?: string;
  description?: string;
  avatar?: string;
  banner?: string;
}

export const DynamicMetaTags: React.FC<DynamicMetaTagsProps> = ({
  username,
  displayName,
  description,
  avatar,
  banner,
}) => {
  const origin = "https://vanity.box";
  const supabaseUrl = "https://gdjjboorqviobvvygpca.supabase.co";

  const title = username ? `${displayName || username} — Vanity ID | Web3 Profile` : "Wallet iD's & Blockchain Profiles";

  // Profile previews stay clean: a generic line, never the bio.
  const desc = username
    ? `Explore ${displayName || username}'s Vanity ID: linked blockchain wallets, social links, NFTs and Web3 activity on Vanity.box.`
    : "Vanity connects blockchain wallets, readable names and digital ID profiles. Explore decentralised Web3 identity, tokens, NFTs and wallet activity.";
  const currentUrl = `${origin}${typeof window !== "undefined" ? window.location.pathname : "/"}`;

  // Wide avatar card from og-image, keyed only on the name so it stays stable.
  const ogImageUrl = username
    ? profilePreviewImageUrl(supabaseUrl, username)
    : `${origin}${sharingImage.url}`;

  return (
    <Helmet>
      <title>{username ? title : "Vanity.box | Wallet iD's & Blockchain Profiles"}</title>
      <meta name="description" content={desc} />

      {/* Open Graph */}
      <meta property="og:type" content={username ? "profile" : "website"} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={desc} />
      <meta property="og:url" content={currentUrl} />
      <meta property="og:image" content={ogImageUrl} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />

      {/* Twitter Card */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={desc} />
      <meta name="twitter:image" content={ogImageUrl} />

    </Helmet>
  );
};
