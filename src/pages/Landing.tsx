import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { DEFAULT_PORTAL_ACCOUNT, PORTAL_ACCOUNTS, type PortalAccount } from "@/lib/portal-accounts";
import { TENANT, TENANTS, URBAN_HABITAT_ID, switchTenant } from "@/lib/principal";
import { useI18n } from "@/lib/i18n-context";
import { LanguageToggle } from "@/components/yarowa/language-toggle";
import { ClickableCard, ClickableCardTrigger } from "@/components/yarowa/clickable-card";
import { Heading, Text } from "@/shared/ui/typography";

// The logo tile shows the initial of the product name: a brand mark, not translatable text.
const BRAND_INITIAL = "Lynk".charAt(0);

export type LandingRole = "pm" | "supplier" | "prospect";

export interface LandingProps {
  /** For the supplier role, the portal account picked under "Sign in as". */
  onSelectRole: (role: LandingRole, account?: PortalAccount) => void;
}

interface RoleCard {
  id: LandingRole;
  name: string;
  pill: string;
  description: string;
  cta: string;
  icon: string;
}

const ROLES: RoleCard[] = [
  {
    id: "pm",
    name: "Sabine Müller",
    pill: "Procurement Manager",
    description:
      "Dashboard, compliance monitoring, contract management, data governance, qualification, reporting.",
    cta: "Open Procurement Dashboard",
    icon: "👩‍💼",
  },
  {
    id: "supplier",
    name: "Martin Weber",
    pill: "Supplier · EuroBau Components",
    description:
      "Manage compliance documents, request sensitive data changes, view performance ratings and score history.",
    cta: "Open Supplier Account",
    icon: "🏭",
  },
  {
    id: "prospect",
    name: "Mehmet Yilmaz",
    pill: "Prospect · Yilmaz Elektrotechnik",
    description:
      "New supplier invited to the platform. Complete profile, upload compliance documents, go through onboarding.",
    cta: "Open Onboarding Portal",
    icon: "🔧",
  },
];

export function Landing({ onSelectRole }: LandingProps) {
  const { t } = useI18n();
  const [account, setAccount] = useState<PortalAccount>(DEFAULT_PORTAL_ACCOUNT);
  const [tenantId, setTenantId] = useState(TENANT.id);
  const tenant = TENANTS[tenantId];

  /* The portal and onboarding always run as Urban Habitat's demo; the PM runs as
     the picked principal. A different tenant reloads the app, which then opens
     the role it was heading for. */
  function open(role: LandingRole) {
    const target = role === "pm" ? tenantId : URBAN_HABITAT_ID;
    if (switchTenant(target, { role, accountId: role === "supplier" ? account.supplierId : undefined })) return;
    onSelectRole(role, role === "supplier" ? account : undefined);
  }
  return (
    <div className="relative min-h-screen bg-background flex flex-col items-center justify-center p-6">
      <div className="absolute top-5 right-5">
        <LanguageToggle />
      </div>
      {/* Header */}
      <div className="text-center mb-10">
        <div className="flex items-center justify-center gap-2.5 mb-6">
          <div className="w-9 h-9 rounded-lg bg-primary flex items-center justify-center text-primary-foreground font-bold">
            {BRAND_INITIAL}
          </div>
          <Heading level={1} as="span">Lynk</Heading>
        </div>
        <Heading level={1} className="tracking-tight">{t("Supplier Management Platform")}</Heading>
        <p className="text-muted-foreground mt-3">{t("Three distinct user experiences within the same workflow.")}</p>
        <p className="text-muted-foreground">{t("Choose a role to explore.")}</p>
      </div>

      {/* Role cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 max-w-5xl w-full">
        {ROLES.map((role) => {
          const supplier = role.id === "supplier";
          return (
            <div key={role.id} className="grid content-start gap-3">
              <ClickableCard className="gap-0 p-6 transition-all hover:bg-card hover:border-foreground/20 hover:shadow-md">
                {/* Icon */}
                <div className="w-11 h-11 rounded-lg flex items-center justify-center text-xl mb-4 bg-secondary-brand">
                  {role.icon}
                </div>

                {/* Name */}
                <ClickableCardTrigger onClick={() => open(role.id)}>
                  <Heading level={2} as="span">
                    {supplier ? account.person : role.id === "pm" ? tenant.manager : role.name}
                  </Heading>
                </ClickableCardTrigger>

                {/* Role pill */}
                <Badge variant="secondary" className="mt-2">
                  {supplier
                    ? t("Supplier · {company}", { company: account.company })
                    : role.id === "pm"
                      ? t("Procurement Manager · {company}", { company: tenant.short })
                      : t(role.pill)}
                </Badge>

                {/* Description */}
                <p className="text-sm leading-relaxed mt-4 text-muted-foreground">{t(role.description)}</p>

                {/* CTA */}
                <Text variant="label" as="span" className="inline-flex items-center gap-1.5 mt-6 text-primary">
                  {t(role.cta)}
                  <ArrowRight className="w-4 h-4" />
                </Text>
              </ClickableCard>

              {/* Outside the card: its stretched hit area would cover a control inside it. */}
              {role.id === "pm" && (
                <div className="grid gap-1.5 px-1">
                  <Label htmlFor="pm-principal">{t("Principal")}</Label>
                  <NativeSelect id="pm-principal" className="w-full" value={tenantId} onChange={(e) => setTenantId(e.target.value)}>
                    {Object.values(TENANTS).map((x) => (
                      <NativeSelectOption key={x.id} value={x.id}>
                        {x.company}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </div>
              )}
              {supplier && (
                <div className="grid gap-1.5 px-1">
                  <Label htmlFor="portal-account">{t("Sign in as")}</Label>
                  <NativeSelect
                    id="portal-account"
                    className="w-full"
                    value={account.supplierId}
                    onChange={(e) =>
                      setAccount(PORTAL_ACCOUNTS.find((a) => a.supplierId === e.target.value) ?? DEFAULT_PORTAL_ACCOUNT)
                    }
                  >
                    {PORTAL_ACCOUNTS.map((a) => (
                      <NativeSelectOption key={a.supplierId} value={a.supplierId}>
                        {a.note ? `${a.company} (${t(a.note)})` : a.company}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer note */}
      <p className="text-xs text-muted-foreground text-center mt-8 max-w-2xl">
        {t("In production these would be separate authenticated sessions. This demo simulates all three.")}
      </p>
    </div>
  );
}
