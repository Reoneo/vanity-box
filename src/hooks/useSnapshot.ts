import { useEffect, useState } from "react";
import { fetchSnapshotSummary, type SnapshotSummary } from "@/lib/snapshot";

/** Snapshot governance history for an EVM wallet; `data` is null when it has none. */
export function useSnapshot(address: string | undefined): { data: SnapshotSummary | null; loading: boolean } {
  const [state, setState] = useState<{ address: string | undefined; data: SnapshotSummary | null; loading: boolean }>({
    address,
    data: null,
    loading: !!address,
  });

  useEffect(() => {
    if (!address) {
      setState({ address, data: null, loading: false });
      return undefined;
    }
    const controller = new AbortController();
    setState({ address, data: null, loading: true });
    fetchSnapshotSummary(address, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setState({ address, data, loading: false });
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        console.warn("Snapshot history unavailable:", err);
        setState({ address, data: null, loading: false });
      });
    return () => controller.abort();
  }, [address]);

  if (state.address !== address) return { data: null, loading: !!address };
  return { data: state.data, loading: state.loading };
}
