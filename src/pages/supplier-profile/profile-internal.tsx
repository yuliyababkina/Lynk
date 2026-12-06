import { useState, type ReactNode } from "react";
import { Lock, Pencil } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { FactList, type Fact } from "@/components/yarowa/fact-list";
import { useI18n } from "@/lib/i18n-context";
import { formatProfileDate } from "@/lib/profile-i18n";
import { cn } from "@/lib/utils";
import { Text } from "@/shared/ui/typography";
import type { SupplierRelation } from "@/types";

export type ClassificationPatch = Pick<SupplierRelation, "segmentation" | "premium" | "idNo2" | "teamCode">;

const SEGMENTS = ["A", "B", "C"];

/** A principal-only section: lock badge, muted tint. The supplier portal never renders it. */
function InternalCard({
  title,
  principal,
  className,
  children,
}: {
  title: string;
  principal: string;
  className?: string;
  children: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <Card className={cn("bg-muted/60", className)}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardAction>
          <Badge variant="outline" className="text-muted-foreground">
            <Lock size={12} aria-hidden="true" /> {t("Only visible to {principal}", { principal })}
          </Badge>
        </CardAction>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">{children}</div>;
}

/** Small "SAP" tag: the number comes from SAP and is read-only here. */
function SapTag() {
  const { t } = useI18n();
  return (
    <Badge variant="outline" className="ml-1.5 px-1 text-muted-foreground" title={t("From SAP, read-only")}>
      {t("SAP")}
    </Badge>
  );
}

function SapValue({ value }: { value: string | null }) {
  if (!value) return <>—</>;
  return (
    <span className="inline-flex items-center">
      {value}
      <SapTag />
    </span>
  );
}

/**
 * Company tab, principal view only: Accounting, Classification and
 * Additional fields. Placed after Bank accounts, where the procurement manager
 * looks for them; status per group company lives under the header verdict.
 */
export function InternalSections({
  relation,
  principal,
  canEdit,
  onSaveClassification,
}: {
  relation: SupplierRelation;
  /** Short principal name for the lock badge. */
  principal: string;
  /** The viewing principal owns this relation (always true today). */
  canEdit: boolean;
  onSaveClassification: (patch: ClassificationPatch) => Promise<void>;
}) {
  const { t } = useI18n();
  const [editing, setEditing] = useState(false);

  const erp = (() => {
    switch (relation.erpSyncStatus) {
      case "synced":
        return relation.erpSyncedAt ? t("Synced · {date}", { date: formatProfileDate(relation.erpSyncedAt) }) : t("Synced");
      case "error":
        return t("Sync error");
      case "not-connected":
        return t("Not connected");
      default:
        return relation.stage === "prospect" ? t("Not created yet") : "—";
    }
  })();

  const classification = ([
    relation.segmentation ? { label: t("Segmentation"), value: relation.segmentation } : null,
    relation.stage !== "prospect" ? { label: t("Premium"), value: relation.premium ? t("Yes") : t("No") } : null,
    relation.idNo2 ? { label: t("ID no. 2"), value: relation.idNo2 } : null,
    relation.teamCode ? { label: t("Team code"), value: relation.teamCode } : null,
  ] as (Fact | null)[]).filter((f): f is Fact => f !== null);

  const fields = relation.additionalFields.filter((f) => f.maintainedBy !== "Supplier");

  return (
    <>
      <InternalCard title={t("Accounting")} principal={principal} className="md:col-span-2">
        {relation.groupCompanies.length === 0 ? (
          <Empty>{t("Business partner and creditor numbers are created when the prospect is approved.")}</Empty>
        ) : (
          <div className="grid gap-4">
            <FactList
              className="grid-cols-[minmax(120px,38%)_1fr]"
              facts={[
                { label: t("Business partner no."), value: <SapValue value={relation.businessPartnerNo} /> },
                { label: t("ERP sync"), value: erp },
              ]}
            />
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("Group company")}</TableHead>
                  <TableHead>{t("ERP")}</TableHead>
                  <TableHead>{t("Role")}</TableHead>
                  <TableHead>{t("Creditor no.")}</TableHead>
                  <TableHead>{t("Debtor no.")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {relation.groupCompanies.map((g) => (
                  <TableRow key={g.name}>
                    <TableCell className="whitespace-normal">{g.name}</TableCell>
                    <TableCell className="whitespace-normal">{g.erpSystem ?? "—"}</TableCell>
                    <TableCell>{g.role ? t(g.role) : "—"}</TableCell>
                    <TableCell>
                      <SapValue value={g.creditorNo} />
                    </TableCell>
                    <TableCell>
                      <SapValue value={g.debtorNo} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {relation.sepaMandates.length > 0 && (
              <div className="grid gap-2">
                <Text variant="label">{t("SEPA mandates")}</Text>
                {relation.sepaMandates.map((m) => (
                  <div key={m.reference} className="flex flex-wrap items-center justify-between gap-2">
                    <Text as="span">
                      {m.reference}{" "}
                      <Text as="span" variant="small">
                        {[m.company, m.since && t("since {date}", { date: formatProfileDate(m.since) })].filter(Boolean).join(" · ")}
                      </Text>
                    </Text>
                    <Badge variant={m.status.startsWith("Active") ? "success" : "neutral"}>{t(m.status)}</Badge>
                  </div>
                ))}
              </div>
            )}
            <Text variant="small">{t("Numbers come from SAP and are read-only here. Status per company is shown under the header.")}</Text>
          </div>
        )}
      </InternalCard>

      <InternalCard title={t("Classification")} principal={principal}>
        {classification.length === 0 ? (
          <Empty>{t("Not classified yet.")}</Empty>
        ) : (
          <FactList facts={classification} className="grid-cols-[minmax(120px,38%)_1fr]" />
        )}
        {canEdit && (
          <Button variant="outline" size="sm" className="mt-3" onClick={() => setEditing(true)}>
            <Pencil size={14} /> {t("Edit")}
          </Button>
        )}
      </InternalCard>

      <InternalCard title={t("Additional fields")} principal={principal}>
        {fields.length === 0 ? (
          <Empty>{t("No fields defined by {principal}.", { principal })}</Empty>
        ) : (
          <FactList
            className="grid-cols-[minmax(120px,38%)_1fr]"
            facts={fields.map((f) => ({
              label: f.label,
              value: (
                <>
                  {f.value}
                  {f.maintainedBy && (
                    <Text as="span" variant="small" className="block">
                      {f.maintainedBy}
                    </Text>
                  )}
                </>
              ),
            }))}
          />
        )}
      </InternalCard>

      {editing && (
        <ClassificationDialog relation={relation} onClose={() => setEditing(false)} onSave={onSaveClassification} />
      )}
    </>
  );
}

function ClassificationDialog({
  relation,
  onClose,
  onSave,
}: {
  relation: SupplierRelation;
  onClose: () => void;
  onSave: (patch: ClassificationPatch) => Promise<void>;
}) {
  const { t } = useI18n();
  const [segmentation, setSegmentation] = useState(relation.segmentation ?? "");
  const [premium, setPremium] = useState(relation.premium);
  const [idNo2, setIdNo2] = useState(relation.idNo2 ?? "");
  const [teamCode, setTeamCode] = useState(relation.teamCode ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setSaving(true);
    setError(null);
    try {
      await onSave({
        segmentation: segmentation || null,
        premium,
        idNo2: idNo2.trim() || null,
        teamCode: teamCode.trim() || null,
      });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Saving failed."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("Edit classification")}</DialogTitle>
          <DialogDescription>{t("Changes are logged in Activity & notes.")}</DialogDescription>
        </DialogHeader>
        <form
          id="classification-form"
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!saving) void submit();
          }}
        >
          <div className="grid gap-1.5">
            <Label htmlFor="cls-segmentation">{t("Segmentation")}</Label>
            <NativeSelect id="cls-segmentation" value={segmentation} onChange={(e) => setSegmentation(e.target.value)} className="w-full">
              <NativeSelectOption value="">{t("Not set")}</NativeSelectOption>
              {SEGMENTS.map((s) => (
                <NativeSelectOption key={s} value={s}>
                  {s}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox id="cls-premium" checked={premium} onCheckedChange={(v) => setPremium(v === true)} />
            <Label htmlFor="cls-premium" className="font-normal">
              {t("Premium")}
            </Label>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="cls-id2">{t("ID no. 2")}</Label>
            <Input id="cls-id2" value={idNo2} onChange={(e) => setIdNo2(e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="cls-team">{t("Team code")}</Label>
            <Input id="cls-team" value={teamCode} onChange={(e) => setTeamCode(e.target.value)} />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t("Cancel")}
          </Button>
          <Button type="submit" form="classification-form" disabled={saving}>
            {t("Save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
