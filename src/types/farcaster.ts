export interface FarcasterUser {
  fid: number;
  username: string;
  display_name: string;
  pfp_url: string;
  custody_address?: string | undefined;
  verified_addresses?: {
    eth_addresses?: string[] | undefined;
    primary?: { eth_address?: string | null | undefined } | undefined;
  };
  profile?: {
    bio?: {
      text: string;
    };
  };
}

export interface FarcasterEmbed {
  url: string;
  metadata?: {
    content_type?: string | undefined;
    content_length?: number | undefined;
    image?: {
      width_px?: number | undefined;
      height_px?: number | undefined;
    };
    html?: {
      ogTitle?: string;
      ogDescription?: string;
      ogImage?: string | Array<string | { url: string }>;
    };
  };
}

export interface FarcasterCast {
  hash: string;
  thread_hash: string;
  parent_hash: string | null;
  parent_author: FarcasterUser | null;
  author: FarcasterUser;
  text: string;
  timestamp: string;
  embeds: FarcasterEmbed[];
  reactions: {
    likes_count: number;
    recasts_count: number;
  };
  replies: {
    count: number;
  };
  channel: {
    id: string;
    name: string;
    image_url?: string | undefined;
  } | null;
  mentioned_profiles: FarcasterUser[];
  /** Replies to this post, when a conversation was loaded with them. */
  direct_replies?: FarcasterCast[];
}

export interface FarcasterFeedResponse {
  casts: FarcasterCast[];
  next: {
    cursor: string;
  } | null;
}
