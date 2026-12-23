# Bluesky handle approvals
- A name's Bluesky link is accepted by `bluesky-handle.js` from the holder's signature, or from the IOTA wallet linked to the holder (its passkey, or its own signature). The worker recovers the passkey's key from the approval itself, so it depends on no other service. (Passkey sign-in, wallet linking and passkey removal now check signatures too, in `supabase/functions/passkey-*`.) `issue-ethereum-vc` only records a wallet link whose signed text names the IOTA wallet.

- Custom .vanity website redirects share the existing name-service ownership proofs and store, use independent signed messages/storage keys from Bluesky, and recheck the current holder before forwarding, so changes cannot overwrite handles or survive a transfer.
