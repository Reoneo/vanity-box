import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const SUI_RPC = "https://fullnode.mainnet.sui.io:443";
const AddressInput = z.object({ address: z.string().min(1).max(200) });

type Json = Record<string, any>;

async function suiRpc(method: string, params: unknown[]): Promise<Json> {
  const r = await fetch(SUI_RPC, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  return (await r.json()) as Json;
}

export const getSuiNfts = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => AddressInput.parse(input))
  .handler(async ({ data: { address } }) => {
    const nfts: Json[] = [];
    let cursor: string | null = null;
    let pages = 0;
    while (pages < 50) {
      const j = await suiRpc("suix_getOwnedObjects", [
        address,
        { filter: null, options: { showType: true, showDisplay: true, showContent: true, showOwner: false } },
        cursor,
        50,
      ]);
      const objects: Json[] = j?.["result"]?.data || [];
      for (const obj of objects) {
        const display = obj?.["data"]?.display?.data;
        const type = obj?.["data"]?.type as string | undefined;
        // Heuristic: only objects with a display image are likely NFTs
        if (display && (display.image_url || display.img_url)) {
          const collection = type ? type.split("::").slice(0, 2).join("::") : "Sui Object";
          nfts.push({
            identifier: obj?.["data"]?.objectId,
            contract: type || "",
            collection,
            name: display.name || display.title || "Sui NFT",
            description: display.description || "",
            image_url: display.image_url || display.img_url,
            chain: "sui",
          });
        }
      }
      if (!j?.["result"]?.hasNextPage || !j?.["result"]?.nextCursor) break;
      cursor = j["result"].nextCursor;
      pages++;
    }
    return { nfts, total: nfts.length };
  });

export const getSuiTransactions = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => AddressInput.extend({ limit: z.number().optional() }).parse(input))
  .handler(async ({ data: { address, limit = 25 } }) => {
    const j = await suiRpc("suix_queryTransactionBlocks", [
      { filter: { FromAddress: address }, options: { showInput: true, showEffects: true, showBalanceChanges: true } },
      null,
      Math.min(50, Number(limit) || 25),
      true,
    ]);
    const transactions = ((j?.["result"]?.data || []) as Json[]).map((t) => ({
      hash: t["digest"],
      timestamp: t["timestampMs"] ? Number(t["timestampMs"]) : null,
      sender: t?.["transaction"]?.data?.sender,
      status: t?.["effects"]?.status?.status || "unknown",
      gasFee: t?.["effects"]?.gasUsed,
      balanceChanges: t?.["balanceChanges"] || [],
      chain: "sui",
    }));
    return { transactions };
  });

export const getSuiTokens = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => AddressInput.parse(input))
  .handler(async ({ data: { address } }) => {
    const j = await suiRpc("suix_getAllBalances", [address]);
    const tokens = ((j?.["result"] || []) as Json[]).map((b) => {
      const coinType = b["coinType"] as string;
      const sym = (coinType.split("::").pop() || "COIN").toUpperCase();
      const isSui = coinType === "0x2::sui::SUI";
      const decimals = 9;
      const raw = BigInt(b["totalBalance"] || "0");
      return {
        chain: "sui",
        symbol: sym,
        coinType,
        name: isSui ? "Sui" : sym,
        balance: Number(raw) / Math.pow(10, decimals),
        rawBalance: b["totalBalance"] as string,
        decimals,
      };
    });
    return { tokens };
  });
