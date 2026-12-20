/**
 * Rules for using a .vanity name as a Bluesky handle (mrs.vanity -> mrs.vanity.box).
 * Shared by the app and the `vanity-box-share` worker, which imports this file,
 * so the signed text and the name rules can never drift apart. No imports here.
 */

/** Where the worker answers; the name addresses themselves are <label>.vanity.box. */
export const HANDLE_API = "https://id.vanity.box/bluesky";
/** A signed request is accepted for this long. */
export const LINK_WINDOW_MS = 5 * 60 * 1000;
/** Name addresses that are pages of the site, not handles. */
const RESERVED = new Set(["www", "id"]);
const LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const DID = /^did:(?:plc:[a-z2-7]{24}|web:[A-Za-z0-9.%-]{3,253})$/;

/**
 * The part before ".vanity" when the name can be a Bluesky handle, otherwise
 * null. Bluesky handles are plain web addresses: letters, digits and hyphens.
 */
export function vanityLabel(name: string | null | undefined): string | null {
  const clean = String(name ?? "").trim().toLowerCase().replace(/\.vanity$/, "");
  return LABEL.test(clean) && !RESERVED.has(clean) ? clean : null;
}

/** The Bluesky handle a .vanity name gets. */
export function handleFor(label: string): string {
  return `${label}.vanity.box`;
}

/** The name behind a name address, or null when the host is not one. */
export function labelFromHost(host: string): string | null {
  const lower = host.toLowerCase();
  return lower.endsWith(".vanity.box") ? vanityLabel(lower.slice(0, -".vanity.box".length)) : null;
}

export function isDid(value: string | null | undefined): boolean {
  return DID.test(String(value ?? ""));
}

export interface LinkRequest {
  label: string;
  /** The Bluesky account, or null to stop using the name as a handle. */
  did: string | null;
  /** The wallet that holds the name and signs. */
  address: string;
  /** ISO time of signing. */
  issuedAt: string;
}

/** The exact text the name's holder signs; the worker rebuilds and checks it. */
export function linkMessage({ label, did, address, issuedAt }: LinkRequest): string {
  return [
    "vanity.box: use a .vanity name as a Bluesky handle",
    "",
    `Name: ${label}.vanity`,
    `Handle: ${handleFor(label)}`,
    `Bluesky account: ${did ?? "none (remove the handle)"}`,
    `Wallet: ${address.toLowerCase()}`,
    `Time: ${issuedAt}`,
  ].join("\n");
}
