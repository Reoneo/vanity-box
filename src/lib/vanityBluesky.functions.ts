import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { handleFor, isDid, vanityLabel } from './blueskyHandle';

// These are public reads only. The worker verifies signatures and current NFT
// ownership before accepting writes; no server credential is given to visitors.
export const getVanityNamePage = createServerFn({ method: 'GET' })
  .inputValidator((data: unknown) => z.object({ address: z.string().regex(/^0x[0-9a-f]{40}$/i), cursor: z.string().max(255).nullable() }).parse(data))
  .handler(async ({ data }) => {
    const { fetchVanityNamePage } = await import('./vanityBluesky.server');
    return fetchVanityNamePage(data.address, data.cursor);
  });

export const getVanityHandleStatus = createServerFn({ method: 'GET' })
  .inputValidator((data: unknown) => z.object({ name: z.string().max(70).refine((name) => !!vanityLabel(name)).nullable() }).parse(data))
  .handler(async ({ data }) => {
    const { fetchHandleStatus } = await import('./vanityBluesky.server');
    return fetchHandleStatus(data.name);
  });

export const getBlueskyAccount = createServerFn({ method: 'GET' })
  .inputValidator((data: unknown) => z.object({ account: z.string().trim().min(1).max(500) }).parse(data))
  .handler(async ({ data }) => {
    const { resolveBlueskyAccount } = await import('./vanityBluesky.server');
    return resolveBlueskyAccount(data.account);
  });

export const checkVanityHandle = createServerFn({ method: 'GET' })
  .inputValidator((data: unknown) => z.object({ name: z.string().max(70).refine((name) => !!vanityLabel(name)), did: z.string().refine(isDid) }).parse(data))
  .handler(async ({ data }) => {
    const { verifyHandle } = await import('./vanityBluesky.server');
    return verifyHandle(handleFor(vanityLabel(data.name)!), data.did);
  });
