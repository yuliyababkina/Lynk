import { useState } from "react";
import { Copy, Mail } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { useI18n } from "@/lib/i18n-context";
import { contactPicks } from "@/lib/supplier-profile";
import { toast } from "@/lib/toast";
import { Text } from "@/shared/ui/typography";
import type { SupplierAssociate } from "@/types";

/**
 * Header "Contact": company phone and e-mail, then the primary, Accounting and
 * Emergency contacts of the branch in view, each with Copy. The full list
 * lives on the Company tab.
 */
export function ContactPopover({
  companyName,
  associate,
  onAllContacts,
}: {
  companyName: string;
  /** The branch in view, head office values filled in. */
  associate: SupplierAssociate | undefined;
  onAllContacts: () => void;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const picks = contactPicks(associate?.contacts ?? null);
  const branch = associate && !associate.isHq && associate.branchName ? ` · ${associate.branchName}` : "";

  const copy = (value: string) => {
    void navigator.clipboard
      ?.writeText(value)
      .then(() => toast({ title: t("Copied to clipboard."), tone: "success" }))
      .catch(() => toast({ title: t("Copying failed."), tone: "critical" }));
  };

  const CopyButton = ({ value, label }: { value: string; label: string }) => (
    <Button variant="ghost" size="xs" onClick={() => copy(value)} aria-label={t("Copy {what}", { what: label })}>
      <Copy size={12} /> {t("Copy")}
    </Button>
  );

  const companyRows = [
    [t("Company phone"), associate?.phone],
    [t("Company e-mail"), associate?.email],
  ].filter((r): r is [string, string] => Boolean(r[1]));

  return (
    <Popover open={open} onOpenChange={setOpen}>
      {/* Styled trigger, not asChild: Button takes no ref on React 18, and the
          popover needs one to anchor (same as AppSwitcher). */}
      <PopoverTrigger className={buttonVariants({ variant: "outline" })}>
        <Mail size={14} /> {t("Contact")}
      </PopoverTrigger>
      <PopoverContent align="end" className="grid w-[340px] gap-3">
        <Text variant="label">
          {companyName}
          {branch}
        </Text>
        {companyRows.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <Text variant="small">{label}</Text>
              <Text className="truncate">{value}</Text>
            </div>
            <CopyButton value={value} label={label} />
          </div>
        ))}
        {picks.length > 0 && <Separator />}
        {picks.map((c) => {
          const lines = [c.phone, c.email].filter(Boolean).join("\n");
          return (
            <div key={`${c.name}-${c.area}`} className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <Text as="div" className="flex flex-wrap items-center gap-1.5">
                  {c.name} {c.primary && <Badge variant="info">{t("Primary")}</Badge>}
                </Text>
                <Text variant="small">{[c.area && t(c.area), c.phone].filter(Boolean).join(" · ")}</Text>
                {c.email && <Text variant="small" className="truncate">{c.email}</Text>}
              </div>
              {lines && <CopyButton value={`${c.name}\n${lines}`} label={c.name} />}
            </div>
          );
        })}
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setOpen(false);
            onAllContacts();
          }}
        >
          {t("All contacts")}
        </Button>
      </PopoverContent>
    </Popover>
  );
}
