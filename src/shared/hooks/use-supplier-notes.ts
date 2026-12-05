import { useEffect, useState } from "react";
import { fetchSupplierNotesDb } from "@/lib/db";
import type { SupplierNote } from "@/types";

/**
 * Internal notes on one relation. Principal screens only: the supplier portal
 * never calls this. Empty while loading or without a relation.
 */
export function useSupplierNotes(relationId: string | undefined) {
  const [loaded, setLoaded] = useState<{ relationId: string; notes: SupplierNote[] } | null>(null);

  useEffect(() => {
    if (!relationId) return;
    let cancelled = false;
    fetchSupplierNotesDb(relationId)
      .then((notes) => {
        if (!cancelled) setLoaded({ relationId, notes });
      })
      .catch((e) => {
        console.error(e);
        if (!cancelled) setLoaded({ relationId, notes: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [relationId]);

  const notes = loaded && loaded.relationId === relationId ? loaded.notes : [];
  return { notes };
}
