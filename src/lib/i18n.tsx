import { useCallback, useEffect, useState, type ReactNode } from "react";
import { I18nContext } from "@/lib/i18n-context";

/*
 * Lightweight UI-chrome i18n for the EN/DE language switcher.
 *
 * Keys ARE the English source strings, so `t("Dashboard")` returns "Dashboard"
 * in English and the German override when set. Anything without a German entry
 * falls back to its English source automatically — the spec's required
 * behaviour. This is a chrome-only switch: supplier/document content (catalogues,
 * uploaded files, free-text) is left as authored.
 */
export type Lang = "en" | "de";

// German overrides, keyed by the English source string.
const DE: Record<string, string> = {
  // Brand / header chrome
  "Procurement Platform": "Beschaffungsplattform",
  "Supplier Portal": "Lieferantenportal",
  Switch: "Wechseln",
  "Roles board": "Rollenübersicht",

  // PM sidebar nav
  Dashboard: "Dashboard",
  Suppliers: "Lieferanten",
  "Data Governance": "Datenverwaltung",
  Onboarding: "Onboarding",
  Compliance: "Compliance",
  Contracts: "Verträge",
  Reporting: "Berichte",
  "Service Catalogue": "Leistungskatalog",
  "Invite Supplier": "Lieferant einladen",
  "Procurement Manager": "Einkaufsleiterin",

  // PM view labels (breadcrumb)
  "Suppliers Overview": "Lieferantenübersicht",
  "Supplier Profile": "Lieferantenprofil",
  "Compliance Monitoring": "Compliance-Überwachung",
  "Contract Management": "Vertragsverwaltung",

  // Supplier portal view labels
  Overview: "Übersicht",
  Principals: "Auftraggeber",
  Documents: "Dokumente",
  "Requested Updates": "Angeforderte Änderungen",
  "Price Agreements": "Preisvereinbarungen",
  "Company Details": "Firmendaten",

  // Onboarding wizard stepper
  "Company info": "Firmendaten",
  "Principal Docs": "Auftraggeber-Dokumente",
  Complete: "Abgeschlossen",

  // ── Chat ────────────────────────────────────────────────────────────────
  Chat: "Chat",
  Conversation: "Unterhaltung",
  Messages: "Nachrichten",
  "Write a message": "Nachricht schreiben",
  "Write a message…": "Nachricht schreiben…",
  Send: "Senden",
  "No messages yet. Start the conversation below.":
    "Noch keine Nachrichten. Beginnen Sie die Unterhaltung unten.",
  "Open document": "Dokument öffnen",
  "Open request": "Anfrage öffnen",
  "Open application": "Bewerbung öffnen",
  "Remove link": "Verknüpfung entfernen",
  Yesterday: "Gestern",
  inactive: "inaktiv",
  "New message from {sender}: {body}": "Neue Nachricht von {sender}: {body}",
  "{count} unread": "{count} ungelesen",
  "{count} new messages": "{count} neue Nachrichten",
  "No new messages": "Keine neuen Nachrichten",
  "Notifications": "Benachrichtigungen",
  "Message {company}": "{company} eine Nachricht senden",
  "This application was not approved, so the conversation is closed. It stays here for your records.":
    "Diese Bewerbung wurde nicht genehmigt, daher ist die Unterhaltung geschlossen. Sie bleibt für Ihre Unterlagen erhalten.",
  "This relationship is inactive, so the conversation is closed. It stays here for your records.":
    "Diese Geschäftsbeziehung ist inaktiv, daher ist die Unterhaltung geschlossen. Sie bleibt für Ihre Unterlagen erhalten.",
  "Chat with {principal}": "Chat mit {principal}",
  "Your conversation with {company}": "Ihre Unterhaltung mit {company}",

  // Machine-translation marker (free-form content)
  "Machine translated": "Maschinell übersetzt",
  "Machine translated — not the author's original wording.":
    "Maschinell übersetzt — nicht der Originalwortlaut des Verfassers.",
  "Terms & Conditions": "Allgemeine Geschäftsbedingungen",
  "Please read these before entering your company data.":
    "Bitte lesen Sie diese, bevor Sie Ihre Firmendaten eingeben.",

  // ── Structured / reference data (backend-owned string set) ──────────────
  // Ticket criticality (badges use the raw lowercase value from the data)
  critical: "kritisch",
  high: "hoch",
  medium: "mittel",
  low: "niedrig",
  Critical: "Kritisch",
  High: "Hoch",
  Medium: "Mittel",
  Low: "Niedrig",
  // Ticket categories / filters
  "All tickets": "Alle Tickets",
  "Document compliance": "Dokumenten-Compliance",
  "Data governance": "Datenverwaltung",
  "Service agreements": "Leistungsvereinbarungen",
  "Task Queue": "Aufgabenliste",
  "Sorted by criticality. Click a ticket to open it.":
    "Nach Kritikalität sortiert. Klicken Sie auf ein Ticket, um es zu öffnen.",
  // Compliance document statuses
  Valid: "Gültig",
  "60-Day Warning": "60-Tage-Warnung",
  "30-Day Auto-Notify": "30-Tage-Benachrichtigung",
  "Pending Review": "Prüfung ausstehend",
  "Rejected — Resubmit": "Abgelehnt — erneut einreichen",
  Blocked: "Gesperrt",
  // Compliance tab filters
  All: "Alle",
  "Action Required": "Handlung erforderlich",
  Warnings: "Warnungen",
  Compliant: "Konform",
  // Entity / stage labels
  Prospect: "Interessent",
  Supplier: "Lieferant",
  "Service Provider": "Dienstleister",

  // ── Ticket titles (templated backend strings — see lib/ticket-i18n) ─────
  "{subject} — rejected, resubmission pending": "{subject} — abgelehnt, erneute Einreichung ausstehend",
  "{subject} — {days} days to expiry": "{subject} — {days} Tage bis zum Ablauf",
  "{subject} — expired {days} days ago": "{subject} — vor {days} Tagen abgelaufen",
  "{subject} — expiring in {days} days": "{subject} — läuft in {days} Tagen ab",
  "{subject} — renewal awaiting review": "{subject} — Verlängerung wartet auf Prüfung",
  "{subject} — 30-day auto-notification sent": "{subject} — 30-Tage-Benachrichtigung gesendet",
  "{subject} — renewal in progress": "{subject} — Verlängerung in Bearbeitung",
  "Invitation stale — {days} days without response": "Einladung veraltet — {days} Tage ohne Antwort",
  "Invitation sent — 1 day without response": "Einladung gesendet — 1 Tag ohne Antwort",
  "Invitation sent — {days} days without response": "Einladung gesendet — {days} Tage ohne Antwort",
  "Profile completeness {pct}% — below {target}% target":
    "Profilvollständigkeit {pct}% — unter Zielwert {target}%",
  "Profile completeness {pct}% — below {target}% preferred":
    "Profilvollständigkeit {pct}% — unter empfohlenen {target}%",
  "IBAN change request — awaiting second-eye approval": "IBAN-Änderungsantrag — wartet auf Zweitprüfung",
  "IBAN change request — awaiting first-eye endorsement": "IBAN-Änderungsantrag — wartet auf Erstprüfung",
  "Service Catalogue entry — draft, not yet approved":
    "Leistungskatalog-Eintrag — Entwurf, noch nicht genehmigt",

  // Relative age labels
  "{days} days ago": "vor {days} Tagen",
  "1 day ago": "vor 1 Tag",
  Today: "Heute",

  // Ticket actions
  Review: "Prüfen",
  Escalate: "Eskalieren",
  Renew: "Verlängern",
  Remind: "Erinnern",
  Update: "Aktualisieren",
  Upload: "Hochladen",
  Approve: "Genehmigen",
  Request: "Anfordern",

  // Ticket workflow statuses
  "To do": "Offen",
  "In progress": "In Bearbeitung",
  Resolved: "Erledigt",

  // Ticket drawer
  ENTITY: "ENTITÄT",
  TYPE: "TYP",
  OPENED: "GEÖFFNET",
  "What needs attention": "Was Aufmerksamkeit erfordert",
  "Renewal contract sent for signature": "Verlängerungsvertrag zur Unterschrift gesendet",
  "The renewal decision was due on {date}. Review the contract and decide before it ends on {end}.":
    "Die Verlängerungsentscheidung war am {date} fällig. Prüfen Sie den Vertrag und entscheiden Sie vor dem Ende am {end}.",
  "Open in {view}": "In {view} öffnen",
  "Expires {date}": "Läuft ab am {date}",

  // ── Contract Management page ────────────────────────────────────────────
  "Framework contracts, renewal deadlines, and full history. No contract lapses without a decision.":
    "Rahmenverträge, Verlängerungsfristen und vollständige Historie. Kein Vertrag läuft ohne Entscheidung aus.",
  "{count} contract require immediate action": "{count} Vertrag erfordert sofortiges Handeln",
  "The renewal deadline has passed or is within 30 days. Initiate renewal or opt-out now to avoid a lapsed contract.":
    "Die Verlängerungsfrist ist abgelaufen oder liegt innerhalb von 30 Tagen. Verlängern Sie jetzt oder treten Sie zurück, um einen ausgelaufenen Vertrag zu vermeiden.",
  "Renewal Urgent": "Verlängerung dringend",
  "Expiring (90d)": "Läuft ab (90 T)",
  Active: "Aktiv",
  "Renewal in Progress": "Verlängerung läuft",
  "Expiring Soon": "Läuft bald ab",
  "Opted Out": "Abgelehnt",
  Urgent: "Dringend",
  Expiring: "Läuft ab",
  Closed: "Geschlossen",
  "SUPPLIER / CONTRACT": "LIEFERANT / VERTRAG",
  "ANNUAL VALUE": "JAHRESWERT",
  "END DATE": "ENDDATUM",
  "TIME LEFT": "RESTZEIT",
  Framework: "Rahmenvertrag",
  "Master Supply": "Rahmenliefervertrag",
  "Service Agreement": "Dienstleistungsvertrag",
  "€{value} per year": "{value} € pro Jahr",
  "Renewal by {date} · {notice} notice req.": "Verlängerung bis {date} · {notice} Kündigungsfrist",

  // ── Reporting page ──────────────────────────────────────────────────────
  "Supplier Performance Report": "Lieferantenleistungsbericht",
  "KPIs, compliance rates, and supplier ratings. Filter before generating for management or audit use.":
    "KPIs, Compliance-Quoten und Lieferantenbewertungen. Filtern Sie vor der Erstellung für Management- oder Prüfzwecke.",
  "Generate Report": "Bericht erstellen",
  "Last 12 months": "Letzte 12 Monate",
  "Compliance Rate": "Compliance-Quote",
  "Avg Supplier Score": "Durchschn. Lieferanten-Score",
  "Active Suppliers": "Aktive Lieferanten",
  "At Risk": "Gefährdet",
  "Critical Flags": "Kritische Kennzeichen",
  "Prospects Pending": "Offene Interessenten",
  "-5pp vs prior period": "-5 PP gegenüber Vorperiode",
  "-1 pts vs prior period": "-1 Pkt. gegenüber Vorperiode",
  "+2 onboarded this period": "+2 in dieser Periode onboardet",
  "red or warning compliance": "rote oder Warn-Compliance",
  "require immediate action": "erfordern sofortiges Handeln",
  "awaiting onboarding completion": "warten auf Abschluss des Onboardings",
  "Compliance Rate & Avg Score Trend": "Trend Compliance-Quote & Durchschn. Score",
  "Across all suppliers · {period}": "Über alle Lieferanten · {period}",
  "Score Distribution": "Score-Verteilung",
  "Active suppliers by score band": "Aktive Lieferanten nach Score-Band",
  "Compliance Rate by Trade": "Compliance-Quote nach Gewerk",
  "Percentage of suppliers with no critical flags":
    "Anteil der Lieferanten ohne kritische Kennzeichen",
  "Network Composition": "Netzwerkzusammensetzung",
  "Contacts by lifecycle stage": "Kontakte nach Lebenszyklusphase",
  Consulting: "Beratung",
  "{count} Prospects": "{count} Interessenten",
  "{count} Suppliers": "{count} Lieferanten",
  "{count} total network contacts": "{count} Netzwerkkontakte insgesamt",

  // ── Service Catalogue page ──────────────────────────────────────────────
  "Service catalogues": "Leistungskataloge",
  "Catalog {number} {trade}": "Katalog {number} {trade}",
  "Price lists per Region and Trade, shared with suppliers for confirmation.":
    "Preislisten pro Region und Gewerk, zur Bestätigung an Lieferanten geteilt.",
  "Upload XLS file": "XLS-Datei hochladen",
  "All regions": "Alle Regionen",
  "All types": "Alle Typen",
  "All statuses": "Alle Status",
  Upcoming: "Bevorstehend",
  Draft: "Entwurf",
  "Not shared yet": "Noch nicht geteilt",
  "{confirmed}/{total} Suppliers Confirmed": "{confirmed}/{total} Lieferanten bestätigt",
  "{count} Suppliers to confirm": "{count} Lieferanten müssen bestätigen",

  // ── Send contract & service catalogues (prospect review) ────────────────
  "Next: Send Contract and Service catalogs": "Weiter: Vertrag und Leistungskataloge senden",
  "Reject application": "Bewerbung ablehnen",
  "Send request": "Anfrage senden",
  Cancel: "Abbrechen",
  // Paper labels on the mock documents
  Certificate: "Zertifikat",
  "Renewal — valid from {date}": "Verlängerung — gültig ab {date}",
  "Reference no.": "Referenznr.",
  Coverage: "Deckungssumme",
  "Authorised signature": "Autorisierte Unterschrift",
  Renewed: "Verlängert",
  "Issuing authority": "Ausstellende Stelle",
  "Valid until {date}": "Gültig bis {date}",
  "Valid until": "Gültig bis",
  "No file uploaded for this document.": "Für dieses Dokument wurde keine Datei hochgeladen.",
  "What should the supplier update? (shared with the supplier)":
    "Was soll der Lieferant aktualisieren? (wird dem Lieferanten mitgeteilt)",
  "Why is this document being declined? (shared with the supplier)":
    "Warum wird dieses Dokument abgelehnt? (wird dem Lieferanten mitgeteilt)",
  "Send Contract & Service Catalogs": "Vertrag & Leistungskataloge senden",
  "Send Contract": "Vertrag senden",
  "Choose what to send {company} for signature. The case moves to awaiting signature once sent.":
    "Wählen Sie, was {company} zur Unterzeichnung gesendet wird. Der Fall wechselt nach dem Senden in den Status „wartet auf Unterschrift“.",
  "Contract template": "Vertragsvorlage",
  // ("Service catalogues" is already defined with the catalogue page.)
  "Select the price lists that apply to this supplier's work orders.":
    "Wählen Sie die Preislisten, die für die Aufträge dieses Lieferanten gelten.",
  "Select at least one service catalogue.": "Wählen Sie mindestens einen Leistungskatalog.",
  "Send contracts": "Verträge senden",
  "An email with a signing link goes to {email}.":
    "Eine E-Mail mit Signatur-Link geht an {email}.",
  "Awaiting supplier signature": "Wartet auf Unterschrift des Lieferanten",
  "Contract Sent (Pending Signature)": "Vertrag gesendet (Unterschrift ausstehend)",

  // ── Master Data Governance page ─────────────────────────────────────────
  "Master Data Governance": "Stammdatenverwaltung",
  "Sensitive data changes require four-eyes approval before taking effect. Every change is logged to the immutable audit trail.":
    "Änderungen sensibler Daten erfordern eine Vier-Augen-Genehmigung, bevor sie wirksam werden. Jede Änderung wird im unveränderlichen Audit-Trail protokolliert.",
  "{count} critical payment data change awaiting review":
    "{count} kritische Zahlungsdatenänderung wartet auf Prüfung",
  "IBAN and banking changes carry the highest fraud risk. Review carefully and verify with the supplier directly before endorsing.":
    "IBAN- und Bankänderungen bergen das höchste Betrugsrisiko. Prüfen Sie sorgfältig und bestätigen Sie direkt beim Lieferanten, bevor Sie freigeben.",
  "All Requests": "Alle Anträge",
  "Awaiting Review": "Wartet auf Prüfung",
  Endorsed: "Freigegeben",
  "Endorsed — Awaiting 2nd Approval": "Freigegeben — wartet auf 2. Genehmigung",
  Rejected: "Abgelehnt",
  "Payment Data": "Zahlungsdaten",
  "Contact Data": "Kontaktdaten",
  "Requested by {who} · {when}": "Beantragt von {who} · {when}",
  "SUPPLIER'S STATED REASON": "VOM LIEFERANTEN ANGEGEBENER GRUND",
  "{count} FIELDS CHANGING": "{count} FELDER ÄNDERN SICH",
  Before: "Vorher",
  After: "Nachher",
  Sensitive: "Sensibel",
  "Four-eyes approval progress": "Fortschritt der Vier-Augen-Genehmigung",
  "1. First Review": "1. Erstprüfung",
  "2. Final Approval": "2. Endgültige Genehmigung",
  "Reject Change": "Änderung ablehnen",
  "Endorse — First Review": "Freigeben — Erstprüfung",
  "Bank Name": "Name der Bank",

  // ── Onboarding page ─────────────────────────────────────────────────────
  "Prospect invitations that are stale or incomplete. Follow up to keep your pipeline moving.":
    "Einladungen an Interessenten, die veraltet oder unvollständig sind. Bleiben Sie dran, um Ihre Pipeline in Bewegung zu halten.",
  "Open Invitations": "Offene Einladungen",
  Application: "Bewerbung",
  INVITATION: "EINLADUNG",
  "COMPANY INFO": "FIRMENDATEN",
  DOCUMENTS: "DOKUMENTE",
  CONTRACT: "VERTRAG",
  "PRICE AGREEMENTS": "PREISVEREINBARUNGEN",
  "LAST CHANGE": "LETZTE ÄNDERUNG",
  Sent: "Gesendet",
  Added: "Hinzugefügt",
  Uploaded: "Hochgeladen",
  // ("Opened" and "Signed" are already defined above.)
  "Row actions": "Zeilenaktionen",
  "Open full review": "Vollständige Prüfung öffnen",
  "Send reminder": "Erinnerung senden",
  "Revoke Invitation": "Einladung widerrufen",
  "Delete prospect": "Interessent löschen",
  "Invitation revoked": "Einladung widerrufen",
  "Keep invitation": "Einladung behalten",
  // ("Draft" is already defined with the Service Catalogue statuses.)
  "Revoke the invitation for {company}?": "Einladung für {company} widerrufen?",
  "The existing link stops working immediately, so the prospect can no longer open their onboarding. The case stays here as a draft and you can send a new invitation later.":
    "Der bestehende Link funktioniert sofort nicht mehr, der Interessent kann sein Onboarding nicht mehr öffnen. Der Fall bleibt als Entwurf erhalten, und Sie können später eine neue Einladung senden.",
  "No live invitation to remind about": "Keine aktive Einladung für eine Erinnerung",
  "Send a new invitation instead.": "Senden Sie stattdessen eine neue Einladung.",
  "Reminder sent": "Erinnerung gesendet",
  "Could not send the reminder": "Erinnerung konnte nicht gesendet werden",
  "High Priority": "Hohe Priorität",
  Stale: "Veraltet",
  Pending: "Ausstehend",
  Opened: "Geöffnet",
  "Invitation accepted": "Einladung angenommen",
  "In Review": "In Prüfung",
  METRIC: "KENNZAHL",
  "{days}d no response": "{days} T keine Antwort",
  "Submitted — awaiting review": "Eingereicht — wartet auf Prüfung",
  "Activated in Lynk": "In Lynk aktiviert",
  "Changes requested — awaiting resubmission": "Änderungen angefordert — wartet auf erneute Einreichung",
  "{count} cases": "{count} Fälle",
  "Send Reminder": "Erinnerung senden",

  // ── Suppliers Overview page ─────────────────────────────────────────────
  "All contacts — Prospects and Suppliers.": "Alle Kontakte — Interessenten und Lieferanten.",
  "Search...": "Suchen…",
  COMPANY: "UNTERNEHMEN",
  STAGE: "PHASE",
  // WO = work order. Product names in the list (SAP, Planon, …) stay as-is.
  "WO MANAGEMENT SYSTEM": "AUFTRAGSVERWALTUNGSSYSTEM",
  "None / manual": "Keines / manuell",
  Unknown: "Unbekannt",
  Other: "Sonstiges",
  TRADE: "GEWERK",
  REGION: "REGION",
  TICKETS: "TICKETS",
  COMPLIANCE: "COMPLIANCE",
  RATING: "BEWERTUNG",
  "{count} ticket": "{count} Ticket",
  "{count} tickets": "{count} Tickets",
  // Trades (reference data)
  Plumbing: "Sanitärinstallation",
  "Heating & Plumbing": "Heizung & Sanitär",
  Drywall: "Trockenbau",
  "Building Components": "Bauteile",
  HVAC: "Heizung/Klima",
  Landscaping: "Garten- und Landschaftsbau",
  Renovation: "Renovierung",
  Carpentry: "Zimmerei",
  "Cleaning Services": "Reinigungsdienste",
  "Security Services": "Sicherheitsdienste",
  Roofing: "Dachdeckerei",
  Sanitary: "Sanitär",
  Piping: "Rohrleitungsbau",
  Painting: "Malerarbeiten",
  Electrical: "Elektrotechnik",
  // Regions (reference data)
  Bavaria: "Bayern",
  Hesse: "Hessen",
  "All Germany": "Ganz Deutschland",

  // ── Compliance Monitoring page ──────────────────────────────────────────
  "Continuous document expiry monitoring. Warnings at 60 days, auto-notification at 30 days, auto-block on expiry.":
    "Kontinuierliche Überwachung des Dokumentenablaufs. Warnungen bei 60 Tagen, automatische Benachrichtigung bei 30 Tagen, automatische Sperrung bei Ablauf.",
  "{count} supplier blocked from work orders": "{count} Lieferant von Aufträgen gesperrt",
  "Document expiry passed without renewal. Review any uploaded renewals to reactivate.":
    "Dokument ist ohne Verlängerung abgelaufen. Prüfen Sie hochgeladene Verlängerungen zur Reaktivierung.",
  // ("Action Required" is already defined above with the compliance tab filters.)
  "60-Day Warnings": "60-Tage-Warnungen",
  "Blocked Suppliers": "Gesperrte Lieferanten",
  "Fully Compliant": "Vollständig konform",
  "DOCUMENT / SUPPLIER": "DOKUMENT / LIEFERANT",
  CATEGORY: "KATEGORIE",
  EXPIRY: "ABLAUF",
  STATUS: "STATUS",
  "{days}d remaining": "{days} T verbleibend",
  "Expired {days}d ago": "Vor {days} T abgelaufen",
  "Upload awaiting review": "Upload wartet auf Prüfung",
  // Document categories + supplier trades (reference data)
  Insurance: "Versicherung",
  Certification: "Zertifizierung",
  Licence: "Lizenz",
  Manufacturing: "Fertigung",
  Construction: "Bau",
  Logistics: "Logistik",
  "IT Services": "IT-Dienstleistungen",
  Electronics: "Elektronik",
  // Lifecycle legend
  "Expired → Blocked": "Abgelaufen → Gesperrt",
  "Upload → Review": "Upload → Prüfung",
  "Accept → Reactivated": "Annahme → Reaktiviert",

  // Landing / roles board
  "Supplier Management Platform": "Lieferantenmanagement-Plattform",
  "Three distinct user experiences within the same workflow.":
    "Drei unterschiedliche Nutzererlebnisse im selben Workflow.",
  "Choose a role to explore.": "Wählen Sie eine Rolle zum Erkunden.",
  "Open Procurement Dashboard": "Einkaufs-Dashboard öffnen",
  "Open Supplier Account": "Lieferantenkonto öffnen",
  "Open Onboarding Portal": "Onboarding-Portal öffnen",
  "In production these would be separate authenticated sessions. This demo simulates all three.":
    "In der Produktion wären dies getrennte authentifizierte Sitzungen. Diese Demo simuliert alle drei.",
  "Supplier · EuroBau Components": "Lieferant · EuroBau Components",
  "Prospect · Yilmaz Elektrotechnik": "Interessent · Yilmaz Elektrotechnik",
  "Dashboard, compliance monitoring, contract management, data governance, qualification, reporting.":
    "Dashboard, Compliance-Überwachung, Vertragsverwaltung, Datenverwaltung, Qualifizierung, Berichte.",
  "Manage compliance documents, request sensitive data changes, view performance ratings and score history.":
    "Compliance-Dokumente verwalten, Änderungen sensibler Daten beantragen, Leistungsbewertungen und Score-Verlauf einsehen.",
  "New supplier invited to the platform. Complete profile, upload compliance documents, go through onboarding.":
    "Neuer Lieferant zur Plattform eingeladen. Profil vervollständigen, Compliance-Dokumente hochladen, Onboarding durchlaufen.",

  // ── Prospect onboarding — welcome / consent ─────────────────────────────
  "Welcome, {name}": "Willkommen, {name}",
  "You've been invited to extend your existing supplier relationship to a new Principal — {principal}. Your existing data has been pre-filled. Please review, confirm, and upload any missing documents.":
    "Sie wurden eingeladen, Ihre bestehende Lieferantenbeziehung auf einen neuen Auftraggeber auszuweiten — {principal}. Ihre vorhandenen Daten wurden vorausgefüllt. Bitte prüfen, bestätigen und fehlende Dokumente hochladen.",
  "I have read and agree to the Terms & Conditions and the {privacy}, and I am authorised to accept them for {company}.":
    "Ich habe die Allgemeinen Geschäftsbedingungen und die {privacy} gelesen und stimme ihnen zu, und ich bin berechtigt, diese für {company} zu akzeptieren.",
  "Privacy Policy": "Datenschutzerklärung",
  "Recording your acceptance…": "Ihre Zustimmung wird gespeichert…",
  "Accepted — version {version}": "Akzeptiert — Version {version}",
  "Accept the Terms & Conditions to continue.":
    "Akzeptieren Sie die Allgemeinen Geschäftsbedingungen, um fortzufahren.",
  "This link is private and expires in 72 hours. Your data is protected under GDPR. Only authorised procurement staff at {principal} can access your profile.":
    "Dieser Link ist privat und läuft in 72 Stunden ab. Ihre Daten sind gemäß DSGVO geschützt. Nur autorisierte Einkaufsmitarbeiter von {principal} können auf Ihr Profil zugreifen.",
  "Review & Confirm My Details": "Meine Daten prüfen & bestätigen",
  "Update & Resubmit My Details": "Meine Daten aktualisieren & erneut einreichen",
  "Changes requested by procurement": "Änderungen vom Einkauf angefordert",
  "Please update your details/documents and resubmit.":
    "Bitte aktualisieren Sie Ihre Daten/Dokumente und reichen Sie sie erneut ein.",
  "Application not approved": "Bewerbung nicht genehmigt",

  // ── Prospect onboarding — company details ───────────────────────────────
  // ("Company Details" is already defined above under the portal view labels.)
  "Registered Address": "Eingetragene Adresse",
  "Legal Name": "Firmenname",
  "VAT ID": "USt-IdNr.",
  "Registration No.": "Handelsregister-Nr.",
  Website: "Webseite",
  Street: "Straße",
  City: "Stadt",
  Postcode: "Postleitzahl",
  Country: "Land",
  "Submit My Details": "Meine Daten einreichen",
  Continue: "Weiter",
  Back: "Zurück",
  Approved: "Genehmigt",
  "Approved by procurement": "Vom Einkauf genehmigt",
  "{principal} has verified your company details — no changes needed here.":
    "{principal} hat Ihre Firmendaten geprüft — hier sind keine Änderungen erforderlich.",

  // ── Prospect onboarding — documents ─────────────────────────────────────
  // Document review statuses + browser chrome
  Declined: "Abgelehnt",
  "Pending review": "Prüfung ausstehend",
  "Pending update": "Aktualisierung ausstehend",
  "Pending review {n}/{total}": "Prüfung ausstehend {n}/{total}",
  "Pending update {n}/{total}": "Aktualisierung ausstehend {n}/{total}",
  "Approved {n}/{total}": "Freigegeben {n}/{total}",
  Missing: "Fehlt",
  "Document type": "Dokumententyp",
  "Issued by": "Ausgestellt von",
  Validity: "Gültigkeit",
  // Standard compliance document names (finite, backend-owned reference set)
  "Certificate of Incorporation": "Handelsregisterauszug",
  "VAT Registration Certificate": "USt-Registrierungsbescheinigung",
  "Public Liability Insurance": "Betriebshaftpflichtversicherung",
  "Bank Confirmation Letter": "Bankbestätigungsschreiben",
  "Trade Licence": "Gewerbeschein",
  "ISO 9001 Certificate": "ISO-9001-Zertifikat",
  "ISO 45001 Certificate": "ISO-45001-Zertifikat",
  "Cyber Liability Insurance": "Cyber-Haftpflichtversicherung",
  "Environmental Permit": "Umweltgenehmigung",
  "Conflict Minerals Declaration": "Konfliktmineralien-Erklärung",
  "Standard Compliance Documents": "Standard-Compliance-Dokumente",
  "These documents are required for all suppliers on the Lynk platform.":
    "Diese Dokumente sind für alle Lieferanten auf der Lynk-Plattform erforderlich.",
  "Documents already on file are shown as verified — only upload what's missing.":
    "Bereits hinterlegte Dokumente werden als verifiziert angezeigt — laden Sie nur Fehlendes hoch.",
  "Submit for Review": "Zur Prüfung einreichen",
  "Upload the required documents (Public Liability Insurance, Trade Licence) to continue.":
    "Laden Sie die erforderlichen Dokumente (Betriebshaftpflichtversicherung, Gewerbeschein) hoch, um fortzufahren.",

  // ── Prospect onboarding — contracts ─────────────────────────────────────
  "{principal} has verified your details and documents.":
    "{principal} hat Ihre Daten und Dokumente geprüft.",
  "Review & sign your contracts": "Ihre Verträge prüfen & unterzeichnen",
  "{principal} has sent the documents below — the main agreement and the price catalogues that apply to your work orders. Review each carefully and sign all of them to activate your supplier account.":
    "{principal} hat die untenstehenden Dokumente gesendet — den Hauptvertrag und die Preiskataloge, die für Ihre Aufträge gelten. Prüfen Sie jedes sorgfältig und unterzeichnen Sie alle, um Ihr Lieferantenkonto zu aktivieren.",
  Contract: "Vertrag",
  "Pricing catalogue": "Preiskatalog",
  Signed: "Unterzeichnet",
  "{signed} of {total} signed": "{signed} von {total} unterzeichnet",
  "I have read and agree to this agreement, and I am authorised to sign on behalf of my company.":
    "Ich habe diesen Vertrag gelesen und stimme ihm zu, und ich bin berechtigt, im Namen meines Unternehmens zu unterzeichnen.",
  "I have read and agree to this pricing catalogue, and I am authorised to sign on behalf of my company.":
    "Ich habe diesen Preiskatalog gelesen und stimme ihm zu, und ich bin berechtigt, im Namen meines Unternehmens zu unterzeichnen.",
  "Sign as {name}": "Unterzeichnen als {name}",
  "Signed by {name}": "Unterzeichnet von {name}",
  "Activate supplier account": "Lieferantenkonto aktivieren",
  "You're now a supplier 🎉": "Sie sind jetzt Lieferant 🎉",
  "Contracts signed. {company} is active for {principal} and can now receive work orders. Manage your documents, contracts and details anytime from your supplier portal.":
    "Verträge unterzeichnet. {company} ist für {principal} aktiv und kann nun Aufträge erhalten. Verwalten Sie Ihre Dokumente, Verträge und Daten jederzeit über Ihr Lieferantenportal.",

  // ── Supplier portal ─────────────────────────────────────────────────────
  // The view labels this portal's nav and breadcrumb use are already defined
  // above; what follows is the page chrome inside them.
  "Expand menu": "Menü ausklappen",
  "Collapse menu": "Menü einklappen",
  Close: "Schließen",
  You: "Sie",

  // Overview
  "Good morning, {name}": "Guten Morgen, {name}",
  "Here's the current status of your supplier account with Lynk.":
    "Hier ist der aktuelle Stand Ihres Lieferantenkontos bei Lynk.",
  "Nothing here right now.": "Hier ist derzeit nichts.",
  "You're all caught up": "Sie sind auf dem aktuellen Stand",
  "Open Requests": "Offene Anfragen",
  "Compliance by principal": "Compliance nach Auftraggeber",
  "1 expiring soon": "1 läuft bald ab",
  "1 pending review": "1 wartet auf Prüfung",
  "data change requests": "Datenänderungsanträge",
  "onboarding task": "Onboarding-Aufgabe",
  "Pending Approval": "Warten auf Freigabe",
  "Upload Document": "Dokument hochladen",
  "Renew expiring documents": "Ablaufende Dokumente erneuern",
  "Request Data Change": "Datenänderung beantragen",
  "IBAN, address updates": "IBAN- und Adressänderungen",

  // Activity items (prototype fixtures — a real build sends these translated)
  "Complete company profile": "Firmenprofil vervollständigen",
  "Framework Contract": "Rahmenvertrag",
  "Master Supply Agreement": "Rahmenliefervertrag",
  "IBAN change request": "IBAN-Änderungsantrag",
  "Profile completeness 61%": "Profilvollständigkeit 61 %",
  "expired 8 days ago": "vor 8 Tagen abgelaufen",
  "expiring in 30 days": "läuft in 30 Tagen ab",
  "12 days to expiry": "12 Tage bis zum Ablauf",
  "below 65% threshold": "unter dem Schwellenwert von 65 %",
  "3 required fields missing": "3 Pflichtfelder fehlen",
  "not yet uploaded": "noch nicht hochgeladen",
  "awaiting principal review": "wartet auf Prüfung durch den Auftraggeber",
  "awaiting first-eye endorsement": "wartet auf Erstprüfung",
  // ("1 day ago" and "Today" are already defined with the relative age labels.)
  "2 days ago": "vor 2 Tagen",
  "3 days ago": "vor 3 Tagen",
  "5 days ago": "vor 5 Tagen",
  "8 days ago": "vor 8 Tagen",
  "Today, 09:14": "Heute, 09:14",
  "Today, {time}": "Heute, {time}",
  "Yesterday, 14:02": "Gestern, 14:02",

  // Documents
  "Compliance files shared with your principals, with expiry status and actions.":
    "Compliance-Dokumente, die Sie mit Ihren Auftraggebern teilen — mit Ablaufstatus und Aktionen.",
  "Upload document": "Dokument hochladen",
  "Uploading…": "Wird hochgeladen…",
  "All Documents": "Alle Dokumente",
  "No documents yet — upload your first PDF above.":
    "Noch keine Dokumente — laden Sie oben Ihr erstes PDF hoch.",

  // Company details
  "Legal profile, registered address, and payment data shared with principals.":
    "Rechtliche Angaben, eingetragene Adresse und Zahlungsdaten, die mit Auftraggebern geteilt werden.",
  "Read only": "Nur lesen",
  "Associate: {name}": "Niederlassung: {name}",
  "Update My Details →": "Meine Daten aktualisieren →",
  // Field labels come in as props (see portal-fields.ts), so they never appear
  // as a literal t("…") — the rest of this profile's labels are defined above.
  "Primary Contact": "Hauptansprechpartner",
  "Contact person": "Ansprechpartner",
  "Contact email": "E-Mail des Ansprechpartners",
  "Contact phone": "Telefon des Ansprechpartners",

  // Requested updates
  "Review principal requests, update company data, and confirm changes.":
    "Anfragen der Auftraggeber prüfen, Firmendaten aktualisieren und Änderungen bestätigen.",
  "No pending updates": "Keine offenen Anfragen",
  "All information your principals need is up to date.":
    "Alle Angaben, die Ihre Auftraggeber benötigen, sind aktuell.",
  "Action required": "Handlung erforderlich",
  "Review & update my details →": "Meine Daten prüfen & aktualisieren →",
  "Nothing has changed — confirm current details":
    "Nichts hat sich geändert — aktuelle Daten bestätigen",
  "Requested by 30 Jun 2026": "Angefordert bis 30. Juni 2026",
  "Requested by 22 Jul 2026": "Angefordert bis 22. Juli 2026",
  "Requested by 25 Jul 2026": "Angefordert bis 25. Juli 2026",

  // Price agreements
  "Rate cards and framework pricing agreed with your principals.":
    "Preislisten und Rahmenkonditionen, die mit Ihren Auftraggebern vereinbart wurden.",
  "No price agreements yet": "Noch keine Preisvereinbarungen",
  "When a principal shares a rate card or framework agreement with you, it will appear here for review.":
    "Sobald ein Auftraggeber eine Preisliste oder einen Rahmenvertrag mit Ihnen teilt, erscheint sie hier zur Prüfung.",

  // Principals
  "My Principals": "Meine Auftraggeber",
  "Companies you work with or are onboarding with":
    "Unternehmen, mit denen Sie zusammenarbeiten oder im Onboarding sind",
  "Changes Requested": "Änderungen angefordert",

  // Portal onboarding placeholder
  "Onboarding Coming Soon": "Onboarding folgt in Kürze",
  "The onboarding wizard for prospect relationships will be built here.":
    "Der Onboarding-Assistent für Interessenten-Beziehungen entsteht hier.",

  // ── Invite Supplier wizard ──────────────────────────────────────────────
  // ("Invite Supplier" itself is defined above with the PM sidebar nav.)
  "Send an onboarding invitation to a new supplier":
    "Senden Sie eine Onboarding-Einladung an einen neuen Lieferanten",
  "Search the platform or invite a new supplier by email":
    "Durchsuchen Sie die Plattform oder laden Sie einen neuen Lieferanten per E-Mail ein",
  // Stepper ("Review" is already defined with the ticket actions)
  Contact: "Kontakt",
  Details: "Angaben",
  Settings: "Einstellungen",
  // Contact step
  "Who are you inviting?": "Wen möchten Sie einladen?",
  "Company name": "Firmenname",
  "Search or enter company name…": "Firmenname suchen oder eingeben…",
  "Full name": "Vollständiger Name",
  "Email address": "E-Mail-Adresse",
  // Platform match card
  "{company} is already on Lynk": "{company} ist bereits auf Lynk",
  "{company} is already connected": "{company} ist bereits verbunden",
  "This supplier has a verified profile. Sending a connection request will notify their account manager — no email invite needed.":
    "Dieser Lieferant hat ein verifiziertes Profil. Eine Verbindungsanfrage benachrichtigt seinen Kundenbetreuer — eine E-Mail-Einladung ist nicht nötig.",
  "This supplier is active in your network. You can manage them in the Suppliers Catalogue.":
    "Dieser Lieferant ist in Ihrem Netzwerk aktiv. Sie können ihn im Lieferantenkatalog verwalten.",
  "On Lynk": "Auf Lynk",
  Connected: "Verbunden",
  // Cities (reference data, from the company directory)
  Munich: "München",
  Berlin: "Berlin",
  Stuttgart: "Stuttgart",
  // Details step (the trades themselves are defined with the overview filters)
  "What trades does this supplier cover?": "Welche Gewerke deckt dieser Lieferant ab?",
  Trade: "Gewerk",
  "Search trades…": "Gewerke suchen…",
  "Remove {trade}": "{trade} entfernen",
  "{count} selected": "{count} ausgewählt",
  "Clear all": "Alle entfernen",
  "Select at least one trade to continue":
    "Wählen Sie mindestens ein Gewerk aus, um fortzufahren",
  // Settings step
  "Invitation settings": "Einladungseinstellungen",
  "Send welcome email": "Willkommens-E-Mail senden",
  "The supplier receives a branded onboarding email with a portal link.":
    "Der Lieferant erhält eine gebrandete Onboarding-E-Mail mit einem Portal-Link.",
  "Require onboarding checklist": "Onboarding-Checkliste verlangen",
  "Supplier must complete profile, upload documents, and sign agreements.":
    "Der Lieferant muss sein Profil vervollständigen, Dokumente hochladen und Vereinbarungen unterzeichnen.",
  "Personal note (optional)": "Persönliche Nachricht (optional)",
  "Add a short message for their account manager…":
    "Fügen Sie eine kurze Nachricht für seinen Kundenbetreuer hinzu…",
  "Add a short message that will appear in the invitation email…":
    "Fügen Sie eine kurze Nachricht hinzu, die in der Einladungs-E-Mail erscheint…",
  // Review step ("Prospect" is already defined with the stage badges)
  Company: "Unternehmen",
  Action: "Aktion",
  "Invitation email": "Einladungs-E-Mail",
  Trades: "Gewerke",
  "Welcome email": "Willkommens-E-Mail",
  "Onboarding checklist": "Onboarding-Checkliste",
  "Connection request": "Verbindungsanfrage",
  Yes: "Ja",
  No: "Nein",
  Required: "Erforderlich",
  Optional: "Optional",
  "A connection request will be sent to {company}'s account manager.":
    "Eine Verbindungsanfrage wird an den Kundenbetreuer von {company} gesendet.",
  "An invitation will be sent to {email}. The company will appear as a {prospect} until they complete onboarding.":
    "Eine Einladung wird an {email} gesendet. Das Unternehmen erscheint als {prospect}, bis das Onboarding abgeschlossen ist.",
  // Sending + result toasts
  "Sending connection request…": "Verbindungsanfrage wird gesendet…",
  "Sending invitation…": "Einladung wird gesendet…",
  "Send connection request": "Verbindungsanfrage senden",
  "Send Invitation": "Einladung senden",
  "Connection request sent": "Verbindungsanfrage gesendet",
  "{company}'s account manager was notified.":
    "Der Kundenbetreuer von {company} wurde benachrichtigt.",
  "Invitation sent": "Einladung gesendet",
  "Prospect added": "Interessent hinzugefügt",
  "{company} added as a Prospect — invite emailed to {email}.":
    "{company} als Interessent hinzugefügt — Einladung an {email} gesendet.",
  "{company} added as a Prospect — awaiting onboarding.":
    "{company} als Interessent hinzugefügt — Onboarding steht aus.",
  "Couldn't send invitation": "Einladung konnte nicht gesendet werden",
  "Please try again.": "Bitte versuchen Sie es erneut.",
  "Failed to send invitation email": "Einladungs-E-Mail konnte nicht gesendet werden",

  // ── Document browser + renewal review ───────────────────────────────────
  // Shared by the PM review, the portal and the onboarding wizard, so these
  // belong to every role's vocabulary rather than one screen's.
  "No documents.": "Keine Dokumente.",
  Document: "Dokument",
  "Select a document to preview.": "Wählen Sie ein Dokument zur Vorschau aus.",
  "This certificate does not expire": "Dieses Zertifikat läuft nicht ab",
  // (The "Expires" line is already defined above with the document statuses.)
  "(from file)": "(aus Datei)",
  "Read from the document — not yet confirmed":
    "Aus dem Dokument gelesen — noch nicht bestätigt",
  // Pages within the open document
  "{current} of {total} page": "Seite {current} von {total}",
  "{current} of {total} pages": "Seite {current} von {total}",
  // Moving between documents. The buttons borrow the generic words, the way
  // the English does — the wizard's own footer says "Next" too, and one key
  // cannot hold both "Nächstes (Dokument)" and "Weiter". The tooltips carry
  // the precise wording.
  Previous: "Zurück",
  Next: "Weiter",
  "Previous document": "Vorheriges Dokument",
  "Next document": "Nächstes Dokument",
  "Not yet uploaded.": "Noch nicht hochgeladen.",
  // Renewal review card + lightbox
  "Renewal Uploaded — Awaiting Review": "Verlängerung hochgeladen — wartet auf Prüfung",
  "Uploaded {date}": "Hochgeladen am {date}",
  "Review document": "Dokument prüfen",
  "Review {file}": "{file} prüfen",
  "Review the uploaded renewal, then accept or reject it.":
    "Prüfen Sie die hochgeladene Verlängerung und nehmen Sie sie an oder lehnen Sie sie ab.",
  Reject: "Ablehnen",
  "Accept & Replace": "Annehmen & ersetzen",
  "Accept & Reactivate Supplier": "Annehmen & Lieferant reaktivieren",

  // ── Catalogue preview table ─────────────────────────────────────────────
  "No rows parsed": "Keine Zeilen erkannt",
  "The uploaded file contained no service lines.":
    "Die hochgeladene Datei enthielt keine Leistungszeilen.",
  SERVICE: "LEISTUNG",
  UNIT: "EINHEIT",
  RATE: "SATZ",
  CHANGE: "ÄNDERUNG",
  // ("Added" is already defined with the data-governance change log.)
  Changed: "Geändert",
  Removed: "Entfernt",

  // ── Compliance drawer ───────────────────────────────────────────────────
  // (The status badges, "Expired …d ago" and "…d remaining" are defined above
  // with the Compliance Monitoring page.)
  "Expiry date": "Ablaufdatum",
  "Days remaining": "Verbleibende Tage",
  "Auto-notified": "Automatisch benachrichtigt",
  "View attached document": "Angehängtes Dokument ansehen",
  "Document history": "Dokumentenverlauf",
  // Status callout headings
  "Supplier blocked from work orders": "Lieferant für Aufträge gesperrt",
  "Resubmission required": "Erneute Einreichung erforderlich",
  "Awaiting your review": "Wartet auf Ihre Prüfung",
  "Expiring soon": "Läuft bald ab",
  "30-day auto-notification sent": "30-Tage-Benachrichtigung gesendet",
  "Document valid": "Dokument gültig",
  // Status notes. The three with a supplier name in them are matched as
  // patterns in ticket-i18n.ts, like the ticket titles.
  "{supplier} cannot be assigned new work orders until this document is renewed and accepted. A renewal has been uploaded and is awaiting your review.":
    "{supplier} können keine neuen Aufträge zugewiesen werden, bis dieses Dokument verlängert und angenommen wurde. Eine Verlängerung wurde hochgeladen und wartet auf Ihre Prüfung.",
  "{supplier} cannot be assigned new work orders until this document is renewed and accepted.":
    "{supplier} können keine neuen Aufträge zugewiesen werden, bis dieses Dokument verlängert und angenommen wurde.",
  "The submitted declaration was rejected during review. {supplier} has been asked to correct and resubmit the document.":
    "Die eingereichte Erklärung wurde bei der Prüfung abgelehnt. {supplier} wurde gebeten, das Dokument zu korrigieren und erneut einzureichen.",
  "A renewed certificate has been uploaded ahead of expiry and is awaiting your review before it replaces the current version.":
    "Ein erneuertes Zertifikat wurde vor Ablauf hochgeladen und wartet auf Ihre Prüfung, bevor es die aktuelle Version ersetzt.",
  "A renewed licence has been uploaded and is awaiting your review before it replaces the current version.":
    "Eine erneuerte Lizenz wurde hochgeladen und wartet auf Ihre Prüfung, bevor sie die aktuelle Version ersetzt.",
  "This document expires within 30 days. The 30-day auto-notification has been sent to the supplier portal.":
    "Dieses Dokument läuft innerhalb von 30 Tagen ab. Die 30-Tage-Benachrichtigung wurde an das Lieferantenportal gesendet.",
  "This document expires within 60 days. The supplier has been notified to upload a renewal.":
    "Dieses Dokument läuft innerhalb von 60 Tagen ab. Der Lieferant wurde aufgefordert, eine Verlängerung hochzuladen.",
  "This document is valid and no action is required.":
    "Dieses Dokument ist gültig, es ist keine Handlung erforderlich.",
  // Recommendation banner
  "60-day window — action recommended": "60-Tage-Fenster — Handlung empfohlen",
  "Send a manual reminder now to give the supplier time to prepare their renewal.":
    "Senden Sie jetzt eine manuelle Erinnerung, damit der Lieferant Zeit für die Verlängerung hat.",
  "30-day window — action recommended": "30-Tage-Fenster — Handlung empfohlen",
  "The 30-day auto-notification has been sent. A manual reminder can prompt a faster response.":
    "Die 30-Tage-Benachrichtigung wurde gesendet. Eine manuelle Erinnerung kann eine schnellere Antwort bewirken.",
  "Expired — supplier blocked": "Abgelaufen — Lieferant gesperrt",
  "This document has expired and the supplier is blocked from new work orders until a renewal is uploaded and accepted.":
    "Dieses Dokument ist abgelaufen und der Lieferant ist für neue Aufträge gesperrt, bis eine Verlängerung hochgeladen und angenommen wurde.",
  "The last upload was rejected in review. Ask the supplier to correct and re-submit the document.":
    "Der letzte Upload wurde bei der Prüfung abgelehnt. Bitten Sie den Lieferanten, das Dokument zu korrigieren und erneut einzureichen.",
  // Action cards + their toasts
  "Send Manual Reminder": "Manuelle Erinnerung senden",
  "Notify {supplier} to upload their renewal":
    "{supplier} auffordern, die Verlängerung hochzuladen",
  "Ask {supplier} to correct and re-upload":
    "{supplier} bitten, zu korrigieren und erneut hochzuladen",
  "Escalate to Manager": "An die Leitung eskalieren",
  "Flag this blocked supplier for management review":
    "Diesen gesperrten Lieferanten zur Prüfung durch die Leitung melden",
  "Revoke Supplier Access": "Lieferantenzugang entziehen",
  "Block immediately — re-enable when document is renewed":
    "Sofort sperren — nach Verlängerung des Dokuments wieder freigeben",
  "{supplier} was reminded to renew {document}.":
    "{supplier} wurde an die Verlängerung von {document} erinnert.",
  "Supplier access revoked": "Lieferantenzugang entzogen",
  "{supplier} is blocked from new work orders until {document} is renewed.":
    "{supplier} ist für neue Aufträge gesperrt, bis {document} verlängert wurde.",
  "Escalated to manager": "An die Leitung eskaliert",
  "{document} — {supplier} flagged for review.":
    "{document} — {supplier} zur Prüfung gemeldet.",
  // Document-history timeline (the fixed set the backend writes)
  "Document verified — valid": "Dokument geprüft — gültig",
  "60-day expiry warning triggered": "60-Tage-Ablaufwarnung ausgelöst",
  "30-day auto-notification sent to supplier portal":
    "30-Tage-Benachrichtigung an das Lieferantenportal gesendet",
  "Document expired — supplier blocked from work orders":
    "Dokument abgelaufen — Lieferant für Aufträge gesperrt",
  "Document uploaded by supplier": "Dokument vom Lieferanten hochgeladen",
  "Renewal document uploaded by supplier":
    "Verlängerungsdokument vom Lieferanten hochgeladen",
  "Manual reminder sent": "Manuelle Erinnerung gesendet",
  "Rejected — incomplete smelter list": "Abgelehnt — unvollständige Schmelzhüttenliste",
  "Rejected — missing signature page": "Abgelehnt — fehlende Unterschriftenseite",

  // ── Service-catalogue wizard ────────────────────────────────────────────
  "Cancel and go back": "Abbrechen und zurück",
  "Create a Service catalogue": "Leistungskatalog erstellen",
  "Upload new version — {catalogue}": "Neue Version hochladen — {catalogue}",
  // Stepper ("Upload" and "Details" are defined above)
  Preview: "Vorschau",
  Distribution: "Verteilung",
  // Upload step
  "Drag an XLS file here, or choose one from your computer.":
    "Ziehen Sie eine XLS-Datei hierher oder wählen Sie eine von Ihrem Computer.",
  "Upload the updated price list. It will be compared against the current active version.":
    "Laden Sie die aktualisierte Preisliste hoch. Sie wird mit der aktuellen aktiven Version verglichen.",
  "Upload updated file": "Aktualisierte Datei hochladen",
  "Parsing file…": "Datei wird eingelesen…",
  "Comparing with current version…": "Vergleich mit der aktuellen Version…",
  // Preview step summary tiles
  "Rows added": "Zeilen hinzugefügt",
  "Rows changed": "Zeilen geändert",
  "Rows removed": "Zeilen entfernt",
  "Total rows": "Zeilen gesamt",
  Categories: "Kategorien",
  "Trades detected": "Erkannte Gewerke",
  "Regions detected": "Erkannte Regionen",
  // Details step
  Name: "Name",
  "e.g. Catalog 5 Painting South": "z. B. Katalog 5 Malerarbeiten Süd",
  "New version": "Neue Version",
  Region: "Region",
  "Validity period": "Gültigkeitszeitraum",
  "Supplier response model": "Antwortmodell der Lieferanten",
  "Actively agree": "Aktiv zustimmen",
  "Suppliers must explicitly confirm the catalogue before it applies to them.":
    "Lieferanten müssen den Katalog ausdrücklich bestätigen, bevor er für sie gilt.",
  "Actively disagree": "Aktiv widersprechen",
  "Silence counts as acceptance; suppliers must explicitly opt out.":
    "Schweigen gilt als Zustimmung; Lieferanten müssen ausdrücklich widersprechen.",
  // Distribution step
  "Suppliers matched automatically by {region} + {trade}. Untick any you want to exclude.":
    "Lieferanten wurden automatisch nach {region} + {trade} zugeordnet. Entfernen Sie den Haken bei allen, die Sie ausschließen möchten.",
  "Suppliers linked to this catalogue will be notified to re-confirm {version}.":
    "Mit diesem Katalog verknüpfte Lieferanten werden aufgefordert, {version} erneut zu bestätigen.",
  "the new version": "die neue Version",
  "No matching suppliers": "Keine passenden Lieferanten",
  "No suppliers match this catalogue's region and trade yet.":
    "Noch keine Lieferanten passen zu Region und Gewerk dieses Katalogs.",
  "Select all": "Alle auswählen",
  "Deselect all": "Auswahl aufheben",
  SUPPLIER: "LIEFERANT",
  "Include {supplier}": "{supplier} einbeziehen",
  // Wizard footer
  "Save as draft": "Als Entwurf speichern",
  "Publish & share with suppliers": "Veröffentlichen & mit Lieferanten teilen",
  "Publish & notify suppliers": "Veröffentlichen & Lieferanten benachrichtigen",

  // ── App shell, boot and preview chrome ──────────────────────────────────
  "Couldn't load Lynk data": "Lynk-Daten konnten nicht geladen werden",
  "Loading Lynk…": "Lynk wird geladen…",
  "This invitation link isn't valid": "Dieser Einladungslink ist ungültig",
  "It may have expired or already been used. Contact the company that invited you for a new link.":
    "Er ist möglicherweise abgelaufen oder wurde bereits verwendet. Wenden Sie sich für einen neuen Link an das Unternehmen, das Sie eingeladen hat.",
  Language: "Sprache",
  "Switch account": "Konto wechseln",
  Dismiss: "Schließen",
  "Loading document…": "Dokument wird geladen…",
  "Couldn't render the preview.": "Die Vorschau konnte nicht dargestellt werden.",
  "Open in a new tab": "In neuem Tab öffnen",
  "Open in new tab": "In neuem Tab öffnen",
  "not submitted yet": "noch nicht eingereicht",
  "Preview attached document": "Angehängtes Dokument ansehen",
  "e.g. TÜV Süd, Chamber of Commerce, Allianz": "z. B. TÜV Süd, Handelskammer, Allianz",

  // ── Supplier profile ────────────────────────────────────────────────────
  "Health Score": "Health-Score",
  "Open Tickets": "Offene Tickets",
  "No open tickets.": "Keine offenen Tickets.",
  Contacts: "Kontakte",
  Primary: "Hauptkontakt",
  Services: "Leistungen",
  "Trade Categories": "Gewerkekategorien",
  "Regions Served": "Betreute Regionen",
  Capabilities: "Fähigkeiten",
  "{count} on file": "{count} hinterlegt",
  "No documents on file.": "Keine Dokumente hinterlegt.",
  "View all": "Alle anzeigen",
  "Activity Timeline": "Aktivitätsverlauf",
  Edit: "Bearbeiten",
  // ("Contracts", "Documents" and "Suppliers Overview" are defined above.)

  // ── Ticket drawer ───────────────────────────────────────────────────────
  "End date": "Enddatum",
  "Renewal by": "Verlängerung bis",

  // ── Portal activity panel ───────────────────────────────────────────────
  "CURRENT FILE": "AKTUELLE DATEI",
  "Not uploaded yet": "Noch nicht hochgeladen",
  "Expired {days} days ago": "Vor {days} Tagen abgelaufen",
  "Expires today": "Läuft heute ab",
  "Expiring in {days} days": "Läuft in {days} Tagen ab",
  "SUBMITTED FOR REVIEW": "ZUR PRÜFUNG EINGEREICHT",
  "Not on file": "Nicht hinterlegt",
  "Does not expire": "Läuft nicht ab",
  "Stand-in page — this document isn't in the document store yet, so there is no file to render.":
    "Platzhalterseite — dieses Dokument liegt noch nicht im Dokumentenspeicher, es gibt also keine Datei zum Anzeigen.",
  "SUBMITTED FOR APPROVAL": "ZUR FREIGABE EINGEREICHT",
  "WHAT YOU CHANGED": "WAS SIE GEÄNDERT HABEN",
  "Your current details stay active until this is endorsed.":
    "Ihre aktuellen Daten bleiben aktiv, bis dies bestätigt wurde.",
  "Applied to your profile and shared with your principals.":
    "In Ihr Profil übernommen und mit Ihren Auftraggebern geteilt.",
  "Request a data change": "Datenänderung beantragen",
  "Upload a document": "Dokument hochladen",
  "Correct your company profile": "Firmenprofil korrigieren",
  "Add or renew a compliance file": "Compliance-Dokument hinzufügen oder erneuern",
  PRINCIPAL: "AUFTRAGGEBER",
  UPDATED: "AKTUALISIERT",
  "Saved together with the file.": "Wird zusammen mit der Datei gespeichert.",
  "Submit for approval": "Zur Freigabe einreichen",
  "Save changes": "Änderungen speichern",
  "Waiting on your principal. Here is exactly what they received.":
    "Wartet auf Ihren Auftraggeber. Das hier hat er genau erhalten.",
  "Closed — kept here so you can see what was submitted.":
    "Abgeschlossen — hier aufbewahrt, damit Sie sehen, was eingereicht wurde.",
  "Nothing recorded for this item.": "Zu diesem Eintrag ist nichts erfasst.",
  "Discard your changes?": "Änderungen verwerfen?",
  "The file you picked hasn't been submitted.": "Die gewählte Datei wurde nicht eingereicht.",
  "Your edits haven't been saved.": "Ihre Änderungen wurden nicht gespeichert.",
  "Keep editing": "Weiter bearbeiten",
  Discard: "Verwerfen",
  "Choose a file to continue.": "Wählen Sie eine Datei, um fortzufahren.",
  "Document submitted": "Dokument eingereicht",
  "{document} is now awaiting review.": "{document} wartet nun auf Prüfung.",
  "Your document": "Ihr Dokument",
  "Submitted for approval": "Zur Freigabe eingereicht",
  "{count} change sent for endorsement.": "{count} Änderung zur Bestätigung gesendet.",
  "{count} changes sent for endorsement.": "{count} Änderungen zur Bestätigung gesendet.",

  // ── Onboarding (PM side) ────────────────────────────────────────────────
  "Company details": "Firmendaten",
  "Registered address": "Eingetragene Adresse",
  "Primary contact": "Hauptansprechpartner",
  "No documents submitted yet.": "Noch keine Dokumente eingereicht.",
  "PM Review": "Prüfung durch den Einkauf",
  "Invitation timeline": "Verlauf der Einladung",
  "Invitation sent, {days} days ago. No response from contact yet.":
    "Einladung vor {days} Tagen gesendet. Noch keine Antwort des Kontakts.",
  "Delete {company}?": "{company} löschen?",
  "The onboarding case is removed. The supplier profile stays, because it is already active in Lynk. This can't be undone.":
    "Der Onboarding-Fall wird entfernt. Das Lieferantenprofil bleibt bestehen, da es in Lynk bereits aktiv ist. Dies kann nicht rückgängig gemacht werden.",
  "The case and the prospect's profile are removed. This can't be undone — reject the application instead if the supplier should be told the outcome.":
    "Der Fall und das Profil des Interessenten werden entfernt. Dies kann nicht rückgängig gemacht werden — lehnen Sie die Bewerbung stattdessen ab, wenn der Lieferant das Ergebnis erfahren soll.",
  "The case, the prospect's profile and {count} uploaded document are removed. This can't be undone — reject the application instead if the supplier should be told the outcome.":
    "Der Fall, das Profil des Interessenten und {count} hochgeladenes Dokument werden entfernt. Dies kann nicht rückgängig gemacht werden — lehnen Sie die Bewerbung stattdessen ab, wenn der Lieferant das Ergebnis erfahren soll.",
  "The case, the prospect's profile and {count} uploaded documents are removed. This can't be undone — reject the application instead if the supplier should be told the outcome.":
    "Der Fall, das Profil des Interessenten und {count} hochgeladene Dokumente werden entfernt. Dies kann nicht rückgängig gemacht werden — lehnen Sie die Bewerbung stattdessen ab, wenn der Lieferant das Ergebnis erfahren soll.",
  "Reason for deleting": "Grund für die Löschung",
  "e.g. duplicate invitation, company no longer trading, invited in error":
    "z. B. doppelte Einladung, Unternehmen nicht mehr tätig, versehentlich eingeladen",
  "Kept in the activity log — the only record left once the case is gone.":
    "Wird im Aktivitätsprotokoll festgehalten — der einzige Nachweis, der nach dem Löschen bleibt.",
  "Keep case": "Fall behalten",
  "Delete case": "Fall löschen",
  "Give a reason to enable deletion.": "Geben Sie einen Grund an, um das Löschen freizugeben.",
  "Could not delete the case.": "Der Fall konnte nicht gelöscht werden.",

  // ── Prospect onboarding (supplier side) ─────────────────────────────────
  "Review document details": "Dokumentdetails prüfen",
  "Confirm the details below so your principals can verify this document.":
    "Bestätigen Sie die folgenden Angaben, damit Ihre Auftraggeber dieses Dokument verifizieren können.",
  "Edit document details": "Dokumentdetails bearbeiten",
  "Correct what this document says. The uploaded file itself isn't changed.":
    "Korrigieren Sie die Angaben zu diesem Dokument. Die hochgeladene Datei selbst wird nicht verändert.",
  "Correct what this document says. The uploaded file itself isn't changed — because procurement already approved these details, the document goes back for review.":
    "Korrigieren Sie die Angaben zu diesem Dokument. Die hochgeladene Datei selbst wird nicht verändert — da der Einkauf diese Angaben bereits freigegeben hat, geht das Dokument erneut in die Prüfung.",
  "Edit details": "Details bearbeiten",
  "Edit the details of {document}": "Details von {document} bearbeiten",
  "Delete document": "Dokument löschen",
  "Delete {document}": "{document} löschen",
  "Terms and Conditions": "Allgemeine Geschäftsbedingungen",
  // ("Signed" is already defined above with the contract signing step.)
  "Awaiting signature": "Wartet auf Unterschrift",
  "You're all done!": "Sie sind fertig!",
  "Your profile and all required documents have been submitted. {manager} at Lynk will now complete the qualification review. You'll receive an email once a decision has been made.":
    "Ihr Profil und alle erforderlichen Dokumente wurden eingereicht. {manager} bei Lynk schließt nun die Qualifizierungsprüfung ab. Sie erhalten eine E-Mail, sobald eine Entscheidung getroffen wurde.",
  "What happens next": "Wie es weitergeht",
  "Procurement team reviews your qualification score":
    "Der Einkauf prüft Ihren Qualifizierungs-Score",
  "You'll be notified by email of the outcome":
    "Sie werden per E-Mail über das Ergebnis informiert",
  "If approved, {principal} will send you the main contract and pricing catalogues to review and sign":
    "Bei Freigabe sendet Ihnen {principal} den Hauptvertrag und die Preiskataloge zur Prüfung und Unterzeichnung",
  "Signing the contracts activates your supplier account":
    "Mit der Unterzeichnung der Verträge wird Ihr Lieferantenkonto aktiviert",
  "Your data is protected under GDPR. You can request deletion at any time.":
    "Ihre Daten sind nach DSGVO geschützt. Sie können jederzeit deren Löschung verlangen.",

  // ── Prospect review (PM side) ───────────────────────────────────────────
  "Uploaded documents": "Hochgeladene Dokumente",
  "Review each document — open the preview, then approve or decline with a comment.":
    "Prüfen Sie jedes Dokument — öffnen Sie die Vorschau und geben Sie es dann frei oder lehnen Sie es mit einem Kommentar ab.",
  "Verified and accepted": "Geprüft und angenommen",
  "Fix requested": "Korrektur angefordert",
  "Section confirmed": "Abschnitt bestätigt",
  Undo: "Rückgängig",
  "Save comment": "Kommentar speichern",
  "Confirm section": "Abschnitt bestätigen",
  "Request a fix / comment": "Korrektur anfordern / kommentieren",
  "What does the supplier need to fix in this section?":
    "Was muss der Lieferant in diesem Abschnitt korrigieren?",
  "This clears the submitted application and returns the case to {status}. The existing magic link keeps working, so the prospect can start over.":
    "Dies löscht die eingereichte Bewerbung und setzt den Fall zurück auf {status}. Der bestehende Magic Link funktioniert weiter, sodass der Interessent neu beginnen kann.",
  Invited: "Eingeladen",
  "Reason for rejection (shared with the supplier)":
    "Ablehnungsgrund (wird dem Lieferanten mitgeteilt)",
  "Review / edit": "Prüfen / bearbeiten",
  "Edit {section}": "{section} bearbeiten",

  // ── Service catalogue list + detail ─────────────────────────────────────
  "Upload a price list of services scoped by Region and Trade, then share it with your suppliers for confirmation.":
    "Laden Sie eine Preisliste für Leistungen nach Region und Gewerk hoch und teilen Sie sie dann zur Bestätigung mit Ihren Lieferanten.",
  "Service catalogue alerts": "Hinweise zum Leistungskatalog",
  "All suppliers compliant": "Alle Lieferanten konform",
  "Not confirmed": "Nicht bestätigt",
  "History log": "Versionsverlauf",
  Current: "Aktuell",

  // ── Supplier profile: metrics, master data and reference values ─────────
  "Last active {when}": "Zuletzt aktiv {when}",
  "{valid}/{total} valid": "{valid}/{total} gültig",
  Good: "Gut",
  Warning: "Warnung",
  Expired: "Abgelaufen",
  "Valid to {date}": "Gültig bis {date}",
  "No contracts on file.": "Keine Verträge hinterlegt.",
  "Master Data": "Stammdaten",
  // ("VAT ID" is already defined with the company-details fields; "IBAN" and
  //  "Address" read the same in German, so the fallback covers them.)
  "IBAN change request pending four-eyes approval":
    "IBAN-Änderungsantrag wartet auf Vier-Augen-Freigabe",
  "Request Renewal": "Verlängerung anfordern",
  "2 hours ago": "vor 2 Stunden",
  // Reference data the profile renders (regions, capabilities)
  Saxony: "Sachsen",
  "Precision manufacturing": "Präzisionsfertigung",
  "Site Safety": "Arbeitssicherheit",
  // Contact roles. Neutral forms: these describe whoever holds the role, not
  // one particular person (unlike "Procurement Manager" above, which is
  // Sabine's own title).
  Owner: "Inhaber/in",
  "Finance Director": "Leitung Finanzen",
  "Procurement Lead": "Leitung Einkauf",
  // The third completeness wording the ticket titles use
  "Profile completeness {pct}% — below {target}% threshold":
    "Profilvollständigkeit {pct}% — unter Schwellenwert {target}%",

  // ── Compact upload dropzone (the 380px detail rail) ─────────────────────
  "Drop a PDF here": "PDF hierher ziehen",
  "Browse files": "Dateien durchsuchen",
  "PDF only · up to {max} MB": "Nur PDF · bis {max} MB",
  // Document category as the portal prints it
  "Insurance Policy": "Versicherungspolice",

  // ── Onboarding review pane and its decision buttons ─────────────────────
  "Legal name": "Firmenname",
  "Documents ({count})": "Dokumente ({count})",
  "Accept application": "Bewerbung annehmen",
  "Request changes": "Änderungen anfordern",
  // ("Reject" is already defined with the renewal decision buttons.)
  "What does the supplier need to change?": "Was muss der Lieferant ändern?",
  "Reason for rejection": "Ablehnungsgrund",
  "Send feedback": "Rückmeldung senden",
  "Confirm rejection": "Ablehnung bestätigen",
  "Accepted — supplier profile is now active in Lynk. A confirmation email was sent.":
    "Angenommen — das Lieferantenprofil ist jetzt in Lynk aktiv. Eine Bestätigungs-E-Mail wurde gesendet.",
  "Application rejected.": "Bewerbung abgelehnt.",
  "Changes requested — awaiting the supplier's resubmission.":
    "Änderungen angefordert — wartet auf die erneute Einreichung des Lieferanten.",

  // ── Platform shell (concept) ─────────────────────────────────────────────
  "Switch app": "App wechseln",
  "Apps": "Apps",
  "Choose an app": "App wählen",
  "Search apps…": "Apps suchen…",
  "No app found.": "Keine App gefunden.",
  "Operations": "Betrieb",
  "Network & Growth": "Netzwerk & Wachstum",
  "Administration": "Administration",
  "Account": "Konto",
  "Work Orders": "Aufträge",
  "Create, assign and track work orders": "Aufträge erstellen, vergeben und verfolgen",
  "Tickets": "Tickets",
  "Process tickets and workflows": "Tickets und Abläufe bearbeiten",
  "Document Requests": "Dokumentenanfragen",
  "Request and collect documents": "Dokumente anfordern und einsammeln",
  "Bill Check": "Rechnungsprüfung",
  "Validate invoices line by line": "Rechnungen Position für Position prüfen",
  "Reporting & Analytics": "Berichte & Analysen",
  "Dashboards across all apps": "Dashboards über alle Apps",
  "Supplier Management": "Lieferantenmanagement",
  "Lynk — the full supplier lifecycle": "Lynk — der gesamte Lieferantenlebenszyklus",
  "Tenant Portal": "Mieterportal",
  "Partner front end, embedded": "Partner-Frontend, eingebettet",
  "User Management": "Benutzerverwaltung",
  "Users, roles and permissions": "Benutzer, Rollen und Berechtigungen",
  "Account Management": "Kontoverwaltung",
  "Company, associates and settings": "Firma, Niederlassungen und Einstellungen",
  "Work orders": "Aufträge",
  "Inbox": "Posteingang",
  "Service providers": "Dienstleister",
  "My queue": "Meine Warteschlange",
  "Processes": "Prozesse",
  "Requests": "Anfragen",
  "Templates": "Vorlagen",
  "To validate": "Zu prüfen",
  "Validated": "Geprüft",
  "Dashboards": "Dashboards",
  "Exports": "Exporte",
  "Tenant requests": "Mieteranfragen",
  "Units": "Einheiten",
  "Users": "Benutzer",
  "Roles & permissions": "Rollen & Berechtigungen",
  "Associates": "Niederlassungen",
  "Open · Overdue · Due this week · Completed": "Offen · Überfällig · Diese Woche fällig · Erledigt",
  "Work orders needing action": "Aufträge mit Handlungsbedarf",
  "All work orders — filters, status, provider, due date": "Alle Aufträge — Filter, Status, Dienstleister, Fälligkeit",
  "Messages and offers from providers": "Nachrichten und Angebote von Dienstleistern",
  "Providers on the marketplace": "Dienstleister auf dem Marktplatz",
  "Assigned to me · Waiting · Escalated": "Mir zugewiesen · Wartend · Eskaliert",
  "Ticket queue": "Ticket-Warteschlange",
  "Process definitions": "Prozessdefinitionen",
  "Open document requests": "Offene Dokumentenanfragen",
  "Request templates": "Anfragevorlagen",
  "Invoice preview  |  Line items and AI findings": "Rechnungsvorschau  |  Positionen und KI-Befunde",
  "Validated invoices": "Geprüfte Rechnungen",
  "Headline figures": "Kennzahlen",
  "Trend": "Verlauf",
  "Scheduled exports": "Geplante Exporte",
  "Requests from tenants": "Anfragen von Mietern",
  "Units and tenants": "Einheiten und Mieter",
  "Role matrix": "Rollenmatrix",
  "Company profile": "Firmenprofil",
  "Account settings": "Kontoeinstellungen",
  "Notifications from all apps": "Benachrichtigungen aus allen Apps",
  "Profile and password": "Profil und Passwort",
  "Demo: view as": "Demo: ansehen als",
  "Property Manager": "Liegenschaftsverwalter",
  "Platform Admin": "Plattform-Admin",
  "Show shell boundaries": "Shell-Grenzen anzeigen",
  "Hide shell boundaries": "Shell-Grenzen ausblenden",
  "Sign out": "Abmelden",
  "inner menu": "inneres Menü",
  "header · app switcher · user · language": "Kopfzeile · App-Wechsel · Benutzer · Sprache",
  "footer": "Fußzeile",
  "Imprint": "Impressum",
  "Privacy": "Datenschutz",
  "Platform shell · concept": "Plattform-Shell · Konzept",
  "Wireframe": "Wireframe",
  "External front end": "Externes Frontend",

  // ── Pages that were not yet running through t() (Dashboard, ProspectReview,
  // ProspectOnboarding, ServiceCatalogueDetail) ─────────────────────────────
  "No open tickets in {filter}.": "Keine offenen Tickets in {filter}.",
  "You're now a supplier": "Sie sind jetzt Lieferant",
  "Delete {name}?": "{name} löschen?",
  "The file and its details are removed from your submission. You can upload a new version afterwards. This can't be undone.":
    "Die Datei und ihre Angaben werden aus Ihrer Einreichung entfernt. Anschließend können Sie eine neue Version hochladen. Dies kann nicht rückgängig gemacht werden.",
  "Keep document": "Dokument behalten",
  Delete: "Löschen",
  "Version {version} · {date}": "Version {version} · {date}",
  // The mock contract shown while signing.
  Procurement: "Einkauf",
  "Price List": "Preisliste",
  Agreement: "Vereinbarung",
  Service: "Leistung",
  "Rate (applied to work orders)": "Preis (gilt für Aufträge)",
  "Supplier signature": "Unterschrift des Lieferanten",
  "Mock document — for UI/UX prototype only": "Beispieldokument — nur für den UI/UX-Prototyp",
  "Back to onboarding": "Zurück zum Onboarding",
  "Prospect · Onboarding review": "Interessent · Onboarding-Prüfung",
  "Company information": "Unternehmensangaben",
  "Details the supplier submitted for their profile.":
    "Angaben, die der Lieferant für sein Profil eingereicht hat.",
  Address: "Adresse",
  Email: "E-Mail",
  Phone: "Telefon",
  "Not yet uploaded by the supplier.": "Vom Lieferanten noch nicht hochgeladen.",
  Summary: "Zusammenfassung",
  "Summary of your review. Approved items are ready; items needing an update are editable.":
    "Zusammenfassung Ihrer Prüfung. Freigegebene Punkte sind fertig; Punkte mit Aktualisierungsbedarf lassen sich bearbeiten.",
  // Followed by the status, in bold, then a full stop.
  "This application is already": "Dieser Antrag ist bereits",
  "Reset onboarding": "Onboarding zurücksetzen",
  "Reset the onboarding process": "Onboarding-Prozess zurücksetzen",
  "Request update ({count})": "Aktualisierung anfordern ({count})",
  "← All catalogues": "← Alle Kataloge",
  "Current: {version} · {region} · {trade} · Valid {from} — {to}":
    "Aktuell: {version} · {region} · {trade} · Gültig {from} — {to}",
  "Viewing {version} (read-only) · {region} · {trade}":
    "Ansicht {version} (schreibgeschützt) · {region} · {trade}",
  "← Back to current version": "← Zurück zur aktuellen Version",
  "Upload new version": "Neue Version hochladen",
  "Reminders sent to {count} suppliers": "Erinnerungen an {count} Lieferanten gesendet",
  "Remind all": "Alle erinnern",

  // ── Data governance, catalogue list, suppliers overview, footer, toast ──────
  "Supplier's stated reason": "Begründung des Lieferanten",
  "{count} fields changing": "{count} Felder ändern sich",
  "No catalogues match the selected filters.": "Keine Kataloge entsprechen den gewählten Filtern.",
  "Showing {shown} of {total} contacts": "{shown} von {total} Kontakten angezeigt",
  "© Yarowa AG": "© Yarowa AG",
  "New version published": "Neue Version veröffentlicht",
  "{name} · {count} suppliers notified to re-confirm":
    "{name} · {count} Lieferanten zur erneuten Bestätigung benachrichtigt",

  // ── Document metadata form ──────────────────────────────────────────────────
  "These details were read from your document": "Diese Angaben wurden aus Ihrem Dokument gelesen",
  "We pre-filled these details from your document": "Wir haben diese Angaben aus Ihrem Dokument vorausgefüllt",
  "Correct anything that's wrong. Your file stays as it is.":
    "Korrigieren Sie, was nicht stimmt. Ihre Datei bleibt unverändert.",
  "Please check each field and correct anything that's wrong before confirming.":
    "Bitte prüfen Sie jedes Feld und korrigieren Sie Fehler, bevor Sie bestätigen.",
  File: "Datei",
  "Uploading as: {name}": "Wird hochgeladen als: {name}",
  "Select a type…": "Typ auswählen…",
  "Issuing institution": "Ausstellende Stelle",
  "Your document says “{hint}” — please give the exact date.":
    "Ihr Dokument nennt „{hint}“ – bitte geben Sie das genaue Datum an.",
  "Save details": "Angaben speichern",
  "Confirm & upload": "Bestätigen & hochladen",
  "Fill in the type, issuer, and either an expiry date or “does not expire”.":
    "Geben Sie Typ, Aussteller und entweder ein Ablaufdatum oder „läuft nicht ab“ an.",
  Registration: "Registrierung",
  Declaration: "Erklärung",
  "Bank Letter": "Bankschreiben",
  "Standard / ISO Certificate": "Norm-/ISO-Zertifikat",

  // ── Invite supplier, portal activity drawer, ticket drawer ──────────────────
  "contact@company.com": "kontakt@firma.de",
  "View full size": "In voller Größe anzeigen",
  Type: "Typ",
  Expiry: "Ablauf",
  Submitted: "Eingereicht",
  Replace: "Ersetzen",
  Remove: "Entfernen",
  "Changes saved": "Änderungen gespeichert",
  "Your profile is up to date.": "Ihr Profil ist auf dem neuesten Stand.",
  "Open the field you want to change from Company details.":
    "Öffnen Sie das Feld, das Sie ändern möchten, über die Firmendaten.",
  "These fields decide where payments go, so a principal has to endorse the change before it takes effect. Your current details stay active meanwhile.":
    "Diese Felder bestimmen, wohin Zahlungen gehen. Daher muss ein Auftraggeber die Änderung bestätigen, bevor sie wirksam wird. Bis dahin bleiben Ihre aktuellen Angaben gültig.",
  "€{value}/yr": "{value} €/Jahr",
  "{category} change": "Änderung: {category}",
  "{days}d without response": "{days} T. ohne Antwort",

  // Toasts: renewals and contract signing
  "Renewal accepted": "Verlängerung akzeptiert",
  "Renewal rejected": "Verlängerung abgelehnt",
  "{supplier} reactivated for work orders.": "{supplier} ist wieder für Arbeitsaufträge freigegeben.",
  "New version of {document} is now active.": "Die neue Version von {document} ist jetzt aktiv.",
  "{supplier} asked to re-upload {document}.": "{supplier} wurde gebeten, {document} erneut hochzuladen.",
  "{name} signed": "{name} unterzeichnet",
  "{company} is active for {principal}.": "{company} ist jetzt für {principal} aktiv.",
  "Catalogue published": "Katalog veröffentlicht",
  "Draft saved": "Entwurf gespeichert",
  "{name} · shared with {n} supplier": "{name} · mit {n} Lieferanten geteilt",
  "{name} · shared with {n} suppliers": "{name} · mit {n} Lieferanten geteilt",
  "{name} · not yet shared": "{name} · noch nicht geteilt",

  // Labels kept in data objects and translated where they render
  Performance: "Leistung",
  Confirmed: "Bestätigt",
  "Needs update": "Aktualisierung nötig",
  "Not reviewed": "Nicht geprüft",
  Resubmit: "Erneut einreichen",
  "Declined — “{note}”": "Abgelehnt — „{note}“",
  "Insurance Certificate Expired": "Versicherungsnachweis abgelaufen",
  "On file from previous onboarding": "Aus vorherigem Onboarding vorhanden",
  "DE289347821 — verified": "DE289347821 — verifiziert",
  "Please upload: minimum €2M coverage required": "Bitte hochladen: Mindestdeckung 2 Mio. € erforderlich",
  "IBAN confirmed — no action needed": "IBAN bestätigt — keine Aktion nötig",
  "Your licence expired Jan 2026 — upload renewed version": "Ihre Lizenz ist im Jan. 2026 abgelaufen — bitte erneuerte Version hochladen",
  "IBAN change request submitted by supplier": "IBAN-Änderungsantrag vom Lieferanten eingereicht",
  "Manual compliance reminder sent": "Manuelle Compliance-Erinnerung gesendet",
  "30-day auto-notification sent for ISO 9001": "Automatische 30-Tage-Benachrichtigung für ISO 9001 gesendet",
  "Public Liability Insurance expired — supplier blocked": "Betriebshaftpflichtversicherung abgelaufen — Lieferant gesperrt",
  "Compliance resolved — insurance uploaded": "Compliance geklärt — Versicherung hochgeladen",
  "Compliance flag raised on Framework Contract": "Compliance-Hinweis zum Rahmenvertrag gesetzt",
  "Contract renewal reminder triggered": "Erinnerung zur Vertragsverlängerung ausgelöst",
  "Profile last updated — annual review": "Profil zuletzt aktualisiert — jährliche Prüfung",

  // Task assignment (LYNK-115)
  "Assigned to me": "Mir zugewiesen",
  "My team": "Mein Team",
  Unassigned: "Nicht zugewiesen",
  "Filter by assignee": "Nach Zuständigkeit filtern",
  "Nothing assigned to you": "Ihnen ist nichts zugewiesen",
  "Nothing assigned to your team": "Ihrem Team ist nichts zugewiesen",
  "No unassigned tasks": "Keine nicht zugewiesenen Aufgaben",
  "Assigned to {name} · {team}": "Zugewiesen an {name} · {team}",
  "Change assignee, currently {name}": "Zuständigkeit ändern, aktuell {name}",
  "Search people…": "Personen suchen…",
  "No one found.": "Niemand gefunden.",
  "Assign to me": "Mir zuweisen",
  "(you)": "(Sie)",
  "Procurement North": "Einkauf Nord",
  "Procurement South": "Einkauf Süd",
  Status: "Status",
  Assignee: "Zuständig",
  // LYNK-117 ticket panel
  "Accept it to replace the current document, or reject it to ask the supplier for a new upload.": "Nehmen Sie es an, um das aktuelle Dokument zu ersetzen, oder lehnen Sie es ab, um einen neuen Upload anzufordern.",
  "Accepted": "Angenommen",
  "All documents are in. Open the full review to check each section, or decide here.": "Alle Dokumente liegen vor. Öffnen Sie die vollständige Prüfung, um jeden Abschnitt zu prüfen, oder entscheiden Sie hier.",
  "Annual value": "Jahreswert",
  "Application accepted": "Bewerbung angenommen",
  "Application ready for review": "Bewerbung bereit zur Prüfung",
  "Application rejected": "Bewerbung abgelehnt",
  "Ask the prospect for the missing or corrected documents before accepting.": "Fordern Sie vor der Annahme die fehlenden oder korrigierten Dokumente beim Interessenten an.",
  "Awaiting final approval": "Wartet auf finale Freigabe",
  "Awaiting first review": "Wartet auf erste Prüfung",
  "Ball is with the prospect": "Der Interessent ist am Zug",
  "Both approvals are in. The new values are live.": "Beide Freigaben liegen vor. Die neuen Werte sind aktiv.",
  "Change applied": "Änderung übernommen",
  "Change approved": "Änderung freigegeben",
  "Change rejected": "Änderung abgelehnt",
  "Change request": "Änderungsantrag",
  "Change requested": "Änderung beantragt",
  "Changes requested": "Änderungen angefordert",
  "Changes requested: {note}": "Änderungen angefordert: {note}",
  "Contract ends": "Vertrag endet",
  "Copy link": "Link kopieren",
  "Current document expires": "Aktuelles Dokument läuft ab",
  "Document expired": "Dokument abgelaufen",
  "Document expires": "Dokument läuft ab",
  "Due in {n} days · {date}": "Fällig in {n} Tagen · {date}",
  "Due today · {date}": "Heute fällig · {date}",
  "Due tomorrow · {date}": "Morgen fällig · {date}",
  "Ended · {date}": "Beendet · {date}",
  "Endorse — first review": "Befürworten — erste Prüfung",
  "Endorsed — sent for final approval": "Befürwortet — zur finalen Freigabe gesendet",
  "Ends in {n} days · {date}": "Endet in {n} Tagen · {date}",
  "Ends today · {date}": "Endet heute · {date}",
  "Ends tomorrow · {date}": "Endet morgen · {date}",
  "Entity": "Unternehmen",
  "Expired yesterday · {date}": "Gestern abgelaufen · {date}",
  "Expired {n} days ago · {date}": "Vor {n} Tagen abgelaufen · {date}",
  "Expires in {n} days · {date}": "Läuft in {n} Tagen ab · {date}",
  "Expires today · {date}": "Läuft heute ab · {date}",
  "Expires tomorrow · {date}": "Läuft morgen ab · {date}",
  "Final approval": "Finale Freigabe",
  "Hide earlier": "Frühere ausblenden",
  "History": "Verlauf",
  "Invitation": "Einladung",
  "Invitation stale": "Einladung ohne Reaktion",
  "Linked record not found": "Verknüpfter Datensatz nicht gefunden",
  "Marked as reviewed": "Als geprüft markiert",
  "New contract sent, waiting for signature": "Neuer Vertrag gesendet, wartet auf Unterschrift",
  "No action needed": "Keine Aktion nötig",
  "No linked record": "Kein verknüpfter Datensatz",
  "No response for": "Keine Antwort seit",
  "No response in {n} days. Send a reminder, or check the contact details are right.": "Seit {n} Tagen keine Antwort. Senden Sie eine Erinnerung oder prüfen Sie die Kontaktdaten.",
  "No response yet": "Noch keine Antwort",
  "Notice period": "Kündigungsfrist",
  "Opened, not submitted": "Geöffnet, nicht eingereicht",
  "Opted out": "Nicht verlängert",
  "Recommended": "Empfohlen",
  "Reject change": "Änderung ablehnen",
  "Reject {company}'s application?": "Bewerbung von {company} ablehnen?",
  "Rejected in review: {reason}. Ask the supplier to correct and re-submit the document.": "In der Prüfung abgelehnt: {reason}. Bitten Sie den Lieferanten, das Dokument zu korrigieren und erneut einzureichen.",
  "Renew contract": "Vertrag verlängern",
  "Renew the contract before it ends on {date}, or it lapses without a decision.": "Verlängern Sie den Vertrag vor dem Ende am {date}, sonst läuft er ohne Entscheidung aus.",
  "Renewal awaiting your review": "Erneuerung wartet auf Ihre Prüfung",
  "Renewal decision coming up": "Verlängerungsentscheidung steht an",
  "Renewal decision due": "Verlängerungsentscheidung fällig",
  "Renewal decision overdue": "Verlängerungsentscheidung überfällig",
  "Renewal started": "Verlängerung gestartet",
  "Renewal uploaded": "Erneuerung hochgeladen",
  "Request changes from {company}": "Änderungen von {company} anfordern",
  "Request sent": "Anfrage gesendet",
  "Review contract": "Vertrag prüfen",
  "Review the contract and decide on renewal by {date}.": "Prüfen Sie den Vertrag und entscheiden Sie bis {date} über die Verlängerung.",
  "Revoke supplier access": "Lieferantenzugang entziehen",
  "Revoke {supplier}'s access?": "Zugang von {supplier} entziehen?",
  "Send manual reminder": "Manuelle Erinnerung senden",
  "Show {n} earlier": "{n} frühere anzeigen",
  "Supplier auto-notified": "Lieferant automatisch benachrichtigt",
  "Supplier blocked since": "Lieferant gesperrt seit",
  "Supplier was auto-notified": "Lieferant wurde automatisch benachrichtigt",
  "The 30-day notification reached the supplier portal on {date}. A manual reminder can prompt a faster response.": "Die 30-Tage-Benachrichtigung ging am {date} an das Lieferantenportal. Eine manuelle Erinnerung kann eine schnellere Reaktion bewirken.",
  "The contract and price agreements were sent. Nothing to do until the prospect signs.": "Vertrag und Preisvereinbarungen wurden gesendet. Bis zur Unterschrift des Interessenten ist nichts zu tun.",
  "The document expired without an accepted renewal. New work orders resume once a renewal is uploaded and accepted.": "Das Dokument ist ohne angenommene Erneuerung abgelaufen. Neue Aufträge gibt es wieder, sobald eine Erneuerung hochgeladen und angenommen ist.",
  "The first review is done. A second approver gives final approval before the change takes effect.": "Die erste Prüfung ist erledigt. Eine zweite Person erteilt die finale Freigabe, bevor die Änderung wirksam wird.",
  "The invitation hasn't been opened yet.": "Die Einladung wurde noch nicht geöffnet.",
  "The prospect is told the application was rejected, with your reason. This can't be undone.": "Der Interessent erfährt, dass die Bewerbung abgelehnt wurde, mit Ihrer Begründung. Dies kann nicht rückgängig gemacht werden.",
  "The prospect opened the invitation but hasn't submitted an application yet.": "Der Interessent hat die Einladung geöffnet, aber noch keine Bewerbung eingereicht.",
  "The prospect sees your note and can resubmit.": "Der Interessent sieht Ihre Notiz und kann erneut einreichen.",
  "The record this task points to can't be found. Only the task's own details are shown.": "Der Datensatz dieser Aufgabe wurde nicht gefunden. Es werden nur die Angaben der Aufgabe angezeigt.",
  "The supplier has the renewal contract. Nothing to do until they sign.": "Der Lieferant hat den Verlängerungsvertrag. Bis zur Unterschrift ist nichts zu tun.",
  "There is no live invitation link. Send a new invitation from Onboarding.": "Es gibt keinen gültigen Einladungslink. Senden Sie eine neue Einladung aus dem Onboarding.",
  "They can't be assigned new work orders until the document is renewed and accepted.": "Bis das Dokument erneuert und angenommen ist, erhält der Lieferant keine neuen Aufträge.",
  "This change was rejected and not applied.": "Diese Änderung wurde abgelehnt und nicht übernommen.",
  "This contract is active.": "Dieser Vertrag ist aktiv.",
  "This contract was not renewed.": "Dieser Vertrag wurde nicht verlängert.",
  "This document is valid.": "Dieses Dokument ist gültig.",
  "This task is about {entity}'s profile as a whole. Open the supplier to work on it.": "Diese Aufgabe betrifft das gesamte Profil von {entity}. Öffnen Sie den Lieferanten, um daran zu arbeiten.",
  "Ticket": "Ticket",
  "Verify before endorsing": "Vor dem Befürworten prüfen",
  "Waiting for signature": "Wartet auf Unterschrift",
  "Was due yesterday · {date}": "War gestern fällig · {date}",
  "Was due {n} days ago · {date}": "War vor {n} Tagen fällig · {date}",
  "{date} · {who}": "{date} · {who}",
  "{missing} missing, {rejected} rejected": "{missing} fehlend, {rejected} abgelehnt",
  "{n} days": "{n} Tage",
  "“{note}”": "„{note}“",
  // LYNK-117 gaps: renewal validity, four-eyes reviewer, invitation dates, contract sent date
  "Renewal valid until": "Erneuerung gültig bis",
  "Not stated on the upload": "Beim Upload nicht angegeben",
  "First review": "Erstprüfung",
  "{who} · {date}": "{who} · {date}",
  "Endorsed — first review": "Befürwortet — Erstprüfung",
  "You did the first review. Another approver must give final approval.":
    "Sie haben die Erstprüfung durchgeführt. Die finale Freigabe muss eine andere Person erteilen.",
  "Rejected: {reason} The change was not applied.": "Abgelehnt: {reason} Die Änderung wurde nicht übernommen.",
  "Reject {supplier}'s change?": "Änderung von {supplier} ablehnen?",
  "The current values stay in place. Your reason is kept with the request.":
    "Die aktuellen Werte bleiben bestehen. Ihr Grund wird bei der Anfrage gespeichert.",
  "Last reminder": "Letzte Erinnerung",
  "None sent yet": "Noch keine gesendet",
  "{n} days ago": "vor {n} Tagen",
  "Today · {date}": "Heute · {date}",
  "Yesterday · {date}": "Gestern · {date}",
  "{n} days ago · {date}": "vor {n} Tagen · {date}",
  "Change contact email": "Kontakt-E-Mail ändern",
  "Save email": "E-Mail speichern",
  "Contact email updated": "Kontakt-E-Mail aktualisiert",
  "Reminders for {company} go to the new address. The invitation link stays the same.":
    "Erinnerungen an {company} gehen an die neue Adresse. Der Einladungslink bleibt gleich.",
  "New contract sent": "Neuer Vertrag gesendet",
  "New contract sent {date}, waiting for signature": "Neuer Vertrag am {date} gesendet, wartet auf Unterschrift",
  // Supplier profile (LYNK-114)
  "1 document declined, expired or missing": "1 Dokument abgelehnt, abgelaufen oder fehlend",
  "{count} documents declined, expired or missing": "{count} Dokumente abgelehnt, abgelaufen oder fehlend",
  "1 document expiring": "1 Dokument läuft ab",
  "{count} documents expiring": "{count} Dokumente laufen ab",
  "Contract {ref} expires {date}": "Vertrag {ref} läuft am {date} ab",
  "No approved payout account valid today": "Heute kein freigegebenes Auszahlungskonto gültig",
  "Orderable": "Bestellbar",
  "Orderable — all {count} group companies": "Bestellbar — alle {count} Konzerngesellschaften",
  "Orderable for {count} of {total} group companies": "Bestellbar für {count} von {total} Konzerngesellschaften",
  "Not orderable — blocked": "Nicht bestellbar — gesperrt",
  "Not orderable until {date} — inactive": "Nicht bestellbar bis {date} — inaktiv",
  "Not orderable yet — onboarding step {step} of {total}": "Noch nicht bestellbar — Onboarding-Schritt {step} von {total}",
  "Current step: {label}": "Aktueller Schritt: {label}",
  "Automatic block · since {date} · lifts automatically when a valid document is approved": "Automatische Sperre · seit {date} · wird aufgehoben, sobald ein gültiges Dokument freigegeben ist",
  "Blocked by {name} · since {date}": "Gesperrt von {name} · seit {date}",
  "Lifts automatically when a valid document is approved": "Wird automatisch aufgehoben, sobald ein gültiges Dokument freigegeben ist",
  "Open documents": "Dokumente öffnen",
  "set by {name}": "gesetzt von {name}",
  "reactivates automatically on {date}": "wird am {date} automatisch reaktiviert",
  "since {date}": "seit {date}",
  "Reactivate now": "Jetzt reaktivieren",
  "Internal · {principal}": "Intern · {principal}",
  "Role": "Rolle",
  "Business partner no.": "Geschäftspartnernr.",
  "— assigned on approval": "— wird bei Freigabe vergeben",
  "Assign owner": "Verantwortliche Person zuweisen",
  "Supplier owner": "Lieferantenverantwortliche/r",
  "Branch": "Niederlassung",
  "{name} (HQ)": "{name} (Hauptsitz)",
  "HQ": "Hauptsitz",
  "Block…": "Sperren…",
  "Unblock": "Entsperren",
  "More actions": "Weitere Aktionen",
  "Set inactive for a period…": "Für einen Zeitraum inaktiv setzen…",
  "Request data update…": "Datenaktualisierung anfordern…",
  "Internal": "Intern",
  "Activity": "Aktivität",
  "Activity & notes": "Aktivität & Notizen",
  "Principal": "Auftraggeber",
  "Procurement Manager · {company}": "Einkaufsleitung · {company}",
  "Blocked for {company} · {reason}": "Gesperrt für {company} · {reason}",
  "Complete your profile and upload the requested documents.": "Vervollständigen Sie Ihr Profil und laden Sie die angeforderten Dokumente hoch.",
  "Internal comment": "Interner Kommentar",
  "Missing document": "Fehlendes Dokument",
  "No new orders from {principal}. Reason: {reason}. Contact them for details.": "Keine neuen Aufträge von {principal}. Grund: {reason}. Für Details wenden Sie sich an {principal}.",
  "No new orders. A required document is missing. Upload a valid document and the block is lifted automatically.": "Keine neuen Aufträge. Ein erforderliches Dokument fehlt. Laden Sie ein gültiges Dokument hoch, dann wird die Sperre automatisch aufgehoben.",
  "No new orders. Required document missing: {doc}. Upload a valid document and the block is lifted automatically.": "Keine neuen Aufträge. Erforderliches Dokument fehlt: {doc}. Laden Sie ein gültiges Dokument hoch, dann wird die Sperre automatisch aufgehoben.",
  "Onboarding in progress": "Onboarding läuft",
  "Only visible to your company.": "Nur für Ihr Unternehmen sichtbar.",
  "Paused": "Pausiert",
  "Paused until {date}": "Pausiert bis {date}",
  "Reason: {reason}.": "Grund: {reason}.",
  "Reason: {reason}. Orders resume automatically on {date}.": "Grund: {reason}. Aufträge sind ab {date} automatisch wieder möglich.",
  "Sign in as": "Anmelden als",
  "Supplier · {company}": "Lieferant · {company}",
  "The supplier sees the reason, not this comment.": "Der Lieferant sieht den Grund, nicht diesen Kommentar.",
  "View your principals": "Ihre Auftraggeber ansehen",
  "blocked": "gesperrt",
  "blocked automatically": "automatisch gesperrt",
  "blocked for one group company": "für eine Konzerngesellschaft gesperrt",
  "prospect": "Interessent",
  "{principal} has blocked new orders": "{principal} hat neue Aufträge gesperrt",
  "{principal}: blocked for some group companies": "{principal}: für einzelne Konzerngesellschaften gesperrt",
  "{principal}: orders paused": "{principal}: Aufträge pausiert",
  "Add note": "Notiz hinzufügen",
  "Attach file": "Datei anhängen",
  "Delete note": "Notiz löschen",
  "Delete this note?": "Diese Notiz löschen?",
  "Edit note": "Notiz bearbeiten",
  "Internal note": "Interne Notiz",
  "Internal note deleted": "Interne Notiz gelöscht",
  "No notes yet.": "Noch keine Notizen.",
  "Note added.": "Notiz hinzugefügt.",
  "Notes": "Notizen",
  "Open contract": "Vertrag öffnen",
  "Pin": "Anheften",
  "Pin to the top": "Oben anheften",
  "Pinned": "Angeheftet",
  "Pinned notes": "Angeheftete Notizen",
  "Remove {name}": "{name} entfernen",
  "The note disappears for everyone at your company. Activity & notes records that it was deleted.": "Die Notiz verschwindet für alle in Ihrem Unternehmen. Aktivität & Notizen hält fest, dass sie gelöscht wurde.",
  "Unpin": "Lösen",
  "Write a note for your team…": "Notiz für Ihr Team schreiben…",
  "edited": "bearbeitet",
  "Contracts & single price agreements · {count}": "Verträge & Einzelpreisvereinbarungen · {count}",
  "Title": "Titel",
  "Days left": "Resttage",
  "First approval for {doc}": "Erste Freigabe für {doc}",
  "Update requested for {doc}": "Aktualisierung für {doc} angefordert",
  "Upload requested for {doc}": "Upload für {doc} angefordert",
  "Document approved: {doc}": "Dokument freigegeben: {doc}",
  "Document rejected: {doc}": "Dokument abgelehnt: {doc}",
  "Approve · {n} of 2": "Freigeben · {n} von 2",
  "Approved (second approval)": "Freigegeben (zweite Freigabe)",
  "Approved. No decision needed.": "Freigegeben. Keine Entscheidung nötig.",
  "Check result": "Prüfergebnis",
  "Current version": "Aktuelle Version",
  "Data does not match company data": "Daten passen nicht zu den Firmendaten",
  "Document not found.": "Dokument nicht gefunden.",
  "Document preview": "Dokumentvorschau",
  "Document {n} of {total}": "Dokument {n} von {total}",
  "Document {n} of {total} · {count} need review": "Dokument {n} von {total} · {count} zu prüfen",
  "Due date (optional)": "Fällig bis (optional)",
  "Expired on {date}. Requirement not met; counts against compliance.": "Abgelaufen am {date}. Anforderung nicht erfüllt; zählt gegen die Compliance.",
  "Expired on {date}. The supplier is blocked automatically until a valid document is approved.": "Abgelaufen am {date}. Der Lieferant ist automatisch gesperrt, bis ein gültiges Dokument freigegeben ist.",
  "Final. The supplier cannot resubmit this file and is informed with the reason.": "Endgültig. Der Lieferant kann diese Datei nicht erneut einreichen und wird mit dem Grund informiert.",
  "First approval": "Erste Freigabe",
  "First approval by {name}": "Erste Freigabe durch {name}",
  "Forged or manipulated": "Gefälscht oder manipuliert",
  "Four-eyes": "Vier-Augen-Prinzip",
  "Issued to another company": "Auf ein anderes Unternehmen ausgestellt",
  "Message to the supplier": "Nachricht an den Lieferanten",
  "Missing signature or stamp": "Unterschrift oder Stempel fehlt",
  "No expiry": "Kein Ablaufdatum",
  "No file uploaded yet.": "Noch keine Datei hochgeladen.",
  "No history yet.": "Noch kein Verlauf.",
  "Not accepted under our policy": "Nach unserer Richtlinie nicht zulässig",
  "Reject document": "Dokument ablehnen",
  "Request upload": "Upload anfordern",
  "Required by {principal}": "Gefordert von {principal}",
  "Requirement": "Anforderung",
  "Two approvals needed": "Zwei Freigaben nötig",
  "Unreadable or incomplete": "Unleserlich oder unvollständig",
  "Update requested": "Aktualisierung angefordert",
  "Update requested for {doc}. The supplier got a task.": "Aktualisierung für {doc} angefordert. Der Lieferant hat eine Aufgabe erhalten.",
  "Upload requested": "Upload angefordert",
  "Upload requested for {doc}.": "Upload für {doc} angefordert.",
  "Wrong document type": "Falscher Dokumenttyp",
  "You gave the first approval. A second person has to approve.": "Sie haben die erste Freigabe erteilt. Eine zweite Person muss freigeben.",
  "{doc} approved.": "{doc} freigegeben.",
  "{doc} rejected.": "{doc} abgelehnt.",
  "{doc}: first approval saved, waiting for a second person.": "{doc}: erste Freigabe gespeichert, wartet auf eine zweite Person.",
  "{done} All documents are reviewed.": "{done} Alle Dokumente sind geprüft.",
  "{done} Next: {doc}.": "{done} Weiter: {doc}.",
  "{size} · not submitted yet": "{size} · noch nicht eingereicht",
  "{status}. Waiting for the supplier.": "{status}. Wartet auf den Lieferanten.",
  "Manual review passed": "Manuelle Prüfung bestanden",
  "Four-eyes approval complete": "Vier-Augen-Freigabe abgeschlossen",
  "Requested from supplier": "Beim Lieferanten angefordert",
  "Manual review": "Manuelle Prüfung",
  "Resubmitted by supplier": "Vom Lieferanten erneut eingereicht",
  "Only visible to {principal}": "Nur sichtbar für {principal}",
  "From SAP, read-only": "Aus SAP, schreibgeschützt",
  "SAP": "SAP",
  "Synced · {date}": "Synchronisiert · {date}",
  "Synced": "Synchronisiert",
  "Sync error": "Synchronisierungsfehler",
  "Not connected": "Nicht verbunden",
  "Not created yet": "Noch nicht angelegt",
  "ID no. 2": "ID-Nr. 2",
  "Team code": "Teamcode",
  "Business partner and creditor numbers are created when the prospect is approved.":
    "Geschäftspartner- und Kreditorennummern werden bei der Freigabe des Interessenten angelegt.",
  "ERP sync": "ERP-Synchronisierung",
  "SEPA mandates": "SEPA-Mandate",
  "Active (B2B)": "Aktiv (B2B)",
  "Numbers come from SAP and are read-only here. Status per company is shown under the header.":
    "Die Nummern kommen aus SAP und sind hier schreibgeschützt. Der Status je Gesellschaft steht unter der Kopfzeile.",
  "Not classified yet.": "Noch nicht klassifiziert.",
  "Additional fields": "Zusatzfelder",
  "No fields defined by {principal}.": "Keine Felder von {principal} definiert.",
  "Edit classification": "Klassifizierung bearbeiten",
  "Changes are logged in Activity & notes.": "Änderungen werden unter Aktivität & Notizen protokolliert.",
  "Not set": "Nicht gesetzt",
  "Save": "Speichern",
  "Classification updated": "Klassifizierung aktualisiert",
  "Open tasks · {count}": "Offene Aufgaben · {count}",
  "Mine": "Meine",
  "Show fewer": "Weniger anzeigen",
  "1 document needs review": "1 Dokument muss geprüft werden",
  "{count} documents need review": "{count} Dokumente müssen geprüft werden",
  "New bank account waiting for approval": "Neues Bankkonto wartet auf Freigabe",
  "Show group companies": "Konzerngesellschaften anzeigen",
  "Hide group companies": "Konzerngesellschaften ausblenden",
  "— {author}, {date}": "— {author}, {date}",
  "+{count} more": "+{count} weitere",
  "Copied to clipboard.": "In die Zwischenablage kopiert.",
  "Copying failed.": "Kopieren fehlgeschlagen.",
  "Copy {what}": "{what} kopieren",
  "Copy": "Kopieren",
  "Company phone": "Firmentelefon",
  "Company e-mail": "Firmen-E-Mail",
  "Block": "Sperren",
  "Block for {company}": "Für {company} sperren",
  "Unblock for {company}": "Für {company} entsperren",
  "Blocks new orders for this group company only. Other group companies are not affected.":
    "Sperrt neue Aufträge nur für diese Konzerngesellschaft. Andere Konzerngesellschaften sind nicht betroffen.",
  "New orders become possible again for this group company.": "Neue Aufträge sind für diese Konzerngesellschaft wieder möglich.",
  "Block for this company": "Für diese Gesellschaft sperren",
  "Blocked for {company}": "Für {company} gesperrt",
  "Unblocked for {company}": "Für {company} entsperrt",
  "Needs attention · {count}": "Handlungsbedarf · {count}",
  "Nothing needs your attention.": "Nichts erfordert Ihre Aufmerksamkeit.",
  "approved": "freigegeben",
  "expiring or in review": "laufen ab oder in Prüfung",
  "declined, expired or missing": "abgelehnt, abgelaufen oder fehlend",
  "No contracts yet. Contracts are sent after approval.": "Noch keine Verträge. Verträge werden nach der Freigabe versendet.",
  "{type} · until {date}": "{type} · bis {date}",
  "Key contacts": "Wichtige Kontakte",
  "All contacts": "Alle Kontakte",
  "No contact for this branch": "Kein Kontakt für diese Niederlassung",
  "Recent activity": "Letzte Aktivitäten",
  "Open": "Öffnen",
  "No activity yet.": "Noch keine Aktivität.",
  "No company data recorded yet.": "Noch keine Firmendaten erfasst.",
  "Missing · required": "Fehlt · Pflichtfeld",
  "{value} · from HQ": "{value} · vom Hauptsitz",
  "Legal form": "Rechtsform",
  "Industry": "Branche",
  "Tax number": "Steuernummer",
  "Commercial register": "Handelsregister",
  "Tax & register": "Steuer & Register",
  "At least one of VAT ID, tax number or register is required": "Mindestens USt-IdNr., Steuernummer oder Handelsregister ist erforderlich",
  "E-mail": "E-Mail",
  "Correspondence language": "Korrespondenzsprache",
  "German": "Deutsch",
  "Viewing branch {name}. Grey values are inherited from head office until the branch overrides them.": "Niederlassung {name}. Graue Werte stammen vom Hauptsitz, bis die Niederlassung sie überschreibt.",
  "Maintained by supplier": "Vom Lieferanten gepflegt",
  "Request update": "Aktualisierung anfordern",
  "Address & company contact": "Adresse & Firmenkontakt",
  "Company channels, not a person. Personal contacts are listed below.": "Firmenkanäle, keine Person. Persönliche Kontakte stehen unten.",
  "Bank accounts": "Bankkonten",
  "At least one bank account is required.": "Mindestens ein Bankkonto ist erforderlich.",
  "Purpose": "Zweck",
  "Account holder": "Kontoinhaber",
  "IBAN": "IBAN",
  "Bank": "Bank",
  "open": "offen",
  "Waiting for approval · {given} of {required}": "Wartet auf Freigabe · {given} von {required}",
  "Bank accounts are kept at head office and apply to all branches.": "Bankkonten werden am Hauptsitz geführt und gelten für alle Niederlassungen.",
  "Payout": "Auszahlung",
  "Direct debit": "Lastschrift",
  "Contacts · {count}": "Kontakte · {count}",
  "At least one contact is required for this branch.": "Für diese Niederlassung ist mindestens ein Kontakt erforderlich.",
  "Function": "Funktion",
  "ext. {n}": "Durchwahl {n}",
  "Mobile {n}": "Mobil {n}",
  "Orders & dispatch": "Aufträge & Disposition",
  "Accounting": "Buchhaltung",
  "Management": "Geschäftsführung",
  "Emergency": "Notdienst",
  "Legal": "Recht",
  "Managing Director": "Geschäftsführer/in",
  "24/7 dispatch": "24/7-Disposition",
  "Contract Manager": "Vertragsmanagement",
  "Lawyer (external)": "Rechtsanwalt (extern)",
  "Branch Manager": "Niederlassungsleitung",
  "Dispatcher": "Disposition",
  "Supplier Manager": "Lieferantenmanager/in",
  "Branches · {count}": "Niederlassungen · {count}",
  "Viewing": "Wird angezeigt",
  "Completed": "Abgeschlossen",
  "Services in the {principal} marketplace": "Leistungen im Marktplatz von {principal}",
  "At least one service is required.": "Mindestens eine Leistung ist erforderlich.",
  "Category": "Kategorie",
  "Pricing": "Preismodell",
  "Price": "Preis",
  "Available": "Verfügbar",
  "Servicing regions": "Einsatzgebiete",
  "Hourly rate": "Stundensatz",
  "As per contract": "Laut Vertrag",
  "As per contract (SPA Bau Bayern 2026)": "Laut Vertrag (SPA Bau Bayern 2026)",
  "per hour": "pro Stunde",
  "Concrete formwork": "Betonschalung",
  "Steel erection": "Stahlbau-Montage",
  "Scaffold supply": "Gerüststellung",
  "Safety barriers": "Absperrungen",
  "Required documents · {principal} requirements": "Erforderliche Dokumente · Anforderungen von {principal}",
  "Next expiry: {document} · {date}": "Nächster Ablauf: {document} · {date}",
  "No contracts yet.": "Noch keine Verträge.",
  "Number": "Nummer",
  "No relation with this supplier yet.": "Noch keine Beziehung zu diesem Lieferanten.",
  "Only visible to {principal}. Never shown to the supplier or to other principals.": "Nur für {principal} sichtbar. Wird weder dem Lieferanten noch anderen Auftraggebern angezeigt.",
  "Group companies · {count}": "Konzerngesellschaften · {count}",
  "Group companies are set up when the prospect is approved.": "Konzerngesellschaften werden bei der Freigabe des Interessenten angelegt.",
  "Group company": "Konzerngesellschaft",
  "ERP": "ERP",
  "Creditor no.": "Kreditorennr.",
  "Debtor no.": "Debitorennr.",
  "{status} · supplier level": "{status} · Lieferantenebene",
  "Classification": "Klassifizierung",
  "Segmentation": "Segmentierung",
  "Premium": "Premium",
  "Internal notes": "Interne Notizen",
  "No notes.": "Keine Notizen.",
  "Filter activity": "Aktivität filtern",
  "Data changes": "Datenänderungen",
  "Creditor": "Kreditor",
  "Debtor": "Debitor",
  "Creditor & debtor": "Kreditor & Debitor",
  "Inactive": "Inaktiv",
  "Block {company}": "{company} sperren",
  "Unblock {company}": "{company} entsperren",
  "Reactivate {company}": "{company} reaktivieren",
  "Set inactive for a period": "Für einen Zeitraum inaktiv setzen",
  "Request data update": "Datenaktualisierung anfordern",
  "Blocks new orders for all group companies. Open orders are not cancelled.": "Sperrt neue Bestellungen für alle Konzerngesellschaften. Offene Bestellungen werden nicht storniert.",
  "New orders become possible again for all active group companies.": "Neue Bestellungen sind für alle aktiven Konzerngesellschaften wieder möglich.",
  "Ends the inactive period now instead of on its end date.": "Beendet den inaktiven Zeitraum jetzt statt am Enddatum.",
  "No new orders until the date. Reactivates automatically on that date.": "Keine neuen Bestellungen bis zum Datum. Wird an diesem Datum automatisch reaktiviert.",
  "The supplier gets a task in their portal.": "Der Lieferant erhält eine Aufgabe in seinem Portal.",
  "Saving failed.": "Speichern fehlgeschlagen.",
  "Inactive until": "Inaktiv bis",
  "What should the supplier update?": "Was soll der Lieferant aktualisieren?",
  "Reason": "Grund",
  "Reason for unblocking": "Grund für die Entsperrung",
  "Select a reason": "Grund auswählen",
  "Message": "Nachricht",
  "Comment": "Kommentar",
  "Block supplier": "Lieferant sperren",
  "Set inactive": "Inaktiv setzen",
  "Quality issues": "Qualitätsmängel",
  "Compliance violation": "Compliance-Verstoß",
  "Payment or fraud suspicion": "Zahlungs- oder Betrugsverdacht",
  "Contract breach": "Vertragsbruch",
  "Issue resolved": "Problem behoben",
  "Blocked by mistake": "Irrtümlich gesperrt",
  "Company holidays": "Betriebsferien",
  "Capacity limit": "Kapazitätsgrenze",
  "Company data": "Firmendaten",
  "Services & coverage": "Leistungen & Einsatzgebiete",
  "Supplier blocked": "Lieferant gesperrt",
  "Supplier unblocked": "Lieferant entsperrt",
  "Reactivated manually": "Manuell reaktiviert",
  "Owner removed": "Verantwortliche Person entfernt",
  "Data update requested": "Datenaktualisierung angefordert",
  "Set inactive until {date}": "Inaktiv gesetzt bis {date}",
  "Owner set to {name}": "Verantwortlich: {name}",
  "Supplier blocked for {company}": "Lieferant gesperrt für {company}",
};

const STORAGE_KEY = "lynk-lang";

/** Values substituted into `{placeholder}` slots in a string. */
export type TVars = Record<string, string | number>;

export interface I18nValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  /**
   * Translate a source string. `{name}`-style placeholders let the translation
   * put interpolated values where that language's grammar needs them, instead of
   * concatenating fragments.
   */
  t: (source: string, vars?: TVars) => string;
}

function readStoredLang(): Lang {
  try {
    return localStorage.getItem(STORAGE_KEY) === "de" ? "de" : "en";
  } catch {
    return "en";
  }
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(readStoredLang);

  // Screen readers, hyphenation and the browser's translate prompt read the
  // page language from <html lang>, so it follows the switcher.
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    // Remembered for this user going forward. Storage location (profile vs.
    // browser) is an engineering decision — browser localStorage for now.
    try {
      localStorage.setItem(STORAGE_KEY, l);
    } catch {
      /* storage unavailable — session-only is fine */
    }
  }, []);

  const t = useCallback(
    (source: string, vars?: TVars) => {
      const template = lang === "de" ? DE[source] ?? source : source;
      if (!vars) return template;
      return template.replace(/\{(\w+)\}/g, (match, key: string) =>
        key in vars ? String(vars[key]) : match
      );
    },
    [lang]
  );

  return <I18nContext.Provider value={{ lang, setLang, t }}>{children}</I18nContext.Provider>;
}
