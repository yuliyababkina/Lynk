import { useCallback, useEffect, useMemo, useState } from "react";
import {
  deleteSupplierNoteDb,
  fetchSupplierNotesDb,
  insertSupplierActivityDb,
  insertSupplierNoteDb,
  updateSupplierNoteDb,
  uploadNoteAttachmentDb,
} from "@/lib/db";
import { PRINCIPAL_ID } from "@/data";
import { useLynkData } from "@/lib/lynk-data-context";
import { canEditNote } from "@/lib/activity-timeline";
import type { SupplierNote } from "@/types";

/**
 * Internal notes on one relation. Principal screens only: the supplier portal
 * never calls this. Empty while loading or without a relation.
 *
 * Anyone at the principal can add and pin; only the author edits or deletes.
 */
export function useSupplierNotes(relationId: string | undefined, supplierId?: string) {
  const { currentUser, suppliers, appendSupplierActivity } = useLynkData();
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

  const notes = useMemo(() => (loaded && loaded.relationId === relationId ? loaded.notes : []), [loaded, relationId]);

  const setNotes = useCallback(
    (next: (notes: SupplierNote[]) => SupplierNote[]) =>
      setLoaded((prev) => (prev && prev.relationId === relationId ? { relationId, notes: next(prev.notes) } : prev)),
    [relationId]
  );

  const addNote = useCallback(
    async (input: { body: string; pinned: boolean; files: File[] }) => {
      if (!relationId) return;
      const attachments = await Promise.all(input.files.map((f) => uploadNoteAttachmentDb(relationId, f)));
      const note = await insertSupplierNoteDb({
        relationId,
        authorUserId: currentUser.id,
        authorName: currentUser.name,
        body: input.body.trim(),
        pinned: input.pinned,
        attachments,
      });
      setNotes((all) => [note, ...all]);
    },
    [relationId, currentUser, setNotes]
  );

  const guard = useCallback(
    (id: string) => {
      const note = notes.find((n) => n.id === id);
      if (!note) throw new Error("Note not found.");
      if (!canEditNote(note, currentUser.id)) throw new Error("Only the author can change this note.");
      return note;
    },
    [notes, currentUser.id]
  );

  const editNote = useCallback(
    async (id: string, body: string) => {
      guard(id);
      await updateSupplierNoteDb(id, { body: body.trim() });
      const now = new Date().toISOString();
      setNotes((all) => all.map((n) => (n.id === id ? { ...n, body: body.trim(), updatedAt: now } : n)));
    },
    [guard, setNotes]
  );

  /** Pin or unpin: anyone at the principal may, it changes what everyone sees first. */
  const setPinned = useCallback(
    async (id: string, pinned: boolean) => {
      await updateSupplierNoteDb(id, { pinned });
      setNotes((all) => all.map((n) => (n.id === id ? { ...n, pinned } : n)));
    },
    [setNotes]
  );

  const deleteNote = useCallback(
    async (id: string) => {
      guard(id);
      await deleteSupplierNoteDb(id);
      setNotes((all) => all.filter((n) => n.id !== id));
      if (!supplierId) return;
      const entry = await insertSupplierActivityDb({
        supplierId,
        principalId: PRINCIPAL_ID,
        occurredAt: new Date().toISOString(),
        actor: currentUser.name,
        entityName: suppliers.find((s) => s.id === supplierId)?.name ?? supplierId,
        action: "Internal note deleted",
        // Only that a note was deleted, and by whom: repeating its text would undo the delete.
        detail: null,
        tone: "low",
        kind: "system",
      });
      appendSupplierActivity(entry);
    },
    [guard, setNotes, supplierId, currentUser.name, suppliers, appendSupplierActivity]
  );

  return { notes, addNote, editNote, setPinned, deleteNote };
}
