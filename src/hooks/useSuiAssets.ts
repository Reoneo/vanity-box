import { getSuiNfts, getSuiTokens, getSuiTransactions } from "@/lib/sui.functions";
import { useEffect, useState } from 'react';

export interface SuiNft {
  identifier: string;
  contract: string;
  collection: string;
  name: string;
  description: string;
  image_url: string;
  chain: 'sui';
}

export interface SuiToken {
  chain: 'sui';
  symbol: string;
  coinType: string;
  name: string;
  balance: number;
  rawBalance: string;
  decimals: number;
}

export interface SuiTx {
  hash: string;
  timestamp: number | null;
  sender: string;
  status: string;
  gasFee: any;
  balanceChanges: any[];
  chain: 'sui';
}

export function useSuiAssets(address?: string | null) {
  const [nfts, setNfts] = useState<SuiNft[]>([]);
  const [tokens, setTokens] = useState<SuiToken[]>([]);
  const [transactions, setTransactions] = useState<SuiTx[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!address) {
      setNfts([]); setTokens([]); setTransactions([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const [n, t, x] = await Promise.all([
          getSuiNfts({ data: { address } }),
          getSuiTokens({ data: { address } }),
          getSuiTransactions({ data: { address, limit: 25 } }),
        ]);
        if (cancelled) return;
        setNfts((n as any)?.nfts || []);
        setTokens((t as any)?.tokens || []);
        setTransactions((x as any)?.transactions || []);
      } catch (e) {
        console.error('useSuiAssets failed', e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [address]);

  return { nfts, tokens, transactions, loading };
}
