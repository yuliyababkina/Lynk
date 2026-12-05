import { Fragment, useState, type KeyboardEvent, type ReactNode } from "react";
import { ChevronRight, FileText, Lock, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertBanner } from "@/components/yarowa/alert-banner";
import { CriticalityIcon } from "@/components/yarowa/criticality-icon";
import { TaskRow } from "@/components/yarowa/task-group-card";
import { activityRowId, contractRowId, docRowId, ticketRowId } from "./ticket-row-id";
import { cn } from "@/lib/utils";
import { FactList, type Fact } from "@/components/yarowa/fact-list";
import { useI18n } from "@/lib/i18n-context";
import { criticalityLabel } from "@/lib/theme";
import { docStatusMeta } from "@/lib/document-status";
import { translateAgeLabel, translateTicketTitle } from "@/lib/ticket-i18n";
import { formatProfileDate, translateActivityAction } from "@/lib/profile-i18n";
import { activityDateLabel } from "@/lib/date-phrases";
import { bankApproval, contactsByArea, isValidToday, type InheritableField, type ProfileWarnings } from "@/lib/supplier-profile";
import { PRINCIPAL_COMPANY, PRINCIPAL_SHORT } from "@/lib/principal";
import type {
  ActivityEntry,
  ActivityKind,
  AssociateService,
  BankAccount,
  Contract,
  SupplierAssociate,
  SupplierDoc,
  SupplierRelation,
  Ticket,
} from "@/types";
import { Text } from "@/shared/ui/typography";

/* Shared ---------------------------------------------------------------------- */

/**
 * Props that make a row open its object in the side panel — same behaviour as a
 * Dashboard task row: the whole row is the target, Enter/Space open it, it shows
 * as selected while its panel is open. Rows without an object get none of this,
 * so nothing looks clickable that isn't.
 */
function openableRow(id: string, onOpen: () => void, selected: boolean, className?: string) {
  return {
    id,
    role: "button" as const,
    tabIndex: 0,
    "aria-pressed": selected,
    onClick: onOpen,
    onKeyDown: (e: KeyboardEvent) => {
      if (e.target !== e.currentTarget) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onOpen();
      }
    },
    className: cn(
      "cursor-pointer transition-colors hover:bg-secondary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
      selected && "bg-secondary hover:bg-secondary",
      className
    ),
  };
}

const Chevron = () => <ChevronRight size={16} className="shrink-0 text-muted-foreground" aria-hidden="true" />;

/** What an activity entry links to, if anything — decided by the screen. */
export interface ActivityLink {
  open: () => void;
  selected: boolean;
}

function Section({ title, action, className, children }: { title: ReactNode; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">{children}</div>;
}

export function ActivityList({
  entries,
  linkOf,
}: {
  entries: ActivityEntry[];
  /** The object an entry is about; entries without one are plain text. */
  linkOf?: (entry: ActivityEntry) => ActivityLink | null;
}) {
  const { t } = useI18n();
  if (entries.length === 0) return <Empty>{t("No activity yet.")}</Empty>;
  return (
    <div className="-mx-6 divide-y divide-border">
      {entries.map((e) => {
        const link = linkOf?.(e) ?? null;
        const body = (
          <div className="min-w-0 flex-1">
            <Text>{translateActivityAction(e.action, t)}</Text>
            <Text variant="small">
              {[activityDateLabel(e.occurredAt, t), e.actor, e.detail].filter(Boolean).join(" · ")}
            </Text>
          </div>
        );
        return link ? (
          <div key={e.id} {...openableRow(activityRowId(e.id), link.open, link.selected, "flex items-center gap-3 px-6 py-2.5")}>
            {body}
            <Chevron />
          </div>
        ) : (
          <div key={e.id} className="flex px-6 py-2.5">
            {body}
          </div>
        );
      })}
    </div>
  );
}

const CONTRACT_TONE: Record<Contract["status"], "success" | "warning" | "danger" | "neutral"> = {
  Active: "success",
  "Expiring Soon": "warning",
  "Renewal Urgent": "warning",
  "Renewal in Progress": "neutral",
  "Opted Out": "neutral",
};

/* Overview -------------------------------------------------------------------- */

export function OverviewTab({
  tickets,
  activeTicketId,
  onOpenTicket,
  onTicketAction,
  busyTicketId,
  docs,
  contracts,
  activeContractId,
  onOpenContract,
  warnings,
  keyContacts,
  activity,
  activityLink,
  onOpenTab,
}: {
  tickets: Ticket[];
  /** The ticket open in the side panel, shown as the selected row. */
  activeTicketId: string | undefined;
  /** The row itself: opens the ticket's details. */
  onOpenTicket: (t: Ticket) => void;
  /** The row's action button: runs the action, or opens the panel on it when it needs input. */
  onTicketAction: (t: Ticket) => void;
  busyTicketId: string | null;
  docs: SupplierDoc[];
  contracts: Contract[];
  activeContractId: string | undefined;
  onOpenContract: (c: Contract) => void;
  warnings: ProfileWarnings;
  keyContacts: NonNullable<SupplierAssociate["contacts"]>;
  activity: ActivityEntry[];
  activityLink: (entry: ActivityEntry) => ActivityLink | null;
  onOpenTab: (tab: string) => void;
}) {
  const { t } = useI18n();
  const approved = docs.filter((d) => d.status === "valid").length;
  const pending = docs.filter((d) => ["warning-30", "warning-60", "pending-review"].includes(d.status)).length;
  const problems = warnings.declined.length + warnings.expired.length + warnings.missing.length;
  const open = (tab: string) => (
    <Button variant="outline" size="sm" onClick={() => onOpenTab(tab)}>
      {t("Open")}
    </Button>
  );

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Section title={t("Needs attention · {count}", { count: tickets.length })} className="md:col-span-2">
        {tickets.length === 0 ? (
          <Empty>{t("Nothing needs your attention.")}</Empty>
        ) : (
          <div className="-mx-6 divide-y divide-border border-y border-border">
            {tickets.map((ticket) => (
              <TaskRow
                key={ticket.id}
                id={ticketRowId(ticket.id)}
                selected={ticket.id === activeTicketId}
                onClick={() => onOpenTicket(ticket)}
                icon={<CriticalityIcon criticality={ticket.criticality} />}
                title={translateTicketTitle(ticket.title, t)}
                subline={
                  <>
                    {t(criticalityLabel[ticket.criticality])} · {translateAgeLabel(ticket.ageLabel, t)}
                  </>
                }
                action={
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busyTicketId === ticket.id}
                    onClick={(e) => {
                      // The row opens the panel; the button does its own thing.
                      e.stopPropagation();
                      onTicketAction(ticket);
                    }}
                    onKeyDown={(e) => e.stopPropagation()}
                  >
                    {t(ticket.primaryAction)}
                  </Button>
                }
                assignee={<Chevron />}
              />
            ))}
          </div>
        )}
      </Section>

      <Section title={t("Compliance")} action={open("compliance")}>
        <div className="flex flex-wrap gap-5">
          {[
            [approved, t("approved")],
            [pending, t("expiring or in review")],
            [problems, t("declined, expired or missing")],
          ].map(([n, label]) => (
            <div key={label}>
              <Text variant="stat" as="div">{n}</Text>
              <Text variant="small">{label}</Text>
            </div>
          ))}
        </div>
      </Section>

      <Section title={t("Contracts")} action={open("compliance")}>
        {contracts.length === 0 ? (
          <Empty>{t("No contracts yet. Contracts are sent after approval.")}</Empty>
        ) : (
          <div className="-mx-6 divide-y divide-border">
            {contracts.map((c) => (
              <div
                key={c.id}
                {...openableRow(contractRowId(c.id), () => onOpenContract(c), c.id === activeContractId, "flex items-center gap-3 px-6 py-2")}
              >
                <div className="min-w-0 flex-1">
                  <Text variant="label">{c.ref}</Text>
                  <Text variant="small">{t("{type} · until {date}", { type: t(c.type), date: c.endDate })}</Text>
                </div>
                <Badge variant={CONTRACT_TONE[c.status]}>{t(c.status)}</Badge>
                <Chevron />
              </div>
            ))}
          </div>
        )}
      </Section>

      <Section
        title={t("Key contacts")}
        action={
          <Button variant="outline" size="sm" onClick={() => onOpenTab("company")}>
            {t("All contacts")}
          </Button>
        }
      >
        {keyContacts.length === 0 ? (
          <Text className="text-critical-ink">{t("No contact for this branch")}</Text>
        ) : (
          <div className="divide-y divide-border">
            {keyContacts.map((c) => (
              <div key={`${c.name}-${c.area}`} className="py-2 first:pt-0 last:pb-0">
                <div className="flex items-center justify-between gap-2">
                  <Text as="span" variant="label">
                    {c.name} {c.primary && <Badge variant="info">{t("Primary")}</Badge>}
                  </Text>
                  <Text as="span" variant="small">{c.area ? t(c.area) : ""}</Text>
                </div>
                <Text variant="small">{[c.function && t(c.function), c.phone, c.email].filter(Boolean).join(" · ")}</Text>
              </div>
            ))}
          </div>
        )}
      </Section>

      <Section
        title={t("Recent activity")}
        action={
          <Button variant="outline" size="sm" onClick={() => onOpenTab("activity")}>
            {t("All")}
          </Button>
        }
      >
        <ActivityList entries={activity.slice(0, 4)} linkOf={activityLink} />
      </Section>
    </div>
  );
}

/* Company --------------------------------------------------------------------- */

function bankStatus(b: BankAccount, today: string, t: (s: string, v?: Record<string, string | number>) => string) {
  const a = bankApproval(b);
  if (a.status === "Pending") return <Badge variant="warning">{t("Waiting for approval · {given} of {required}", { given: a.given, required: a.required })}</Badge>;
  if (a.status === "Rejected") return <Badge variant="danger">{t("Rejected")}</Badge>;
  if (b.validUntil && b.validUntil < today) return <Badge variant="danger">{t("Expired")}</Badge>;
  return <Badge variant={isValidToday(b, today) ? "success" : "neutral"}>{t("Approved")}</Badge>;
}

export function CompanyTab({
  associate,
  inherited,
  associates,
  branchId,
  today,
  onBranch,
  onRequestUpdate,
}: {
  associate: SupplierAssociate | undefined;
  inherited: Set<InheritableField>;
  associates: SupplierAssociate[];
  branchId: string | undefined;
  today: string;
  onBranch: (id: string) => void;
  onRequestUpdate: () => void;
}) {
  const { t } = useI18n();
  if (!associate) return <Empty>{t("No company data recorded yet.")}</Empty>;
  const a = associate;

  /* A required field that is empty says so; an optional one is left out. */
  const fact = (label: string, value: string | null | undefined, opts: { required?: boolean; field?: InheritableField } = {}): Fact | null => {
    if (!value) return opts.required ? { label, value: t("Missing · required"), tone: "danger" } : null;
    const fromHq = opts.field && inherited.has(opts.field);
    return { label, value: fromHq ? t("{value} · from HQ", { value }) : value, tone: fromHq ? "inherited" : undefined };
  };
  const register = [a.registerNo, a.registerCourt].filter(Boolean).join(" · ") || null;
  const noTaxId = !a.vatId && !a.taxNumber && !register;
  const legal = [
    fact(t("Company name"), a.legalName, { required: true, field: "legalName" }),
    fact(t("Legal form"), a.legalForm, { required: true, field: "legalForm" }),
    fact(t("Industry"), a.industry, { field: "industry" }),
    fact(t("VAT ID"), a.vatId, { field: "vatId" }),
    fact(t("Tax number"), a.taxNumber, { field: "taxNumber" }),
    fact(t("Commercial register"), register, { field: "registerNo" }),
    noTaxId ? { label: t("Tax & register"), value: t("At least one of VAT ID, tax number or register is required"), tone: "danger" as const } : null,
  ].filter((f): f is Fact => f !== null);
  const address = [a.street, [a.postcode, a.city].filter(Boolean).join(" "), a.country].filter(Boolean).join(", ") || null;
  const channels = [
    fact(t("Address"), address, { required: true }),
    fact(t("Phone"), a.phone, { required: true }),
    fact(t("E-mail"), a.email, { required: true, field: "email" }),
    fact(t("Website"), a.website, { field: "website" }),
    fact(t("Correspondence language"), a.correspondenceLanguage ? t(a.correspondenceLanguage) : null, { field: "correspondenceLanguage" }),
  ].filter((f): f is Fact => f !== null);
  const groups = contactsByArea(a.contacts);

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {!a.isHq && (
        <AlertBanner type="neutral" className="md:col-span-2">
          {t("Viewing branch {name}. Grey values are inherited from head office until the branch overrides them.", { name: a.branchName ?? "" })}
        </AlertBanner>
      )}

      <Section
        title={t("Company")}
        action={
          // The profile is the principal's view: the principal asks the supplier
          // to update its own data rather than editing it (LYNK-30, LYNK-32).
          <Button variant="outline" size="sm" onClick={onRequestUpdate}>
            <RefreshCw size={14} aria-hidden="true" />
            {t("Request update")}
          </Button>
        }
      >
        <FactList facts={legal} className="grid-cols-[minmax(120px,38%)_1fr]" />
        <div className="mt-3">
          <Badge variant="neutral">{t("Maintained by supplier")}</Badge>
        </div>
      </Section>

      <Section title={t("Address & company contact")}>
        <FactList facts={channels} className="grid-cols-[minmax(120px,38%)_1fr]" />
        <Text variant="small" className="mt-3">
          {t("Company channels, not a person. Personal contacts are listed below.")}
        </Text>
      </Section>

      <Section title={t("Bank accounts")} className="md:col-span-2">
        {(a.bankAccounts ?? []).length === 0 ? (
          <Text className="text-critical-ink">{t("At least one bank account is required.")}</Text>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Purpose")}</TableHead>
                <TableHead>{t("Account holder")}</TableHead>
                <TableHead>{t("IBAN")}</TableHead>
                <TableHead>{t("Bank")}</TableHead>
                <TableHead>{t("Valid")}</TableHead>
                <TableHead>{t("Status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(a.bankAccounts ?? []).map((b, i) => (
                <TableRow key={`${b.iban}-${b.purpose}-${i}`}>
                  <TableCell>{t(b.purpose)}</TableCell>
                  <TableCell>{b.holder}</TableCell>
                  <TableCell className="font-mono text-xs">{b.iban}</TableCell>
                  <TableCell>{b.bankName ?? "—"}</TableCell>
                  <TableCell>
                    {b.validFrom ? formatProfileDate(b.validFrom) : "—"} – {b.validUntil ? formatProfileDate(b.validUntil) : t("open")}
                  </TableCell>
                  <TableCell>{bankStatus(b, today, t)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {!a.isHq && inherited.has("bankAccounts") && (
          <Text variant="small" className="mt-3">
            {t("Bank accounts are kept at head office and apply to all branches.")}
          </Text>
        )}
      </Section>

      <Section title={t("Contacts · {count}", { count: (a.contacts ?? []).length })} className="md:col-span-2">
        {groups.length === 0 ? (
          <Text className="text-critical-ink">{t("At least one contact is required for this branch.")}</Text>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Name")}</TableHead>
                <TableHead>{t("Function")}</TableHead>
                <TableHead>{t("Phone")}</TableHead>
                <TableHead>{t("E-mail")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {groups.map(([area, people]) => (
                <Fragment key={area}>
                  <TableRow className="bg-muted hover:bg-muted">
                    <TableCell colSpan={4} className="py-1">
                      <Text as="span" variant="eyebrow">{area ? t(area) : t("Other")}</Text>
                    </TableCell>
                  </TableRow>
                  {people.map((c) => (
                    <TableRow key={`${area}-${c.name}`}>
                      <TableCell>
                        {c.name} {c.primary && <Badge variant="info">{t("Primary")}</Badge>}
                      </TableCell>
                      <TableCell>{c.function ? t(c.function) : "—"}</TableCell>
                      <TableCell>
                        {c.phone ?? "—"}
                        {c.extension && ` · ${t("ext. {n}", { n: c.extension })}`}
                        {c.mobile && <Text variant="small">{t("Mobile {n}", { n: c.mobile })}</Text>}
                      </TableCell>
                      <TableCell>{c.email ?? "—"}</TableCell>
                    </TableRow>
                  ))}
                </Fragment>
              ))}
            </TableBody>
          </Table>
        )}
      </Section>

      {associates.length > 1 && (
        <Section title={t("Branches · {count}", { count: associates.length })} className="md:col-span-2">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Branch")}</TableHead>
                <TableHead>{t("Address")}</TableHead>
                <TableHead>{t("Phone")}</TableHead>
                <TableHead>{t("Onboarding")}</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {associates.map((b) => (
                <TableRow key={b.id}>
                  <TableCell>
                    {b.branchName} {b.isHq && <Badge variant="neutral">{t("HQ")}</Badge>}
                  </TableCell>
                  <TableCell>{[b.street, [b.postcode, b.city].filter(Boolean).join(" ")].filter(Boolean).join(", ")}</TableCell>
                  <TableCell>{b.phone ?? "—"}</TableCell>
                  <TableCell>
                    {b.onboardingStatus ? (
                      <Badge variant={b.onboardingStatus === "Completed" ? "success" : "warning"}>{t(b.onboardingStatus)}</Badge>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {b.id === branchId ? (
                      <Badge variant="neutral">{t("Viewing")}</Badge>
                    ) : (
                      <Button variant="outline" size="xs" onClick={() => onBranch(b.id)}>
                        {t("Open")}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Section>
      )}
    </div>
  );
}

/* Services -------------------------------------------------------------------- */

export function ServicesTab({ services, regions }: { services: AssociateService[]; regions: SupplierAssociate["regions"] }) {
  const { t } = useI18n();
  const regionLines = (regions ?? []).map((r) => [r.state, r.district, r.zipCodes].filter(Boolean).join(" · "));
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Section title={t("Services in the {principal} marketplace", { principal: PRINCIPAL_SHORT })} className="md:col-span-2">
        {services.length === 0 ? (
          <Text className="text-critical-ink">{t("At least one service is required.")}</Text>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Category")}</TableHead>
                <TableHead>{t("Service")}</TableHead>
                <TableHead>{t("Pricing")}</TableHead>
                <TableHead>{t("Price")}</TableHead>
                <TableHead>{t("Available")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {services.map((s, i) => (
                <TableRow key={`${s.service}-${i}`}>
                  <TableCell>{s.category ? t(s.category) : "—"}</TableCell>
                  <TableCell>{t(s.service)}</TableCell>
                  <TableCell>{s.pricingType ? t(s.pricingType) : "—"}</TableCell>
                  <TableCell>{s.price != null ? `${s.price} €${s.unit ? ` / ${t(s.unit)}` : ""}` : "—"}</TableCell>
                  <TableCell>{s.available ? t("Yes") : t("No")}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Section>
      <Section title={t("Coverage")}>
        <FactList
          className="grid-cols-[minmax(120px,38%)_1fr]"
          facts={[
            regionLines.length > 0
              ? { label: t("Servicing regions"), value: regionLines.join("; ") }
              : { label: t("Servicing regions"), value: t("Missing · required"), tone: "danger" },
          ]}
        />
      </Section>
    </div>
  );
}

/* Compliance ------------------------------------------------------------------ */

export function ComplianceTab({
  docs,
  missing,
  contracts,
  onPreview,
  activeDocId,
  onOpenDoc,
  activeContractId,
  onOpenContract,
}: {
  docs: SupplierDoc[];
  missing: string[];
  contracts: Contract[];
  onPreview: (doc: SupplierDoc) => void;
  activeDocId: string | undefined;
  onOpenDoc: (doc: SupplierDoc) => void;
  activeContractId: string | undefined;
  onOpenContract: (c: Contract) => void;
}) {
  const { t } = useI18n();
  return (
    <div className="grid gap-4">
      <Section title={t("Required documents · {principal} requirements", { principal: PRINCIPAL_SHORT })}>
        {docs.length === 0 && missing.length === 0 ? (
          <Empty>{t("No documents on file.")}</Empty>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Document")}</TableHead>
                <TableHead>{t("Category")}</TableHead>
                <TableHead>{t("Valid until")}</TableHead>
                <TableHead>{t("Status")}</TableHead>
                <TableHead className="w-8" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {docs.map((d) => {
                const meta = docStatusMeta(d.status);
                return (
                  <TableRow key={d.id} {...openableRow(docRowId(d.id), () => onOpenDoc(d), d.id === activeDocId)}>
                    <TableCell>
                      {d.fileUrl ? (
                        <Button
                          variant="link"
                          size="xs"
                          className="h-auto p-0"
                          // Opens the file itself; the row opens the document's panel.
                          onClick={(e) => {
                            e.stopPropagation();
                            onPreview(d);
                          }}
                          onKeyDown={(e) => e.stopPropagation()}
                        >
                          <FileText size={14} /> {t(d.documentName)}
                        </Button>
                      ) : (
                        t(d.documentName)
                      )}
                    </TableCell>
                    <TableCell>{d.documentCategory ? t(d.documentCategory) : "—"}</TableCell>
                    <TableCell>{d.expiryDate || "—"}</TableCell>
                    <TableCell>
                      <Badge variant={meta.variant}>{t(meta.label)}</Badge>
                    </TableCell>
                    <TableCell>
                      <Chevron />
                    </TableCell>
                  </TableRow>
                );
              })}
              {missing.map((name) => (
                <TableRow key={`missing-${name}`}>
                  <TableCell>{t(name)}</TableCell>
                  <TableCell>—</TableCell>
                  <TableCell>—</TableCell>
                  <TableCell>
                    <Badge variant={docStatusMeta(undefined).variant}>{t(docStatusMeta(undefined).label)}</Badge>
                  </TableCell>
                  <TableCell />
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Section>

      <Section title={t("Contracts & single price agreements")}>
        {contracts.length === 0 ? (
          <Empty>{t("No contracts yet.")}</Empty>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Number")}</TableHead>
                <TableHead>{t("Type")}</TableHead>
                <TableHead>{t("Valid until")}</TableHead>
                <TableHead>{t("Status")}</TableHead>
                <TableHead className="w-8" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {contracts.map((c) => (
                <TableRow key={c.id} {...openableRow(contractRowId(c.id), () => onOpenContract(c), c.id === activeContractId)}>
                  <TableCell>{c.ref}</TableCell>
                  <TableCell>{t(c.type)}</TableCell>
                  <TableCell>{c.endDate}</TableCell>
                  <TableCell>
                    <Badge variant={CONTRACT_TONE[c.status]}>{t(c.status)}</Badge>
                  </TableCell>
                  <TableCell>
                    <Chevron />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Section>
    </div>
  );
}

/* Internal -------------------------------------------------------------------- */

export function InternalTab({ relation }: { relation: SupplierRelation | null }) {
  const { t } = useI18n();
  if (!relation) return <Empty>{t("No relation with this supplier yet.")}</Empty>;
  const supplierLevel = relation.status === "Blocked" || relation.status === "Inactive";
  const classification = [
    relation.segmentation ? { label: t("Segmentation"), value: relation.segmentation } : null,
    { label: t("Premium"), value: relation.premium ? t("Yes") : t("No") },
  ].filter((f): f is Fact => f !== null);

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <AlertBanner type="neutral" icon={false} className="md:col-span-2">
        <span className="flex items-center gap-2">
          <Lock size={14} aria-hidden="true" />
          {t("Only visible to {principal}. Never shown to the supplier or to other principals.", { principal: PRINCIPAL_COMPANY })}
        </span>
      </AlertBanner>

      <Section title={t("Group companies · {count}", { count: relation.groupCompanies.length })} className="md:col-span-2">
        {relation.groupCompanies.length === 0 ? (
          <Empty>{t("Group companies are set up when the prospect is approved.")}</Empty>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Group company")}</TableHead>
                <TableHead>{t("ERP")}</TableHead>
                <TableHead>{t("Role")}</TableHead>
                <TableHead>{t("Creditor no.")}</TableHead>
                <TableHead>{t("Debtor no.")}</TableHead>
                <TableHead>{t("Status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {relation.groupCompanies.map((g) => (
                <TableRow key={g.name}>
                  <TableCell>{g.name}</TableCell>
                  <TableCell>{g.erpSystem ?? "—"}</TableCell>
                  <TableCell>{g.role ? t(g.role) : "—"}</TableCell>
                  <TableCell>{g.creditorNo ?? "—"}</TableCell>
                  <TableCell>{g.debtorNo ?? "—"}</TableCell>
                  <TableCell>
                    {supplierLevel ? (
                      <Badge variant={relation.status === "Blocked" ? "danger" : "neutral"}>
                        {t("{status} · supplier level", { status: t(relation.status) })}
                      </Badge>
                    ) : (
                      <>
                        <Badge variant={g.status === "Active" ? "success" : g.status === "Blocked" ? "danger" : "neutral"}>{t(g.status)}</Badge>
                        {g.status !== "Active" && (
                          <Text variant="small" className="mt-1">
                            {[g.statusReason, g.since && t("since {date}", { date: formatProfileDate(g.since) })].filter(Boolean).join(" · ")}
                          </Text>
                        )}
                      </>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Section>

      <Section title={t("Classification")}>
        <FactList facts={classification} className="grid-cols-[minmax(120px,38%)_1fr]" />
      </Section>

      <Section title={t("Internal notes")}>
        {relation.internalNote ? <Text>{relation.internalNote}</Text> : <Empty>{t("No notes.")}</Empty>}
      </Section>
    </div>
  );
}

/* Activity -------------------------------------------------------------------- */

const FILTERS: [ActivityKind | "all", string][] = [
  ["all", "All"],
  ["status", "Status"],
  ["document", "Documents"],
  ["data", "Data changes"],
];

export function ActivityTab({
  entries,
  linkOf,
}: {
  entries: ActivityEntry[];
  linkOf: (entry: ActivityEntry) => ActivityLink | null;
}) {
  const { t } = useI18n();
  const [filter, setFilter] = useState<ActivityKind | "all">("all");
  const shown = entries.filter((e) => filter === "all" || e.kind === filter);
  return (
    <Card>
      <CardContent>
        <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label={t("Filter activity")}>
          {FILTERS.map(([key, label]) => (
            <Button
              key={key}
              size="sm"
              variant={filter === key ? "default" : "outline"}
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
            >
              {t(label)}
            </Button>
          ))}
        </div>
        <ActivityList entries={shown} linkOf={linkOf} />
      </CardContent>
    </Card>
  );
}
