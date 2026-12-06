import { useState } from "react";
import { Ban, PauseCircle, RefreshCw, Unlock } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/lib/i18n-context";
import { todayIso } from "@/lib/supplier-profile";
import { Text } from "@/shared/ui/typography";
import type { StatusReason } from "@/types";

export type ProfileDialogKind = "block" | "unblock" | "reactivate" | "inactive" | "request" | "blockco" | "unblockco";

/* Reason lists from the LYNK-114 wireframe; the English value is what is stored. */
const BLOCK_REASONS = ["Quality issues", "Compliance violation", "Payment or fraud suspicion", "Contract breach", "Other"];
const UNBLOCK_REASONS = ["Issue resolved", "Blocked by mistake", "Other"];
const INACTIVE_REASONS = ["Company holidays", "Capacity limit", "Other"];
const UPDATE_SECTIONS = ["Company data", "Address & company contact", "Bank accounts", "Contacts", "Services & coverage"];


/**
 * The profile's quick-action dialogs. Every status change needs a reason (a
 * category, optionally explained), so the submit button stays disabled until
 * one is picked. Keyed by kind in the caller, so each opening starts empty.
 */
export function ProfileDialog({
  kind,
  supplierName,
  company,
  onClose,
  onBlock,
  onUnblock,
  onInactive,
  onRequest,
}: {
  kind: ProfileDialogKind;
  supplierName: string;
  /** The group company a blockco / unblockco dialog acts on. */
  company?: string;
  onClose: () => void;
  onBlock: (reason: StatusReason) => Promise<void>;
  onUnblock: (reason: StatusReason) => Promise<void>;
  onInactive: (until: string, reason: StatusReason) => Promise<void>;
  onRequest: (sections: string[], message: string) => Promise<void>;
}) {
  const { t } = useI18n();
  const [reason, setReason] = useState("");
  const [comment, setComment] = useState("");
  const [until, setUntil] = useState("");
  const [sections, setSections] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const blocking = kind === "block" || kind === "blockco";
  const reasons = blocking ? BLOCK_REASONS : kind === "inactive" ? INACTIVE_REASONS : UNBLOCK_REASONS;
  const valid =
    kind === "request" ? sections.length > 0 : kind === "inactive" ? Boolean(reason && until && until > todayIso()) : Boolean(reason);

  const title = {
    block: t("Block {company}", { company: supplierName }),
    unblock: t("Unblock {company}", { company: supplierName }),
    reactivate: t("Reactivate {company}", { company: supplierName }),
    inactive: t("Set inactive for a period"),
    request: t("Request data update"),
    blockco: t("Block for {company}", { company: company ?? "" }),
    unblockco: t("Unblock for {company}", { company: company ?? "" }),
  }[kind];
  const description = {
    block: t("Blocks new orders for all group companies. Open orders are not cancelled."),
    unblock: t("New orders become possible again for all active group companies."),
    reactivate: t("Ends the inactive period now instead of on its end date."),
    inactive: t("No new orders until the date. Reactivates automatically on that date."),
    request: t("The supplier gets a task in their portal."),
    blockco: t("Blocks new orders for this group company only. Other group companies are not affected."),
    unblockco: t("New orders become possible again for this group company."),
  }[kind];

  async function submit() {
    setSaving(true);
    setError(null);
    try {
      const given = { category: reason, comment };
      if (kind === "block" || kind === "blockco") await onBlock(given);
      else if (kind === "inactive") await onInactive(until, given);
      else if (kind === "request") await onRequest(sections, comment);
      else await onUnblock(given);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Saving failed."));
    } finally {
      setSaving(false);
    }
  }

  const Icon = blocking ? Ban : kind === "inactive" ? PauseCircle : kind === "request" ? RefreshCw : Unlock;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form
          id="profile-dialog-form"
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (valid && !saving) void submit();
          }}
        >
          {kind === "inactive" && (
            <div className="grid gap-1.5">
              <Label htmlFor="profile-until">
                {t("Inactive until")} <span className="text-destructive">*</span>
              </Label>
              <Input id="profile-until" type="date" min={todayIso()} value={until} onChange={(e) => setUntil(e.target.value)} />
            </div>
          )}
          {kind === "request" ? (
            <fieldset className="grid gap-2">
              <legend className="mb-2 text-sm">{t("What should the supplier update?")}</legend>
              {UPDATE_SECTIONS.map((s) => (
                <div key={s} className="flex items-center gap-2">
                  <Checkbox
                    id={`section-${s}`}
                    checked={sections.includes(s)}
                    onCheckedChange={(on) =>
                      setSections((prev) => (on ? [...prev, s] : prev.filter((x) => x !== s)))
                    }
                  />
                  <Label htmlFor={`section-${s}`} className="font-normal">
                    {t(s)}
                  </Label>
                </div>
              ))}
            </fieldset>
          ) : (
            <div className="grid gap-1.5">
              <Label htmlFor="profile-reason">
                {blocking || kind === "inactive" ? t("Reason") : t("Reason for unblocking")}{" "}
                <span className="text-destructive">*</span>
              </Label>
              <NativeSelect id="profile-reason" value={reason} onChange={(e) => setReason(e.target.value)} className="w-full">
                <NativeSelectOption value="">{t("Select a reason")}</NativeSelectOption>
                {reasons.map((r) => (
                  <NativeSelectOption key={r} value={r}>
                    {t(r)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
          )}
          <div className="grid gap-1.5">
            <Label htmlFor="profile-comment">{kind === "request" ? t("Message") : t("Internal comment")}</Label>
            <Textarea
              id="profile-comment"
              rows={2}
              value={comment}
              aria-describedby={kind === "request" ? undefined : "profile-comment-hint"}
              onChange={(e) => setComment(e.target.value)}
            />
            {kind !== "request" && (
              <Text id="profile-comment-hint" variant="small">
                {blocking || kind === "inactive"
                  ? t("The supplier sees the reason, not this comment.")
                  : t("Only visible to your company.")}
              </Text>
            )}
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t("Cancel")}
          </Button>
          <Button
            type="submit"
            form="profile-dialog-form"
            variant={blocking ? "danger" : "default"}
            disabled={!valid || saving}
          >
            <Icon size={14} />
            {
              {
                block: t("Block supplier"),
                unblock: t("Unblock"),
                reactivate: t("Reactivate now"),
                inactive: t("Set inactive"),
                request: t("Send request"),
                blockco: t("Block for this company"),
                unblockco: t("Unblock"),
              }[kind]
            }
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
