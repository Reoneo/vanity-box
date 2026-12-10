import { createServerFn } from "@tanstack/react-start";

const FALLBACK = { eth: 2600, wld: 1.85, usdc: 1.0, apt: 8.5, iota: 0.22 };

// Prices from the CryptoCompare API (free tier, no key needed); fallback values on failure.
export const getCryptoPrices = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const response = await fetch(
      "https://min-api.cryptocompare.com/data/pricemulti?fsyms=ETH,WLD,USDC,APT,IOTA&tsyms=USD",
      { headers: { Accept: "application/json" } },
    );
    if (!response.ok) {
      console.error("CryptoCompare API error:", response.status, await response.text());
      throw new Error("Failed to fetch crypto prices from CryptoCompare");
    }
    const data = (await response.json()) as Record<string, { USD?: number } | undefined>;
    return {
      success: true,
      fallback: false,
      prices: {
        eth: data["ETH"]?.USD || FALLBACK.eth,
        wld: data["WLD"]?.USD || FALLBACK.wld,
        usdc: data["USDC"]?.USD || FALLBACK.usdc,
        apt: data["APT"]?.USD || FALLBACK.apt,
        iota: data["IOTA"]?.USD || FALLBACK.iota,
      },
    };
  } catch (error) {
    console.error("Error fetching crypto prices:", error);
    return { success: true, fallback: true, prices: FALLBACK };
  }
});
