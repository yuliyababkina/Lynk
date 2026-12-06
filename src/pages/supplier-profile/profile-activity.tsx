import { useRef, useState, type ReactNode } from "react";
import { ChevronRight, Lock, Paperclip, Pencil, Pin, PinOff, StickyNote, Trash2, X } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { FilePreview } from "@/components/yarowa/document-review";
import {
  TIMELINE_FILTERS,
  buildTimeline,
  canEditNote,
  monthLabel,
  type TimelineFilter,
  type TimelineGroupKey,
  type TimelineItem,
} from "@/lib/activity-timeline";
import { activityDateLabel } from "@/lib/date-phrases";
import { useI18n } from "@/lib/i18n-context";
import { translateActivityAction } from "@/lib/profile-i18n";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { Heading, Text } from "@/shared/ui/typography";
import type { ActivityEntry, ActivityTone, NoteAttachment, SupplierNote } from "@/types";
import { activityRowId } from "./ticket-row-id";

/** What an activity entry links to, if anything — decided by the screen. */
export interface ActivityLink {
  kind: "document" | "contract";
  open: () => void;
}

const DOT: Record<ActivityTone, string> = {
  critical: "bg-critical",
  warning: "bg-warning",
  success: "bg-success",
  medium: "bg-medium",
  low: "bg-low",
};

export interface NoteActions {
  addNote: (input: { body: string; pinned: boolean; files: File[] }) => Promise<void>;
  editNote: (id: string, body: string) => Promise<void>;
  setPinned: (id: string, pinned: boolean) => Promise<void>;
  deleteNote: (id: string) => Promise<void>;
}

/**
 * Activity & notes: one timeline of the relation's history and its internal
 * notes, grouped Today / Yesterday / month. Pinned notes sit on top. Principal
 * view only.
 */
export function ActivityTab({
  entries,
  notes,
  currentUserId,
  principal,
  linkOf,
  actions,
}: {
  entries: ActivityEntry[];
  notes: SupplierNote[];
  currentUserId: string;
  /** Short principal name for the lock badge. */
  principal: string;
  linkOf: (entry: ActivityEntry) => ActivityLink | null;
  actions: NoteActions;
}) {
  const { t, lang } = useI18n();
  const [filter, setFilter] = useState<TimelineFilter>("all");
  const [preview, setPreview] = useState<NoteAttachment | null>(null);
  const timeline = buildTimeline(entries, notes, filter, new Date());

  const groupLabel = (key: TimelineGroupKey) =>
    key === "today" ? t("Today") : key === "yesterday" ? t("Yesterday") : monthLabel(key, lang);

  const noteCard = (n: SupplierNote) => (
    <NoteCard
      key={n.id}
      note={n}
      canEdit={canEditNote(n, currentUserId)}
      actions={actions}
      onPreview={setPreview}
    />
  );

  return (
    <div className="grid gap-4">
      <Composer principal={principal} onAdd={actions.addNote} />

      <Card>
        <CardContent className="grid gap-5">
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            value={filter}
            onValueChange={(v) => v && setFilter(v as TimelineFilter)}
            aria-label={t("Filter activity")}
            className="flex-wrap"
          >
            {TIMELINE_FILTERS.map((f) => (
              <ToggleGroupItem key={f.value} value={f.value}>
                {t(f.label)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>

          {timeline.pinned.length > 0 && (
            <section className="grid gap-2" aria-label={t("Pinned notes")}>
              <Text variant="eyebrow" as="div" className="flex items-center gap-1.5">
                <Pin className="size-3" aria-hidden="true" /> {t("Pinned")}
              </Text>
              {timeline.pinned.map(noteCard)}
            </section>
          )}

          {timeline.groups.length === 0 && timeline.pinned.length === 0 && (
            <div className="rounded-lg border border-dashed border-border p-4 text-center">
              <Text variant="muted">{filter === "notes" ? t("No notes yet.") : t("No activity yet.")}</Text>
            </div>
          )}

          {timeline.groups.map((g) => (
            <section key={g.key} className="grid gap-3" aria-label={groupLabel(g.key)}>
              <Heading level={4} as="h3">
                {groupLabel(g.key)}
              </Heading>
              <ol className="relative grid gap-4 before:absolute before:top-1.5 before:bottom-1.5 before:left-[11px] before:w-px before:bg-border">
                {g.items.map((item) => (
                  <TimelineRow key={item.id} item={item} linkOf={linkOf}>
                    {item.type === "note" && noteCard(item.note)}
                  </TimelineRow>
                ))}
              </ol>
            </section>
          ))}
        </CardContent>
      </Card>

      {preview && <FilePreview fileName={preview.name} fileUrl={preview.fileUrl} onClose={() => setPreview(null)} />}
    </div>
  );
}

function TimelineRow({
  item,
  linkOf,
  children,
}: {
  item: TimelineItem;
  linkOf: (entry: ActivityEntry) => ActivityLink | null;
  children?: ReactNode;
}) {
  const { t } = useI18n();
  if (item.type === "note") {
    return (
      <li className="relative grid grid-cols-[24px_minmax(0,1fr)] gap-3">
        <span className="z-10 grid size-6 place-items-center rounded-full border border-border bg-background" aria-hidden="true">
          <StickyNote className="size-3.5 text-muted-foreground" />
        </span>
        {children}
      </li>
    );
  }
  const e = item.entry;
  const link = linkOf(e);
  return (
    <li id={activityRowId(e.id)} className="relative grid grid-cols-[24px_minmax(0,1fr)] gap-3">
      <span className="z-10 grid size-6 place-items-center" aria-hidden="true">
        <span className={cn("size-2.5 rounded-full ring-4 ring-card", DOT[e.tone])} />
      </span>
      <div className="min-w-0">
        <Text>{translateActivityAction(e.action, t)}</Text>
        <Text variant="small">{[activityDateLabel(e.occurredAt, t), e.actor, e.detail].filter(Boolean).join(" · ")}</Text>
        {link && (
          <Button variant="link" size="xs" className="h-auto p-0" onClick={link.open}>
            {link.kind === "document" ? t("Open document") : t("Open contract")} <ChevronRight />
          </Button>
        )}
      </div>
    </li>
  );
}

function NoteCard({
  note,
  canEdit,
  actions,
  onPreview,
}: {
  note: SupplierNote;
  canEdit: boolean;
  actions: NoteActions;
  onPreview: (a: NoteAttachment) => void;
}) {
  const { t } = useI18n();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(note.body);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    try {
      await fn();
      return true;
    } catch (e) {
      toast({ title: t("Saving failed."), description: e instanceof Error ? e.message : undefined, tone: "warning" });
      return false;
    } finally {
      setBusy(false);
    }
  }

  const edited = note.updatedAt.slice(0, 16) !== note.createdAt.slice(0, 16);

  return (
    <div className={cn("grid gap-2 rounded-lg border border-border p-3", note.pinned ? "bg-warning-soft" : "bg-muted/40")}>
      {editing ? (
        <form
          className="grid gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (draft.trim() && (await run(() => actions.editNote(note.id, draft)))) setEditing(false);
          }}
        >
          <Label htmlFor={`note-edit-${note.id}`} className="sr-only">
            {t("Edit note")}
          </Label>
          <Textarea id={`note-edit-${note.id}`} rows={3} value={draft} autoFocus onChange={(e) => setDraft(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setDraft(note.body);
                setEditing(false);
              }}
            >
              {t("Cancel")}
            </Button>
            <Button type="submit" size="sm" disabled={busy || !draft.trim()}>
              {t("Save")}
            </Button>
          </div>
        </form>
      ) : (
        <Text className="whitespace-pre-wrap">{note.body}</Text>
      )}

      {note.attachments.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {note.attachments.map((a) => (
            <Button key={a.fileUrl} variant="outline" size="xs" onClick={() => onPreview(a)}>
              <Paperclip /> {a.name}
            </Button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Text variant="small">
          {[note.authorName, activityDateLabel(note.createdAt, t), edited ? t("edited") : null].filter(Boolean).join(" · ")}
        </Text>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="xs"
            aria-pressed={note.pinned}
            disabled={busy}
            onClick={() => run(() => actions.setPinned(note.id, !note.pinned))}
          >
            {note.pinned ? <PinOff /> : <Pin />} {note.pinned ? t("Unpin") : t("Pin")}
          </Button>
          {canEdit && !editing && (
            <>
              <Button variant="ghost" size="xs" disabled={busy} onClick={() => setEditing(true)}>
                <Pencil /> {t("Edit")}
              </Button>
              <Button variant="ghost" size="xs" disabled={busy} onClick={() => setConfirmDelete(true)}>
                <Trash2 /> {t("Delete")}
              </Button>
            </>
          )}
        </div>
      </div>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("Delete this note?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("The note disappears for everyone at your company. Activity & notes records that it was deleted.")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("Cancel")}</AlertDialogCancel>
            <AlertDialogAction variant="danger" onClick={() => void run(() => actions.deleteNote(note.id))}>
              {t("Delete note")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Composer({ principal, onAdd }: { principal: string; onAdd: NoteActions["addNote"] }) {
  const { t } = useI18n();
  const [body, setBody] = useState("");
  const [pinned, setPinned] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  async function submit() {
    setBusy(true);
    try {
      await onAdd({ body, pinned, files });
      setBody("");
      setPinned(false);
      setFiles([]);
      toast({ title: t("Note added."), tone: "success" });
    } catch (e) {
      toast({ title: t("Saving failed."), description: e instanceof Error ? e.message : undefined, tone: "warning" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardContent>
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!busy && body.trim()) void submit();
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label htmlFor="note-body">{t("Internal note")}</Label>
            <Badge variant="outline" className="text-muted-foreground">
              <Lock size={12} aria-hidden="true" /> {t("Only visible to {principal}", { principal })}
            </Badge>
          </div>
          <Textarea
            id="note-body"
            rows={3}
            value={body}
            placeholder={t("Write a note for your team…")}
            onChange={(e) => setBody(e.target.value)}
          />
          {files.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {files.map((f, i) => (
                <Badge key={`${f.name}-${i}`} variant="outline" className="gap-1">
                  <Paperclip size={12} aria-hidden="true" /> {f.name}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={t("Remove {name}", { name: f.name })}
                    onClick={() => setFiles((all) => all.filter((_, j) => j !== i))}
                  >
                    <X />
                  </Button>
                </Badge>
              ))}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <Checkbox id="note-pin" checked={pinned} onCheckedChange={(v) => setPinned(v === true)} />
                <Label htmlFor="note-pin" className="font-normal">
                  {t("Pin to the top")}
                </Label>
              </div>
              <Input
                ref={fileInput}
                type="file"
                multiple
                className="hidden"
                aria-label={t("Attach file")}
                onChange={(e) => {
                  const picked = Array.from(e.target.files ?? []);
                  setFiles((all) => [...all, ...picked]);
                  e.target.value = "";
                }}
              />
              <Button type="button" variant="outline" size="sm" onClick={() => fileInput.current?.click()}>
                <Paperclip /> {t("Attach file")}
              </Button>
            </div>
            <Button type="submit" disabled={busy || !body.trim()}>
              {t("Add note")}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
