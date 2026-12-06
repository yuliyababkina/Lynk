import { Fragment, useState } from "react";
import { AlertTriangle, ArrowLeft, Ban, Building2, ChevronDown, ChevronUp, Lock, MessageSquare, MoreHorizontal, PauseCircle, Pin, RefreshCw, Unlock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AssigneePicker } from "@/components/yarowa/assignee-picker";
import { useI18n } from "@/lib/i18n-context";
import { translateAgeLabel } from "@/lib/ticket-i18n";
import { formatProfileDate } from "@/lib/profile-i18n";
import { PRINCIPAL_SHORT } from "@/lib/principal";
import { cn } from "@/lib/utils";
import type { IssueTarget, Orderability, ProfileIssue } from "@/lib/supplier-profile";
import type { Supplier, SupplierAssociate, SupplierNote, SupplierRelation, User } from "@/types";
import { Heading, Text } from "@/shared/ui/typography";
import type { ProfileDialogKind } from "./profile-dialogs";
import { ContactPopover } from "./profile-contact";

const DOT: Record<Orderability["kind"], string> = {
  orderable: "bg-success",
  partial: "bg-warning",
  blocked: "bg-critical",
  inactive: "bg-low",
  prospect: "bg-low",
};

export function ProfileHeader({
  supplier,
  hq,
  associates,
  branchId,
  onBranch,
  relation,
  order,
  issues,
  pinned,
  contactAssociate,
  users,
  currentUser,
  unread,
  onBack,
  onChat,
  onDialog,
  onAssignOwner,
  onOpenTab,
  onGroupDialog,
}: {
  supplier: Supplier;
  hq: SupplierAssociate | undefined;
  associates: SupplierAssociate[];
  branchId: string | undefined;
  onBranch: (id: string) => void;
  relation: SupplierRelation | null;
  order: Orderability | null;
  /** The header issue line, each item linking to its tab. */
  issues: ProfileIssue[];
  /** Pinned notes, newest first; the first is shown, the rest as "+n more". */
  pinned: SupplierNote[];
  /** The branch in view, head office values filled in — for the Contact popover. */
  contactAssociate: SupplierAssociate | undefined;
  users: User[];
  currentUser: User;
  unread: number;
  onBack: () => void;
  onChat: () => void;
  onDialog: (kind: ProfileDialogKind) => void;
  onAssignOwner: (userId: string | null) => void;
  onOpenTab: (tab: IssueTarget | "activity") => void;
  /** Block or unblock one group company. */
  onGroupDialog: (kind: "blockco" | "unblockco", company: string) => void;
}) {
  const { t } = useI18n();
  const prospect = relation?.stage === "prospect";
  const blocked = relation?.status === "Blocked";
  const automatic = blocked && relation?.statusChangedBy === "System";
  const owner = users.find((u) => u.id === relation?.ownerUserId) ?? null;
  const [showGroups, setShowGroups] = useState(false);
  const groups = relation?.groupCompanies ?? [];

  const issueText = (i: ProfileIssue) => {
    switch (i.kind) {
      case "documents":
        return i.count === 1 ? t("1 document needs review") : t("{count} documents need review", { count: i.count });
      case "contract":
        return t("Contract {ref} expires {date}", { ref: i.contract.ref, date: i.contract.endDate });
      case "no-payout":
        return t("No approved payout account valid today");
      case "bank-pending":
        return t("New bank account waiting for approval");
    }
  };

  return (
    <>
      <Button
        variant="ghost"
        onClick={onBack}
        className="mb-3 flex h-auto justify-start gap-1 border-0 p-0 font-normal whitespace-normal text-muted-foreground hover:bg-transparent hover:text-foreground dark:hover:bg-transparent"
      >
        <ArrowLeft size={14} className="size-3.5" /> {t("Suppliers Overview")} <span className="mx-1">/</span>{" "}
        <span className="text-foreground">{supplier.name}</span>
      </Button>

      <Card className="gap-0 p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-secondary">
              <Building2 size={20} className="text-muted-foreground" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Heading level={1}>{supplier.name}</Heading>
                {prospect && <Badge variant="info">{t("Prospect")}</Badge>}
              </div>
              <Text variant="small" className="mt-0.5">
                {[hq?.legalForm, hq?.industry].filter(Boolean).join(" · ")}
                {(hq?.legalForm || hq?.industry) && " · "}
                {t("Last active {when}", { when: translateAgeLabel(supplier.lastActive, t) })}
              </Text>
              {associates.length > 1 && (
                <div className="mt-2 flex items-center gap-2">
                  <Text as="span" variant="small">
                    {t("Branch")}
                  </Text>
                  <NativeSelect
                    size="sm"
                    aria-label={t("Branch")}
                    value={branchId}
                    onChange={(e) => onBranch(e.target.value)}
                  >
                    {associates.map((a) => (
                      <NativeSelectOption key={a.id} value={a.id}>
                        {a.isHq ? t("{name} (HQ)", { name: a.branchName ?? "" }) : a.branchName}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant={unread > 0 ? "default" : "outline"} onClick={onChat}>
              <MessageSquare size={14} /> {t("Chat")}
              {unread > 0 && (
                <Badge variant="count-critical" className="ml-1">
                  {unread}
                </Badge>
              )}
            </Button>
            <ContactPopover companyName={supplier.name} associate={contactAssociate} onAllContacts={() => onOpenTab("company")} />
            {relation && !prospect && blocked && (
              <Button
                variant="outline"
                disabled={automatic}
                title={automatic ? t("Lifts automatically when a valid document is approved") : undefined}
                onClick={() => onDialog("unblock")}
              >
                <Unlock size={14} /> {t("Unblock")}
              </Button>
            )}
            {relation && !prospect && !blocked && (
              <Button variant="destructive" onClick={() => onDialog("block")}>
                <Ban size={14} /> {t("Block…")}
              </Button>
            )}
            {relation && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label={t("More actions")}>
                    <MoreHorizontal size={16} />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {!prospect && !blocked && relation.status !== "Inactive" && (
                    <DropdownMenuItem onSelect={() => onDialog("inactive")}>
                      <PauseCircle size={14} /> {t("Set inactive for a period…")}
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem onSelect={() => onDialog("request")}>
                    <RefreshCw size={14} /> {t("Request data update…")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>

        {order && (
          <div className="mt-4 grid gap-1 border-t border-border pt-3.5" aria-live="polite">
            <div className="flex items-center gap-2">
              <span className={cn("size-2 shrink-0 rounded-full", DOT[order.kind])} aria-hidden="true" />
              <Heading level={3} as="div">
                <OrderHead order={order} />
              </Heading>
              {groups.length > 1 && (
                <Button
                  variant="ghost"
                  size="xs"
                  aria-expanded={showGroups}
                  aria-controls="profile-group-companies"
                  onClick={() => setShowGroups((v) => !v)}
                >
                  {showGroups ? t("Hide group companies") : t("Show group companies")}
                  {showGroups ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </Button>
              )}
            </div>
            <OrderReasons order={order} onOpenCompliance={() => onOpenTab("compliance")} onReactivate={() => onDialog("reactivate")} />
            {issues.length > 0 && (
              <Text variant="small" className="flex items-start gap-1.5 pl-4 text-warning-ink">
                <AlertTriangle size={14} className="mt-px shrink-0" aria-hidden="true" />
                <span>
                  {issues.map((i, n) => (
                    <Fragment key={i.kind === "contract" ? i.contract.id : i.kind}>
                      {n > 0 && " · "}
                      <Button
                        variant="link"
                        className="h-auto p-0 text-[length:inherit] font-normal text-inherit underline decoration-current/40 underline-offset-2 hover:decoration-current"
                        onClick={() => onOpenTab(i.target)}
                      >
                        {issueText(i)}
                      </Button>
                    </Fragment>
                  ))}
                </span>
              </Text>
            )}
            {showGroups && relation && (
              <GroupCompanies relation={relation} onGroupDialog={onGroupDialog} />
            )}
          </div>
        )}

        {relation && (
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-lg bg-muted px-3 py-2 text-sm">
            <Badge variant="outline" className="text-muted-foreground">
              <Lock size={12} /> {t("Internal · {principal}", { principal: PRINCIPAL_SHORT })}
            </Badge>
            <span>
              <span className="text-muted-foreground">{t("Role")}</span> {relation.role ? t(relation.role) : "—"}
            </span>
            <span>
              <span className="text-muted-foreground">{t("Business partner no.")}</span>{" "}
              {relation.businessPartnerNo ?? (prospect ? t("— assigned on approval") : "—")}
            </span>
            <span className="flex items-center gap-1">
              <span className="text-muted-foreground">{t("Supplier owner")}</span>
              <AssigneePicker
                variant="field"
                align="start"
                assignee={owner}
                currentUser={currentUser}
                users={users}
                onChange={onAssignOwner}
                emptyLabel={t("Assign owner")}
              />
            </span>
            {supplier.rating != null && (
              <span>
                <span className="text-muted-foreground">{t("Performance")}</span> {supplier.rating}/100
              </span>
            )}
          </div>
        )}

        {pinned.length > 0 && (
          <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-border px-3 py-2">
            <Pin size={14} className="mt-0.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <Text variant="small" className="text-foreground">
              {pinned[0].body}{" "}
              <span className="text-muted-foreground">
                {t("— {author}, {date}", { author: pinned[0].authorName, date: formatProfileDate(pinned[0].createdAt) })}
              </span>
              {pinned.length > 1 && (
                <Button variant="ghost" size="xs" className="ml-1" onClick={() => onOpenTab("activity")}>
                  {t("+{count} more", { count: pinned.length - 1 })}
                </Button>
              )}
            </Text>
          </div>
        )}
      </Card>
    </>
  );
}

/**
 * Status per group company, opened from the verdict line. Block/Unblock per
 * row; while the whole relation is blocked or inactive, every row says so and
 * offers nothing (the supplier-level status wins).
 */
function GroupCompanies({
  relation,
  onGroupDialog,
}: {
  relation: SupplierRelation;
  onGroupDialog: (kind: "blockco" | "unblockco", company: string) => void;
}) {
  const { t } = useI18n();
  const supplierLevel = relation.status === "Blocked" || relation.status === "Inactive";
  return (
    <div id="profile-group-companies" className="mt-2 pl-4">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("Group company")}</TableHead>
            <TableHead>{t("Role")}</TableHead>
            <TableHead>{t("Status")}</TableHead>
            <TableHead className="w-0" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {relation.groupCompanies.map((g) => (
            <TableRow key={g.name}>
              <TableCell className="whitespace-normal">{g.name}</TableCell>
              <TableCell>{g.role ? t(g.role) : "—"}</TableCell>
              <TableCell className="whitespace-normal">
                {supplierLevel ? (
                  <Badge variant={relation.status === "Blocked" ? "danger" : "neutral"}>
                    {t("{status} · supplier level", { status: t(relation.status) })}
                  </Badge>
                ) : (
                  <>
                    <Badge variant={g.status === "Active" ? "success" : g.status === "Blocked" ? "danger" : "neutral"}>
                      {t(g.status)}
                    </Badge>
                    {g.status !== "Active" && (
                      <Text variant="small" className="mt-1">
                        {[g.statusReason, g.since && t("since {date}", { date: formatProfileDate(g.since) })].filter(Boolean).join(" · ")}
                      </Text>
                    )}
                  </>
                )}
              </TableCell>
              <TableCell className="text-right">
                {!supplierLevel &&
                  (g.status === "Blocked" ? (
                    <Button variant="outline" size="xs" onClick={() => onGroupDialog("unblockco", g.name)}>
                      <Unlock size={12} /> {t("Unblock")}
                    </Button>
                  ) : g.status === "Active" ? (
                    <Button variant="destructive" size="xs" onClick={() => onGroupDialog("blockco", g.name)}>
                      <Ban size={12} /> {t("Block")}
                    </Button>
                  ) : null)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function OrderHead({ order }: { order: Orderability }) {
  const { t } = useI18n();
  switch (order.kind) {
    case "orderable":
      return <>{order.total > 1 ? t("Orderable — all {count} group companies", { count: order.total }) : t("Orderable")}</>;
    case "partial":
      return <>{t("Orderable for {count} of {total} group companies", { count: order.orderable, total: order.total })}</>;
    case "blocked":
      return <>{t("Not orderable — blocked")}</>;
    case "inactive":
      return <>{t("Not orderable until {date} — inactive", { date: formatProfileDate(order.until) })}</>;
    case "prospect":
      return <>{t("Not orderable yet — onboarding step {step} of {total}", { step: order.step, total: order.total })}</>;
  }
}

function OrderReasons({
  order,
  onOpenCompliance,
  onReactivate,
}: {
  order: Orderability;
  onOpenCompliance: () => void;
  onReactivate: () => void;
}) {
  const { t } = useI18n();
  if (order.kind === "partial") {
    return (
      <>
        {order.blocked.map((g) => (
          <Text key={g.name} variant="small" className="pl-4 text-critical-ink">
            {[g.name.replace(/ GmbH$/, ""), t(g.status), g.statusReason, g.since && t("since {date}", { date: formatProfileDate(g.since) })]
              .filter(Boolean)
              .join(" · ")}
          </Text>
        ))}
      </>
    );
  }
  if (order.kind === "blocked") {
    return (
      <>
        {order.reason && (
          <Text variant="small" className="pl-4 text-critical-ink">
            {order.reason}
          </Text>
        )}
        <div className="flex flex-wrap items-center gap-2 pl-4">
          <Text as="span" variant="small">
            {order.automatic
              ? t("Automatic block · since {date} · lifts automatically when a valid document is approved", {
                  date: formatProfileDate(order.since),
                })
              : t("Blocked by {name} · since {date}", { name: order.by ?? "—", date: formatProfileDate(order.since) })}
          </Text>
          {order.automatic && (
            <Button variant="outline" size="xs" onClick={onOpenCompliance}>
              {t("Open documents")}
            </Button>
          )}
        </div>
      </>
    );
  }
  if (order.kind === "inactive") {
    return (
      <div className="flex flex-wrap items-center gap-2 pl-4">
        <Text as="span" variant="small">
          {[order.reason, order.by && t("set by {name}", { name: order.by }), t("reactivates automatically on {date}", { date: formatProfileDate(order.until) })]
            .filter(Boolean)
            .join(" · ")}
        </Text>
        <Button variant="outline" size="xs" onClick={onReactivate}>
          {t("Reactivate now")}
        </Button>
      </div>
    );
  }
  if (order.kind === "prospect") {
    return (
      <Text variant="small" className="pl-4">
        {t("Current step: {label}", { label: t(order.label) })}
      </Text>
    );
  }
  return null;
}
