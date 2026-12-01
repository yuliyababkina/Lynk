import { Building2, MapPin, Wallet, Lock, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RequestedUpdatePanel } from "@/components/yarowa/requested-update-panel";
import { WizardFooter } from "@/components/yarowa/wizard-footer";
import { useI18n } from "@/lib/i18n-context";
import { useLynkData } from "@/lib/lynk-data-context";
import { resolveCompanyDetails, type CompanyDetails } from "@/lib/company-details";
import { getPortalProfile } from "./portal-data";
import { Heading } from "@/shared/ui/typography";

export interface PortalCompanyDetailsProps {
  supplierId: string;
  /** The company record (head-office associate). Read from the data context when omitted. */
  company?: CompanyDetails;
}

/**
 * Read-only by default — the page still presents the profile as a record rather
 * than a form. `readOnly={false}` turns the same field into an editable input so
 * the activity panel can reuse it without a second visual language.
 *
 * The label is translated here rather than at each call site, so every surface
 * that reuses this field — this page and the activity panel — gets it.
 */
export function Field({
  label,
  value,
  mono,
  readOnly = true,
  placeholder,
  onChange,
}: {
  label: string;
  value: string;
  mono?: boolean;
  readOnly?: boolean;
  placeholder?: string;
  onChange?: (value: string) => void;
}) {
  const { t } = useI18n();
  return (
    <div className="space-y-1">
      <Label className="text-xs text-muted-foreground">{t(label)}</Label>
      <Input
        readOnly={readOnly}
        value={value}
        placeholder={placeholder && t(placeholder)}
        onChange={onChange && ((e) => onChange(e.target.value))}
        className={cn("h-10 border-border bg-background", mono && "font-mono")}
      />
    </div>
  );
}

function SectionCard({
  icon: Icon,
  title,
  action,
  children,
}: {
  icon: typeof Building2;
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  return (
    <Card className="border border-border ring-0 shadow-none [--card-spacing:1.25rem] px-(--card-spacing) gap-0">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Icon className="w-4 h-4 text-primary" />
          <Heading level={3} as="h2">{t(title)}</Heading>
        </div>
        {action}
      </div>
      {children}
    </Card>
  );
}

export function PortalCompanyDetails({ supplierId, company: live }: PortalCompanyDetailsProps) {
  const { t } = useI18n();
  const { suppliers, hqAssociateFor } = useLynkData();
  const { requestedUpdates } = getPortalProfile(supplierId);
  const company =
    live ?? resolveCompanyDetails(hqAssociateFor(supplierId), suppliers.find((s) => s.id === supplierId));
  const { address, payment } = company;
  const activeUpdate = requestedUpdates[0];

  return (
    <div className="flex flex-col lg:flex-row min-h-full">
      {/* Company details form */}
      <section className="flex-1 min-w-0 p-6 space-y-6">
        <div>
          <Heading level={1}>{t("Company Details")}</Heading>
          <p className="text-muted-foreground mt-1">
            {t("Legal profile, registered address, and payment data shared with principals.")}
          </p>
        </div>

        <SectionCard
          icon={Building2}
          title={t("Company Details")}
          action={
            <Badge variant="secondary">
              <Lock className="w-3 h-3" />
              {t("Read only")}
            </Badge>
          }
        >
          <div className="space-y-4">
            <Field label={t("Legal Name")} value={company.legalName} />
            <div className="grid grid-cols-2 gap-4">
              <Field label={t("VAT ID")} value={company.vatId} />
              <Field label={t("Registration No.")} value={company.registrationNo} />
            </div>
            <Field label={t("Website")} value={company.website} />
          </div>
        </SectionCard>

        {/* Associate selector */}
        <Button variant="ghost" className="h-auto px-2 py-1 gap-2">
          {t("Associate: {name}", { name: company.associate })}
          <ChevronDown className="w-4 h-4 text-muted-foreground" />
        </Button>

        <SectionCard icon={MapPin} title={t("Registered Address")}>
          <div className="space-y-4">
            <Field label={t("Street")} value={address.street} />
            <div className="grid grid-cols-2 gap-4">
              <Field label={t("City")} value={address.city} />
              <Field label={t("Postcode")} value={address.postcode} />
            </div>
            <Field label={t("Country")} value={address.country} />
          </div>
        </SectionCard>

        <SectionCard icon={Building2} title={t("Primary Contact")}>
          <div className="space-y-4">
            <Field label={t("Contact person")} value={company.contact.name || "—"} />
            <div className="grid grid-cols-2 gap-4">
              <Field label={t("Contact email")} value={company.contact.email || "—"} />
              <Field label={t("Contact phone")} value={company.contact.phone || "—"} />
            </div>
          </div>
        </SectionCard>

        <SectionCard
          icon={Wallet}
          title={t("Payment Data")}
          action={
            <Badge variant="critical-outline">
              <Lock className="w-3 h-3" />
              {t("Sensitive")}
            </Badge>
          }
        >
          <div className="space-y-4">
            <Field label={t("IBAN")} value={payment.iban} mono />
            <Field label={t("Bank Name")} value={payment.bankName} />
            <Field label={t("BIC / SWIFT")} value={payment.bic} mono />
          </div>
        </SectionCard>

        <WizardFooter>
          <Button variant="default">{t("Update My Details →")}</Button>
        </WizardFooter>
      </section>

      {/* Requested updates rail */}
      {activeUpdate && (
        <aside className="lg:w-[440px] shrink-0 p-6 border-t lg:border-t-0 lg:border-l border-border bg-card">
          <RequestedUpdatePanel update={activeUpdate} />
        </aside>
      )}
    </div>
  );
}
