-- Lynk prototype seed data
-- Run this AFTER schema.sql, in the Supabase SQL editor.
--
-- Contents: the 10 suppliers already used in reviewed/known test scenarios
-- (BauParts, Riedel, Zimmer, etc. — unchanged, same ids/names/story beats)
-- plus 20 new suppliers designed to cover every stage / compliance / doc /
-- contract / data-governance / onboarding status the UI knows how to render,
-- so a usability test has enough variety to poke at every ticket type.
--
-- Re-running this file is safe — it truncates first.

truncate table activity_log, supplier_notes, supplier_relations, supplier_associates, catalogue_suppliers, catalogues, onboarding_cases,
  data_governance_requests, contracts, supplier_docs, tickets, suppliers, users
  restart identity cascade;

-- ─────────────────────────────────────────────────────────────────────────
-- USERS — procurement staff tasks can be assigned to (two teams).
-- Sabine Müller is the current user (PROCUREMENT_MANAGER_ID in src/lib/principal.ts).
-- Mirrors USERS in src/data.ts.
-- ─────────────────────────────────────────────────────────────────────────

insert into users (id, name, email, team, avatar_initials, avatar_url) values
('u-sabine-mueller','Sabine Müller','sabine.mueller@urbanhabitat-management.de','Procurement North','SM',null),
('u-jonas-becker','Jonas Becker','jonas.becker@urbanhabitat-management.de','Procurement North','JB',null),
('u-leonie-hartmann','Leonie Hartmann','leonie.hartmann@urbanhabitat-management.de','Procurement North','LH','/avatars/leonie-hartmann.svg'),
('u-maximilian-schaefer','Maximilian Schäfer-Oberhuber','maximilian.schaefer@urbanhabitat-management.de','Procurement North','MS',null),
('u-katharina-wiedemann','Katharina Wiedemann-Lechner','katharina.wiedemann@urbanhabitat-management.de','Procurement South','KW',null),
('u-florian-brandstaetter','Florian Brandstätter','florian.brandstaetter@urbanhabitat-management.de','Procurement South','FB',null),
('u-aylin-demir','Aylin Demir','aylin.demir@urbanhabitat-management.de','Procurement South','AD',null),
('u-tobias-huber','Tobias Huber','tobias.huber@urbanhabitat-management.de','Procurement South','TH',null);

-- ─────────────────────────────────────────────────────────────────────────
-- SUPPLIERS (30 total: 8 Prospect, 22 Supplier)
-- ─────────────────────────────────────────────────────────────────────────

insert into suppliers (id, name, stage, trade, region, compliance, rating, open_tickets, contacts, regions_served, capabilities, vat_id, iban, address, last_active) values
-- ── existing 10 (unchanged) ──
('novak', 'Novak Installationstechnik', 'Prospect', 'Electrical', 'Bavaria', '—', null, 1,
  '[{"name":"Josef Novak","role":"Owner","email":"josef@novak-installation.de","phone":"+49 89 1234 001","primary":true}]',
  '{Bavaria}', '{"Electrical installation"}', null, null, null, '14 days ago'),
('werner', 'Werner & Co KG', 'Prospect', 'HVAC', 'Baden-Württemberg', '—', null, 0,
  '[{"name":"Annika Werner","role":"Owner","email":"annika@werner-co.de","phone":"+49 711 1234 002","primary":true}]',
  '{Baden-Württemberg}', '{HVAC}', null, null, null, '3 days ago'),
('bauer', 'Bauer Sanitär GmbH', 'Prospect', 'Plumbing', 'NRW', '—', null, 1,
  '[{"name":"Klaus Bauer","role":"Owner","email":"klaus@bauer-sanitaer.de","phone":"+49 211 1234 003","primary":true}]',
  '{NRW}', '{Plumbing}', null, null, null, '31 days ago'),
('bauparts', 'BauParts GmbH', 'Supplier', 'Construction', 'Bavaria', 'Pending Review', 74, 4,
  '[{"name":"Laura Heinz","role":"Procurement Lead","email":"laura.heinz@bauparts.de","phone":"+49 89 4521 3300","primary":true},{"name":"Klaus Bauer","role":"Finance Director","email":"k.bauer@bauparts-gmbh.de","phone":"+49 89 4521 3310"}]',
  '{Bavaria,"Baden-Württemberg"}', '{"Concrete formwork","Steel erection","Scaffold supply","Safety barriers"}',
  'DE289347821', '•••• •••• •••• •••• 130 00', 'Industriestraße 44, 80807 München', '2 days ago'),
('techparts', 'TechParts Europa AG', 'Supplier', 'Electronics', 'Hesse', 'Fully Compliant', 92, 1,
  '[{"name":"Stefan Gruber","role":"Procurement Lead","email":"stefan.gruber@techparts.eu","phone":"+49 69 1234 004","primary":true}]',
  '{Hesse,Bavaria}', '{"Electronics assembly"}', null, null, null, '1 day ago'),
('riedel', 'Riedel Fertigungen GmbH', 'Supplier', 'Manufacturing', 'Saxony', 'Blocked', 58, 3,
  '[{"name":"Petra Riedel","role":"Owner","email":"petra.riedel@riedel-fertigungen.de","phone":"+49 341 1234 005","primary":true}]',
  '{Saxony}', '{"Precision manufacturing"}', null, null, null, '8 days ago'),
('heckmann', 'Heckmann & Söhne GmbH', 'Supplier', 'Logistics', 'NRW', 'Fully Compliant', 89, 0,
  '[{"name":"Tobias Heckmann","role":"Owner","email":"tobias@heckmann-soehne.de","phone":"+49 211 1234 006","primary":true}]',
  '{NRW,Hesse}', '{"Freight logistics"}', 'DE305817442', null, 'Industriestraße 48, 40231 Düsseldorf, Germany', '5 days ago'),
('muellerlogistik', 'Müller Logistik KG', 'Supplier', 'Logistics', 'Bavaria', 'Pending Review', 71, 3,
  '[{"name":"Frank Müller","role":"Owner","email":"frank@mueller-logistik.de","phone":"+49 89 1234 007","primary":true}]',
  '{Bavaria}', '{Warehousing,Freight}', null, null, null, '7 days ago'),
('schmidt', 'Schmidt Consulting GmbH', 'Supplier', 'Consulting', 'Berlin', 'Fully Compliant', 97, 0,
  '[{"name":"Birgit Schmidt","role":"Owner","email":"birgit@schmidt-consulting.de","phone":"+49 30 1234 008","primary":true}]',
  '{"All Germany"}', '{"Process consulting"}', null, null, null, '12 days ago'),
('zimmer', 'Zimmer IT Services', 'Supplier', 'IT Services', 'Hamburg', 'Action Required', 80, 2,
  '[{"name":"Dominik Zimmer","role":"Owner","email":"dominik@zimmer-it.de","phone":"+49 40 1234 009","primary":true}]',
  '{Hamburg}', '{"IT support"}', null, null, null, '2 days ago'),

-- ── 5 new Prospects ──
('sommer', 'Sommer Fenstertechnik', 'Prospect', 'Windows & Glazing', 'Hesse', '—', null, 1,
  '[{"name":"Renate Sommer","role":"Owner","email":"renate@sommer-fenster.de","phone":"+49 69 1234 010","primary":true}]',
  '{Hesse}', '{Glazing}', null, null, null, '5 days ago'),
('kraemer', 'Krämer Kälteanlagen', 'Prospect', 'HVAC', 'NRW', '—', null, 1,
  '[{"name":"Uwe Krämer","role":"Owner","email":"uwe@kraemer-kaelte.de","phone":"+49 211 1234 011","primary":true}]',
  '{NRW}', '{Refrigeration}', null, null, null, '9 days ago'),
('baumann', 'Baumann Trockenbau', 'Prospect', 'Drywall', 'Berlin', '—', null, 1,
  '[{"name":"Sandra Baumann","role":"Owner","email":"sandra@baumann-trockenbau.de","phone":"+49 30 1234 012","primary":true}]',
  '{Berlin}', '{Drywall}', null, null, null, '40 days ago'),
('ziegler', 'Ziegler Bodenbeläge', 'Prospect', 'Flooring', 'Bavaria', '—', null, 1,
  '[{"name":"Martin Ziegler","role":"Owner","email":"martin@ziegler-boeden.de","phone":"+49 89 1234 013","primary":true}]',
  '{Bavaria}', '{Flooring}', null, null, null, '1 day ago'),
('vogt', 'Vogt Sicherheitstechnik', 'Prospect', 'Security Systems', 'Hamburg', '—', null, 1,
  '[{"name":"Nadine Vogt","role":"Owner","email":"nadine@vogt-sicherheit.de","phone":"+49 40 1234 014","primary":true}]',
  '{Hamburg}', '{"Security systems"}', null, null, null, '20 days ago'),

-- ── 12 new Suppliers ──
('vogel', 'Vogel Dachtechnik GmbH', 'Supplier', 'Roofing', 'NRW', 'Fully Compliant', 95, 0,
  '[{"name":"Hans Vogel","role":"Owner","email":"hans@vogel-dach.de","phone":"+49 211 1234 015","primary":true}]',
  '{NRW}', '{"Roof installation","Storm damage repair"}', null, null, null, '3 days ago'),
('krueger', 'Krüger Elektro GmbH', 'Supplier', 'Electrical', 'Hesse', 'Pending Review', 68, 2,
  '[{"name":"Bernd Krüger","role":"Procurement Lead","email":"bernd@krueger-elektro.de","phone":"+49 69 1234 016","primary":true}]',
  '{Hesse}', '{"Electrical installation","Panel upgrades"}', null, null, null, '1 day ago'),
('fischer', 'Fischer Haustechnik GmbH', 'Supplier', 'HVAC', 'Bavaria', 'Fully Compliant', 91, 0,
  '[{"name":"Claudia Fischer","role":"Owner","email":"claudia@fischer-haustechnik.de","phone":"+49 89 1234 017","primary":true}]',
  '{Bavaria}', '{"HVAC installation"}', null, null, null, '6 days ago'),
('steinbach', 'Steinbach Bau GmbH', 'Supplier', 'Construction', 'Saxony', 'Blocked', 45, 3,
  '[{"name":"Jürgen Steinbach","role":"Owner","email":"juergen@steinbach-bau.de","phone":"+49 341 1234 018","primary":true}]',
  '{Saxony}', '{"General construction"}', null, null, null, '15 days ago'),
('lindemann', 'Lindemann Trockenbau GmbH', 'Supplier', 'Drywall', 'Berlin', 'Action Required', 77, 1,
  '[{"name":"Katrin Lindemann","role":"Owner","email":"katrin@lindemann-trockenbau.de","phone":"+49 30 1234 019","primary":true}]',
  '{Berlin}', '{Drywall,Insulation}', null, null, null, '4 days ago'),
('brandt', 'Brandt Malerbetrieb', 'Supplier', 'Painting', 'Bavaria', 'Fully Compliant', 88, 0,
  '[{"name":"Michael Brandt","role":"Owner","email":"michael@brandt-maler.de","phone":"+49 89 1234 020","primary":true}]',
  '{Bavaria}', '{"Interior painting","Facade painting"}', null, null, null, '2 days ago'),
('wolff', 'Wolff Gerüstbau GmbH', 'Supplier', 'Scaffolding', 'NRW', 'Pending Review', 72, 2,
  '[{"name":"Peter Wolff","role":"Finance Director","email":"peter@wolff-geruest.de","phone":"+49 211 1234 021","primary":true}]',
  '{NRW}', '{"Scaffolding setup"}', 'DE774213890', '•••• •••• •••• •••• 220 00', 'Ruhrstraße 12, 44135 Dortmund', '2 days ago'),
('hoffmann', 'Hoffmann Gartenbau GmbH', 'Supplier', 'Landscaping', 'Baden-Württemberg', 'Fully Compliant', 90, 0,
  '[{"name":"Sabine Hoffmann","role":"Owner","email":"sabine@hoffmann-garten.de","phone":"+49 711 1234 022","primary":true}]',
  '{"Baden-Württemberg"}', '{Landscaping}', null, null, null, '9 days ago'),
('schuster', 'Schuster Rohrtechnik GmbH', 'Supplier', 'Piping', 'Hesse', 'Pending Review', 69, 1,
  '[{"name":"Anna Schuster","role":"Owner","email":"anna@schuster-rohr.de","phone":"+49 69 1234 023","primary":true}]',
  '{Hesse}', '{"Pipe installation","Pressure testing"}', null, null, null, '3 days ago'),
('krause', 'Krause Zimmerei GmbH', 'Supplier', 'Carpentry', 'Bavaria', 'Fully Compliant', 85, 0,
  '[{"name":"Wolfgang Krause","role":"Owner","email":"wolfgang@krause-zimmerei.de","phone":"+49 89 1234 024","primary":true}]',
  '{Bavaria}', '{Carpentry,"Roof framing"}', null, null, null, '11 days ago'),
('keller', 'Keller Renovierungen GmbH', 'Supplier', 'Renovation', 'Berlin', 'Fully Compliant', 82, 0,
  '[{"name":"Julia Keller","role":"Owner","email":"julia@keller-renovierung.de","phone":"+49 30 1234 025","primary":true}]',
  '{Berlin}', '{Renovation}', null, null, null, '6 days ago'),
('thiel', 'Thiel Metallbau GmbH', 'Supplier', 'Manufacturing', 'Saxony', 'Blocked', 55, 2,
  '[{"name":"Robert Thiel","role":"Owner","email":"robert@thiel-metallbau.de","phone":"+49 341 1234 026","primary":true}]',
  '{Saxony}', '{"Steel fabrication"}', null, null, null, '3 days ago'),

-- ── 3 new Suppliers (work orders via Enable, see wo_system below) ──
('neumann', 'Neumann Sicherheitsdienst GmbH', 'Supplier', 'Security Services', 'Berlin', 'Fully Compliant', 93, 0,
  '[{"name":"Thomas Neumann","role":"Owner","email":"thomas@neumann-sicherheit.de","phone":"+49 30 1234 027","primary":true}]',
  '{Berlin}', '{"Site security"}', null, null, null, '4 days ago'),
('lang', 'Lang Gebäudereinigung GmbH', 'Supplier', 'Cleaning Services', 'Hamburg', 'Action Required', 61, 2,
  '[{"name":"Monika Lang","role":"Owner","email":"monika@lang-reinigung.de","phone":"+49 40 1234 028","primary":true}]',
  '{Hamburg}', '{"Facility cleaning"}', null, null, null, '1 day ago'),
('peters', 'Peters Facility Management GmbH', 'Supplier', 'Facility Management', 'NRW', 'Fully Compliant', 87, 0,
  '[{"name":"Andreas Peters","role":"Owner","email":"andreas@peters-fm.de","phone":"+49 211 1234 029","primary":true}]',
  '{NRW}', '{"Facility management"}', null, null, null, '7 days ago');

-- WO management system (UX sync, 20 Nov 2026). Mirrors
-- migrations/2026-11-19_wo_system_demo_values.sql: Enable for the former
-- Service Providers, SAP for TechParts and Riedel, an existing
-- system from WO_SYSTEMS for every other supplier. Prospects stay 'Unknown'
-- and show "—" in the table.
update suppliers set wo_system = 'Enable (Yarowa)'
  where id in ('schmidt', 'zimmer', 'neumann', 'lang', 'peters');
update suppliers set wo_system = 'SAP'
  where id in ('techparts', 'riedel');
with ranked as (
  select id, row_number() over (order by name) - 1 as rn
    from suppliers
   where stage = 'Supplier' and wo_system = 'Unknown'
)
update suppliers s
   set wo_system = (array['Planon','IBM Maximo','Aareon','Yardi','Haufe iX-Haus','MRI Software'])[(r.rn % 6) + 1]
  from ranked r
 where s.id = r.id;

-- ─────────────────────────────────────────────────────────────────────────
-- COMPLIANCE DOCUMENTS
-- ─────────────────────────────────────────────────────────────────────────

insert into supplier_docs (id, supplier_id, supplier_name, trade, document_name, document_category, expiry_date, days_until_expiry, status, auto_notified, status_note, renewal, history) values
('doc-001','riedel','Riedel Fertigungen GmbH','Manufacturing','Public Liability Insurance','Insurance','10 Jun 2026',-8,'blocked','11 May 2026',
  'Riedel Fertigungen GmbH cannot be assigned new work orders until this document is renewed and accepted. A renewal has been uploaded and is awaiting your review.',
  '{"fileName":"riedel_liability_renewal_2026.pdf","fileSize":"1.2 MB","uploadedAt":"13 Jun 2026, 09:44","uploadedBy":"Petra Riedel"}',
  '[{"date":"10 Dec 2025","event":"Document verified — valid","actor":"System","type":"verified"},{"date":"11 Apr 2026","event":"60-day expiry warning triggered","actor":"System","type":"warning"},{"date":"15 Apr 2026","event":"Manual reminder sent","actor":"Sabine Müller","type":"reminder"},{"date":"11 May 2026","event":"30-day auto-notification sent to supplier portal","actor":"System","type":"notification"},{"date":"11 Jun 2026","event":"Document expired — supplier blocked from work orders","actor":"System","type":"blocked"},{"date":"13 Jun 2026","event":"Renewal document uploaded by supplier","actor":"Petra Riedel","type":"upload"}]'),
('doc-002','bauparts','BauParts GmbH','Construction','Conflict Minerals Declaration','Compliance','30 Sep 2026',104,'rejected-resubmit',null,
  'The submitted declaration was rejected during review. BauParts GmbH has been asked to correct and resubmit the document.', null,
  '[{"date":"02 Feb 2026","event":"Document uploaded by supplier","actor":"Jonas Bauer","type":"upload"},{"date":"05 Feb 2026","event":"Rejected — incomplete smelter list","actor":"Sabine Müller","type":"blocked"}]'),
('doc-003','bauparts','BauParts GmbH','Construction','ISO 9001 Certificate','Certification','18 Jul 2026',30,'pending-review','18 Jun 2026',
  'A renewed certificate has been uploaded ahead of expiry and is awaiting your review before it replaces the current version.',
  '{"fileName":"bauparts_iso9001_2026.pdf","fileSize":"860 KB","uploadedAt":"20 Jun 2026, 14:12","uploadedBy":"Jonas Bauer"}',
  '[{"date":"18 Jul 2023","event":"Document verified — valid","actor":"System","type":"verified"},{"date":"18 May 2026","event":"60-day expiry warning triggered","actor":"System","type":"warning"},{"date":"18 Jun 2026","event":"30-day auto-notification sent to supplier portal","actor":"System","type":"notification"},{"date":"20 Jun 2026","event":"Renewal document uploaded by supplier","actor":"Jonas Bauer","type":"upload"}]'),
('doc-004','muellerlogistik','Müller Logistik KG','Logistics','Trade Licence','Licence','6 Aug 2026',49,'warning-60',null,
  'This document expires within 60 days. The supplier has been notified to upload a renewal.', null,
  '[{"date":"06 Aug 2024","event":"Document verified — valid","actor":"System","type":"verified"},{"date":"07 Jun 2026","event":"60-day expiry warning triggered","actor":"System","type":"warning"}]'),
('doc-005','zimmer','Zimmer IT Services','IT Services','Cyber Liability Insurance','Insurance','12 Aug 2026',55,'warning-60',null,
  'This document expires within 60 days. The supplier has been notified to upload a renewal.', null,
  '[{"date":"12 Aug 2025","event":"Document verified — valid","actor":"System","type":"verified"},{"date":"13 Jun 2026","event":"60-day expiry warning triggered","actor":"System","type":"warning"}]'),
('doc-008','werner','Werner & Co KG','Construction','Environmental Permit','Compliance','5 Aug 2026',26,'warning-30','6 Jul 2026',
  'This document expires within 30 days. The 30-day auto-notification has been sent to the supplier portal.', null,
  '[{"date":"05 Aug 2024","event":"Document verified — valid","actor":"System","type":"verified"},{"date":"06 Jun 2026","event":"60-day expiry warning triggered","actor":"System","type":"warning"},{"date":"06 Jul 2026","event":"30-day auto-notification sent to supplier portal","actor":"System","type":"notification"}]'),
('doc-006','bauparts','BauParts GmbH','Construction','Trade Licence','Licence','31 Aug 2026',74,'warning-60',null,
  'This document expires within 60 days. The supplier has been notified to upload a renewal.', null,
  '[{"date":"31 Aug 2024","event":"Document verified — valid","actor":"System","type":"verified"},{"date":"18 Jun 2026","event":"60-day expiry warning triggered","actor":"System","type":"warning"}]'),
('doc-007','techparts','TechParts Europa AG','Electronics','ISO 9001 Certificate','Certification','14 Dec 2026',179,'valid',null,
  'This document is valid and no action is required.', null,
  '[{"date":"14 Dec 2025","event":"Document verified — valid","actor":"System","type":"verified"}]'),

-- new docs for the 20 new suppliers
('doc-009','steinbach','Steinbach Bau GmbH','Construction','Public Liability Insurance','Insurance','25 Jun 2026',-15,'blocked','26 May 2026',
  'Steinbach Bau GmbH cannot be assigned new work orders until this document is renewed and accepted.', null,
  '[{"date":"25 Jun 2025","event":"Document verified — valid","actor":"System","type":"verified"},{"date":"26 Apr 2026","event":"60-day expiry warning triggered","actor":"System","type":"warning"},{"date":"26 May 2026","event":"30-day auto-notification sent to supplier portal","actor":"System","type":"notification"},{"date":"25 Jun 2026","event":"Document expired — supplier blocked from work orders","actor":"System","type":"blocked"}]'),
('doc-010','steinbach','Steinbach Bau GmbH','Construction','Conflict Minerals Declaration','Compliance','15 Oct 2026',119,'rejected-resubmit',null,
  'The submitted declaration was rejected during review. Steinbach Bau GmbH has been asked to correct and resubmit the document.', null,
  '[{"date":"01 Mar 2026","event":"Document uploaded by supplier","actor":"Jürgen Steinbach","type":"upload"},{"date":"04 Mar 2026","event":"Rejected — missing signature page","actor":"Sabine Müller","type":"blocked"}]'),
('doc-011','thiel','Thiel Metallbau GmbH','Manufacturing','Public Liability Insurance','Insurance','7 Jul 2026',-3,'blocked','8 Jun 2026',
  'Thiel Metallbau GmbH cannot be assigned new work orders until this document is renewed and accepted.', null,
  '[{"date":"07 Jul 2025","event":"Document verified — valid","actor":"System","type":"verified"},{"date":"08 May 2026","event":"60-day expiry warning triggered","actor":"System","type":"warning"},{"date":"08 Jun 2026","event":"30-day auto-notification sent to supplier portal","actor":"System","type":"notification"},{"date":"07 Jul 2026","event":"Document expired — supplier blocked from work orders","actor":"System","type":"blocked"}]'),
('doc-012','krueger','Krüger Elektro GmbH','Electrical','ISO 9001 Certificate','Certification','9 Jul 2026',21,'pending-review','9 Jun 2026',
  'A renewed certificate has been uploaded ahead of expiry and is awaiting your review before it replaces the current version.',
  '{"fileName":"krueger_iso9001_2026.pdf","fileSize":"740 KB","uploadedAt":"25 Jun 2026, 10:05","uploadedBy":"Bernd Krüger"}',
  '[{"date":"09 Jul 2023","event":"Document verified — valid","actor":"System","type":"verified"},{"date":"09 May 2026","event":"60-day expiry warning triggered","actor":"System","type":"warning"},{"date":"09 Jun 2026","event":"30-day auto-notification sent to supplier portal","actor":"System","type":"notification"},{"date":"25 Jun 2026","event":"Renewal document uploaded by supplier","actor":"Bernd Krüger","type":"upload"}]'),
('doc-013','wolff','Wolff Gerüstbau GmbH','Scaffolding','Environmental Permit','Compliance','2 Aug 2026',23,'warning-30','3 Jul 2026',
  'This document expires within 30 days. The 30-day auto-notification has been sent to the supplier portal.', null,
  '[{"date":"02 Aug 2024","event":"Document verified — valid","actor":"System","type":"verified"},{"date":"03 Jun 2026","event":"60-day expiry warning triggered","actor":"System","type":"warning"},{"date":"03 Jul 2026","event":"30-day auto-notification sent to supplier portal","actor":"System","type":"notification"}]'),
('doc-014','lang','Lang Gebäudereinigung GmbH','Cleaning Services','ISO 45001 Certificate','Certification','30 Jul 2026',20,'warning-30','1 Jul 2026',
  'This document expires within 30 days. The 30-day auto-notification has been sent to the supplier portal.', null,
  '[{"date":"30 Jul 2024","event":"Document verified — valid","actor":"System","type":"verified"},{"date":"31 May 2026","event":"60-day expiry warning triggered","actor":"System","type":"warning"},{"date":"01 Jul 2026","event":"30-day auto-notification sent to supplier portal","actor":"System","type":"notification"}]'),
('doc-015','krueger','Krüger Elektro GmbH','Electrical','Trade Licence','Licence','23 Aug 2026',55,'warning-60',null,
  'This document expires within 60 days. The supplier has been notified to upload a renewal.', null,
  '[{"date":"23 Aug 2024","event":"Document verified — valid","actor":"System","type":"verified"},{"date":"24 Jun 2026","event":"60-day expiry warning triggered","actor":"System","type":"warning"}]'),
('doc-016','lindemann','Lindemann Trockenbau GmbH','Drywall','Cyber Liability Insurance','Insurance','26 Aug 2026',58,'warning-60',null,
  'This document expires within 60 days. The supplier has been notified to upload a renewal.', null,
  '[{"date":"26 Aug 2024","event":"Document verified — valid","actor":"System","type":"verified"},{"date":"27 Jun 2026","event":"60-day expiry warning triggered","actor":"System","type":"warning"}]'),
('doc-017','schuster','Schuster Rohrtechnik GmbH','Piping','Trade Licence','Licence','12 Aug 2026',44,'pending-review','13 Jun 2026',
  'A renewed licence has been uploaded and is awaiting your review before it replaces the current version.',
  '{"fileName":"schuster_licence_2026.pdf","fileSize":"410 KB","uploadedAt":"28 Jun 2026, 08:30","uploadedBy":"Anna Schuster"}',
  '[{"date":"12 Aug 2024","event":"Document verified — valid","actor":"System","type":"verified"},{"date":"13 Jun 2026","event":"60-day expiry warning triggered","actor":"System","type":"warning"},{"date":"28 Jun 2026","event":"Renewal document uploaded by supplier","actor":"Anna Schuster","type":"upload"}]'),
('doc-018','vogel','Vogel Dachtechnik GmbH','Roofing','ISO 9001 Certificate','Certification','2 Mar 2027',235,'valid',null,
  'This document is valid and no action is required.', null,
  '[{"date":"02 Mar 2026","event":"Document verified — valid","actor":"System","type":"verified"}]'),
('doc-019','fischer','Fischer Haustechnik GmbH','HVAC','Trade Licence','Licence','19 Apr 2027',283,'valid',null,
  'This document is valid and no action is required.', null,
  '[{"date":"19 Apr 2026","event":"Document verified — valid","actor":"System","type":"verified"}]'),

-- Heckmann & Söhne GmbH's full compliance pack — the worked example for
-- attaching real files (see scripts/upload-supplier-documents.mjs, which
-- fills in file_path/file_url for these six rows after upload).
('doc-020','heckmann','Heckmann & Söhne GmbH','Logistics','Certificate of Incorporation','Legal','31 Dec 2030',1632,'valid',null,
  'This document is valid and no action is required.', null,
  '[{"date":"12 Jan 2026","event":"Document verified — valid","actor":"System","type":"verified"}]'),
('doc-021','heckmann','Heckmann & Söhne GmbH','Logistics','VAT Registration Certificate','Tax','31 Dec 2030',1632,'valid',null,
  'This document is valid and no action is required.', null,
  '[{"date":"12 Jan 2026","event":"Document verified — valid","actor":"System","type":"verified"}]'),
('doc-022','heckmann','Heckmann & Söhne GmbH','Logistics','ISO 9001 Certificate','Certification','20 Mar 2027',250,'valid',null,
  'This document is valid and no action is required.', null,
  '[{"date":"20 Mar 2026","event":"Document verified — valid","actor":"System","type":"verified"}]'),
('doc-023','heckmann','Heckmann & Söhne GmbH','Logistics','Public Liability Insurance','Insurance','30 Nov 2026',140,'valid',null,
  'This document is valid and no action is required.', null,
  '[{"date":"30 Nov 2025","event":"Document verified — valid","actor":"System","type":"verified"}]'),
('doc-024','heckmann','Heckmann & Söhne GmbH','Logistics','Trade Licence','Licence','14 Feb 2027',215,'valid',null,
  'This document is valid and no action is required.', null,
  '[{"date":"14 Feb 2026","event":"Document verified — valid","actor":"System","type":"verified"}]'),
('doc-025','heckmann','Heckmann & Söhne GmbH','Logistics','Conflict Minerals Declaration','Compliance','01 Oct 2026',80,'valid',null,
  'This document is valid and no action is required.', null,
  '[{"date":"01 Oct 2025","event":"Document verified — valid","actor":"System","type":"verified"}]'),

-- Steinbach Bau GmbH — remaining compliance pack (doc-009/doc-010 above hold
-- the blocked + rejected docs; these four are the valid documents on file).
('doc-026','steinbach','Steinbach Bau GmbH','Construction','Certificate of Incorporation','Legal','31 Dec 2030',1629,'valid',null,
  'This document is valid and no action is required.', null,
  '[{"date":"08 Feb 2024","event":"Document verified — valid","actor":"System","type":"verified"}]'),
('doc-027','steinbach','Steinbach Bau GmbH','Construction','VAT Registration Certificate','Tax','31 Dec 2030',1629,'valid',null,
  'This document is valid and no action is required.', null,
  '[{"date":"08 Feb 2024","event":"Document verified — valid","actor":"System","type":"verified"}]'),
('doc-028','steinbach','Steinbach Bau GmbH','Construction','ISO 9001 Certificate','Certification','20 Mar 2027',247,'valid',null,
  'This document is valid and no action is required.', null,
  '[{"date":"20 Mar 2024","event":"Document verified — valid","actor":"System","type":"verified"}]'),
('doc-029','steinbach','Steinbach Bau GmbH','Construction','Trade Licence','Licence','15 May 2027',303,'valid',null,
  'This document is valid and no action is required.', null,
  '[{"date":"15 May 2024","event":"Document verified — valid","actor":"System","type":"verified"}]');

-- ─────────────────────────────────────────────────────────────────────────
-- CONTRACTS
-- ─────────────────────────────────────────────────────────────────────────

insert into contracts (id, supplier_name, ref, type, annual_value, end_date, renewal_by, notice_period, time_left_label, status) values
('c1','BauParts GmbH','FWK-2024-0047','Framework',480000,'30 Jun 2026','31 Mar 2026','90d','12d left','Renewal Urgent'),
('c2','TechParts Europa AG','MSA-2023-0031','Master Supply',1240000,'31 Aug 2026','31 May 2026','90d','74d left','Expiring Soon'),
('c3','Heckmann & Söhne GmbH','SVC-2025-0012','Service Agreement',320000,'31 Dec 2026','30 Sep 2026','90d','196d left','Active'),
('c4','Schmidt Consulting GmbH','SVC-2024-0069','Service Agreement',96000,'31 Mar 2027','31 Dec 2026','90d','287d left','Active'),
('c5','Zimmer IT Services','SVC-2022-0044','Service Agreement',180000,'28 Feb 2024','30 Nov 2023','—','Expired','Renewal in Progress'),
('c6','Riedel Fertigungen GmbH','FWK-2022-0018','Framework',210000,'31 May 2024','28 Feb 2024','—','Opted out','Opted Out'),
('c7','Thiel Metallbau GmbH','FWK-2025-0099','Framework',265000,'18 Jul 2026','19 Apr 2026','90d','8d left','Renewal Urgent'),
('c8','Vogel Dachtechnik GmbH','SVC-2026-0031','Service Agreement',140000,'31 Jan 2027','31 Oct 2026','90d','205d left','Active'),
('c9','Peters Facility Management GmbH','SVC-2023-0077','Service Agreement',410000,'28 Sep 2026','30 Jun 2026','90d','80d left','Expiring Soon'),
('c10','Neumann Sicherheitsdienst GmbH','SVC-2021-0015','Service Agreement',150000,'31 Jan 2024','31 Oct 2023','—','Expired','Renewal in Progress'),
('c11','Krause Zimmerei GmbH','FWK-2026-0002','Framework',98000,'31 Dec 2027','30 Sep 2027','90d','539d left','Active');

-- ─────────────────────────────────────────────────────────────────────────
-- DATA GOVERNANCE REQUESTS
-- ─────────────────────────────────────────────────────────────────────────

insert into data_governance_requests (id, supplier_name, category, risk, requested_by, requested_at, reason, fields, status, approval_step) values
('dgr-1','BauParts GmbH','Payment Data','Critical','Laura Heinz','18 Jun 2026, 09:14',
  'Company bank account migrated to DKB following merger with Bau Group Holding.',
  '[{"label":"IBAN","before":"•••• •••• •••• •••• 130 00","after":"DE45 1203 0000 1020 3040 50","sensitive":true},{"label":"Bank Name","before":"Commerzbank AG","after":"Deutsche Kreditbank AG"},{"label":"BIC / SWIFT","before":"COBADEFFXXX","after":"BELADEBEXXX"}]',
  'Awaiting Review', 1),
('dgr-2','Wolff Gerüstbau GmbH','Payment Data','Critical','Peter Wolff','22 Jun 2026, 11:40',
  'Switching business banking provider for lower transfer fees on cross-border supplier payments.',
  '[{"label":"IBAN","before":"•••• •••• •••• •••• 220 00","after":"DE12 5001 0517 0648 4898 90","sensitive":true},{"label":"Bank Name","before":"Sparkasse Dortmund","after":"N26 Bank AG"}]',
  'Endorsed — Awaiting 2nd Approval', 2),
('dgr-3','Krüger Elektro GmbH','Contact Data','Standard','Bernd Krüger','02 May 2026, 15:00',
  'Primary contact changed after internal reorganisation.',
  '[{"label":"Primary Contact","before":"Elke Krüger","after":"Bernd Krüger"},{"label":"Email","before":"elke@krueger-elektro.de","after":"bernd@krueger-elektro.de"}]',
  'Approved', 2),
('dgr-4','Lang Gebäudereinigung GmbH','Payment Data','Critical','Monika Lang','10 Jun 2026, 08:20',
  'Requested IBAN update could not be verified against the registered company name.',
  '[{"label":"IBAN","before":"•••• •••• •••• •••• 410 00","after":"DE98 2004 1155 0000 1234 00","sensitive":true}]',
  'Rejected', 1);

-- ─────────────────────────────────────────────────────────────────────────
-- ONBOARDING CASES
-- ─────────────────────────────────────────────────────────────────────────

insert into onboarding_cases (id, company_name, contact_name, status, days_no_response, criticality) values
('onb-1','Bauer Sanitär GmbH','Klaus Bauer','Stale',31,'high'),
('onb-2','Novak Installationstechnik','Josef Novak','Pending',14,'medium'),
('onb-3','Werner & Co KG','Annika Werner','Opened',3,'low'),
('onb-4','Sommer Fenstertechnik','Renate Sommer','Opened',5,'low'),
('onb-5','Krämer Kälteanlagen','Uwe Krämer','Pending',9,'medium'),
('onb-6','Baumann Trockenbau','Sandra Baumann','Stale',40,'high'),
('onb-7','Ziegler Bodenbeläge','Martin Ziegler','Opened',1,'low'),
('onb-8','Vogt Sicherheitstechnik','Nadine Vogt','Pending',20,'medium');

-- ─────────────────────────────────────────────────────────────────────────
-- TICKETS (Task Queue) — 32 total across all criticalities/categories
-- ─────────────────────────────────────────────────────────────────────────

insert into tickets (id, title, criticality, entity_name, entity_type, age_label, primary_action, source, category, target_id) values
('t3','Conflict Minerals Declaration — rejected, resubmission pending','critical','Riedel Fertigungen GmbH','Supplier','12 days ago','Escalate','compliance-monitoring','Document compliance',null),
('t4','ISO 9001 Certificate — expiring in 30 days','high','BauParts GmbH','Supplier','1 day ago','Review','compliance-monitoring','Document compliance','doc-003'),
('t5','IBAN change request — awaiting first-eye endorsement','high','BauParts GmbH','Supplier','2 days ago','Approve','data-governance','Data governance','dgr-1'),
('t6','Invitation stale — 31 days without response','high','Bauer Sanitär GmbH','Prospect','31 days ago','Remind','onboarding','Onboarding','onb-1'),
('t7','Profile completeness 61% — below 65% threshold','high','Riedel Fertigungen GmbH','Supplier','5 days ago','Request','data-quality','Onboarding',null),
('t8','Master Supply Agreement MSA-2023-0031 — 74 days to expiry','high','TechParts Europa AG','Supplier','Today','Review','contracts','Contracts','c2'),
('t9','Trade Licence — expiring in 49 days','medium','Müller Logistik KG','Supplier','3 days ago','Remind','compliance-monitoring','Document compliance','doc-004'),
('t10','Cyber Liability Insurance — expiring in 55 days','medium','Zimmer IT Services','Service Provider','2 days ago','Remind','compliance-monitoring','Document compliance','doc-005'),
('t11','Invitation sent — 14 days without response','medium','Novak Installationstechnik','Prospect','14 days ago','Remind','onboarding','Onboarding','onb-2'),
('t12','Profile completeness 70% — below 80% target','medium','Müller Logistik KG','Supplier','7 days ago','Request','data-quality','Onboarding',null),
('t13','Trade Licence — expiring in 74 days','medium','BauParts GmbH','Supplier','1 day ago','Remind','compliance-monitoring','Document compliance','doc-006'),
('t14','Service Catalogue entry — draft, not yet approved','low','Müller Logistik KG','Supplier','4 days ago','Approve','data-quality','Service agreements',null),
('t15','Profile completeness 83% — below 85% preferred','low','Zimmer IT Services','Service Provider','10 days ago','Request','data-quality','Onboarding',null),

-- new tickets for the 20 new suppliers
('t16','Public Liability Insurance — expired 15 days ago','critical','Steinbach Bau GmbH','Supplier','15 days ago','Review','compliance-monitoring','Document compliance','doc-009'),
('t17','Conflict Minerals Declaration — rejected, resubmission pending','critical','Steinbach Bau GmbH','Supplier','12 days ago','Escalate','compliance-monitoring','Document compliance','doc-010'),
('t18','Public Liability Insurance — expired 3 days ago','critical','Thiel Metallbau GmbH','Supplier','3 days ago','Review','compliance-monitoring','Document compliance','doc-011'),
('t19','Framework Contract FWK-2025-0099 — 8 days to expiry','critical','Thiel Metallbau GmbH','Supplier','2 days ago','Renew','contracts','Contracts','c7'),
('t20','ISO 9001 Certificate — renewal awaiting review','high','Krüger Elektro GmbH','Supplier','1 day ago','Review','compliance-monitoring','Document compliance','doc-012'),
('t21','Environmental Permit — 30-day auto-notification sent','high','Wolff Gerüstbau GmbH','Supplier','3 days ago','Remind','compliance-monitoring','Document compliance','doc-013'),
('t22','IBAN change request — awaiting second-eye approval','high','Wolff Gerüstbau GmbH','Supplier','1 day ago','Approve','data-governance','Data governance','dgr-2'),
('t23','Profile completeness 55% — below 65% threshold','high','Wolff Gerüstbau GmbH','Supplier','6 days ago','Request','data-quality','Onboarding',null),
('t24','ISO 45001 Certificate — 30-day auto-notification sent','high','Lang Gebäudereinigung GmbH','Service Provider','2 days ago','Remind','compliance-monitoring','Document compliance','doc-014'),
('t25','Invitation stale — 40 days without response','high','Baumann Trockenbau','Prospect','40 days ago','Remind','onboarding','Onboarding','onb-6'),
('t26','Trade Licence — expiring in 55 days','medium','Krüger Elektro GmbH','Supplier','4 days ago','Remind','compliance-monitoring','Document compliance','doc-015'),
('t27','Cyber Liability Insurance — expiring in 58 days','medium','Lindemann Trockenbau GmbH','Supplier','5 days ago','Remind','compliance-monitoring','Document compliance','doc-016'),
('t28','Trade Licence — renewal awaiting review','medium','Schuster Rohrtechnik GmbH','Supplier','Today','Review','compliance-monitoring','Document compliance','doc-017'),
('t29','Service Agreement SVC-2023-0077 — 80 days to expiry','medium','Peters Facility Management GmbH','Service Provider','Today','Review','contracts','Contracts','c9'),
('t30','Invitation sent — 9 days without response','medium','Krämer Kälteanlagen','Prospect','9 days ago','Remind','onboarding','Onboarding','onb-5'),
('t31','Invitation sent — 20 days without response','medium','Vogt Sicherheitstechnik','Prospect','20 days ago','Remind','onboarding','Onboarding','onb-8'),
('t32','Profile completeness 80% — below 85% preferred','low','Lang Gebäudereinigung GmbH','Service Provider','8 days ago','Request','data-quality','Onboarding',null),
('t33','Invitation sent — 1 day without response','low','Ziegler Bodenbeläge','Prospect','1 day ago','Remind','onboarding','Onboarding','onb-7'),
('t34','Service Agreement SVC-2021-0015 — renewal in progress','low','Neumann Sicherheitsdienst GmbH','Service Provider','5 days ago','Review','contracts','Contracts','c10');

-- Workflow status spread (everything else defaults to 'To do'). None of the
-- critical tickets are resolved, so the Critical group keeps 5 active items.
update tickets set status = 'In progress' where id in ('t3','t18','t8','t20','t10','t28');
update tickets set status = 'Resolved', resolved = true, resolved_at = now() where id in ('t13','t15','t29','t32');

-- Assignees: one person per task or nobody — never a team. Mirrors
-- SEED_TICKET_ASSIGNEES in src/data.ts.
update tickets set assignee_id = 'u-sabine-mueller'
 where id in ('t3','t4','t6','t8','t13','t16','t19','t22','t26','t30');
update tickets set assignee_id = 'u-jonas-becker' where id in ('t5','t15','t17','t27');
update tickets set assignee_id = 'u-leonie-hartmann' where id in ('t9','t20','t33');
update tickets set assignee_id = 'u-maximilian-schaefer' where id in ('t24');
update tickets set assignee_id = 'u-katharina-wiedemann' where id in ('t7','t18','t28','t29');
update tickets set assignee_id = 'u-florian-brandstaetter' where id in ('t10','t21','t31');
update tickets set assignee_id = 'u-aylin-demir' where id in ('t11','t23');
update tickets set assignee_id = 'u-tobias-huber' where id in ('t12','t32');
-- t14, t25, t34 stay unassigned.

-- ─────────────────────────────────────────────────────────────────────────
-- SERVICE CATALOGUES (unchanged from the original prototype)
-- ─────────────────────────────────────────────────────────────────────────

insert into catalogues (id, name, trade, region, status, version_label, current_version, awaiting_first_response, valid_from, valid_to, response_model, services, versions) values
('cat-1','Catalog 1 Painting','Painting','Bavaria','Active','Version 3 (2026)','Version 3', false, '2026-01-01','2026-12-31','actively-agree',
  '[{"id":"svc-1","service":"Interior wall painting","category":"Interior","unit":"m²","rate":12.5},{"id":"svc-2","service":"Ceiling painting","category":"Interior","unit":"m²","rate":14.0},{"id":"svc-3","service":"Facade painting","category":"Exterior","unit":"m²","rate":22.8},{"id":"svc-4","service":"Primer application","category":"Preparation","unit":"m²","rate":6.4},{"id":"svc-5","service":"Wallpaper removal","category":"Preparation","unit":"m²","rate":8.9},{"id":"svc-6","service":"Lacquer work, doors","category":"Detail work","unit":"piece","rate":85.0},{"id":"svc-7","service":"Scaffolding setup","category":"Site setup","unit":"day","rate":240.0},{"id":"svc-8","service":"Travel surcharge","category":"Surcharges","unit":"flat","rate":45.0}]',
  '[{"version":"Version 3","publishedAt":"12 May 2026","note":"Rates updated for 2026"},{"version":"Version 2","publishedAt":"03 Nov 2025","note":"Added exterior services"},{"version":"Version 1","publishedAt":"18 Feb 2025","note":"Initial catalogue"}]'),
('cat-2','Catalog 2 Roofing','Roofing','NRW','Active','Version 1.1 (2025)','Version 1.1', true, '2025-06-01','2026-05-31','actively-disagree',
  '[{"id":"svc-r1","service":"Tile roof installation","category":"Installation","unit":"m²","rate":68.0},{"id":"svc-r2","service":"Roof insulation","category":"Insulation","unit":"m²","rate":42.5},{"id":"svc-r3","service":"Gutter replacement","category":"Drainage","unit":"m","rate":28.0},{"id":"svc-r4","service":"Leak inspection","category":"Maintenance","unit":"visit","rate":120.0},{"id":"svc-r5","service":"Storm damage repair","category":"Repair","unit":"hour","rate":74.0}]',
  '[{"version":"Version 1.1","publishedAt":"22 Apr 2025","note":"Corrected gutter rates"},{"version":"Version 1","publishedAt":"10 Mar 2025","note":"Initial catalogue"}]'),
('cat-3','Catalog 3 Piping','Piping','Hesse','Upcoming','Version 2.0 (2026)','Version 2.0', false, '2026-09-01','2027-08-31','actively-agree',
  '[{"id":"svc-p1","service":"Copper pipe installation","category":"Installation","unit":"m","rate":34.0},{"id":"svc-p2","service":"Pipe insulation","category":"Insulation","unit":"m","rate":12.0},{"id":"svc-p3","service":"Pressure testing","category":"Testing","unit":"test","rate":180.0},{"id":"svc-p4","service":"Emergency call-out","category":"Repair","unit":"visit","rate":150.0}]',
  '[{"version":"Version 2.0","publishedAt":"01 Jun 2026","note":"2026/27 season rates"},{"version":"Version 1","publishedAt":"15 Aug 2025","note":"Initial catalogue"}]'),
('cat-4','Catalog 4 Electrical','Electrical','Berlin','Draft','Version 1 (draft)','Version 1', true, '2026-10-01','2027-09-30','actively-agree',
  '[{"id":"svc-e1","service":"Socket installation","category":"Installation","unit":"piece","rate":48.0},{"id":"svc-e2","service":"Distribution board upgrade","category":"Installation","unit":"piece","rate":620.0},{"id":"svc-e3","service":"Safety inspection (E-Check)","category":"Testing","unit":"visit","rate":210.0}]',
  '[{"version":"Version 1","publishedAt":"—","note":"Draft, not yet shared"}]');

insert into catalogue_suppliers (catalogue_id, supplier_ref, name, region, confirmed) values
('cat-1','riedel','Riedel Fertigungen GmbH','Bavaria', true),
('cat-1','bauparts','BauParts GmbH','Bavaria', true),
('cat-1','muellerlogistik','Müller Logistik KG','Bavaria', true),
('cat-1','werner','Werner & Co KG','Bavaria', true),
('cat-1','bauer','Bauer Sanitär GmbH','Bavaria', false),
('cat-1','novak','Novak Installationstechnik','Bavaria', false),
('cat-2','heckmann','Heckmann & Söhne GmbH','NRW', false),
('cat-2','bauparts','BauParts GmbH','NRW', false),
('cat-2','schmidt','Schmidt Consulting GmbH','NRW', false),
('cat-2','techparts','TechParts Europa AG','NRW', false),
('cat-2','werner','Werner & Co KG','NRW', false),
('cat-2','zimmer','Zimmer IT Services','NRW', false),
('cat-3','bauer','Bauer Sanitär GmbH','Hesse', true),
('cat-3','novak','Novak Installationstechnik','Hesse', true),
('cat-3','heckmann','Heckmann & Söhne GmbH','Hesse', true),
('cat-3','muellerlogistik','Müller Logistik KG','Hesse', false),
('cat-3','riedel','Riedel Fertigungen GmbH','Hesse', false),
('cat-4','novak','Novak Installationstechnik','Berlin', false),
('cat-4','techparts','TechParts Europa AG','Berlin', false),
('cat-4','zimmer','Zimmer IT Services','Berlin', false);

insert into activity_log (actor, entity_name, action, detail) values
('System', null, 'Seed data loaded', '30 suppliers, 34 tickets — ready for usability testing.');

-- ─────────────────────────────────────────────────────────────────────────
-- SUPPLIER ASSOCIATES, RELATIONS AND PROFILE ACTIVITY (LYNK-122)
-- Same statements as supabase/migrations/2026-12-01_supplier_associates_and_relations.sql:
-- the two portal companies, one HQ associate + one Urban Habitat relation per
-- supplier, and BauParts in full. Keep the two in step.
-- ─────────────────────────────────────────────────────────────────────────

-- ── Portal companies as suppliers rows ──────────────────────────────────────
-- Terms are recorded as accepted for both: neither company hit the terms gate
-- before (they had no suppliers row), so this keeps both flows as they were.
insert into suppliers (id, name, stage, trade, region, compliance, rating, open_tickets, contacts,
                       regions_served, capabilities, vat_id, iban, address, last_active,
                       terms_accepted_at, terms_version, terms_accepted_by) values
('supplier_martin_weber', 'EuroBau Components GmbH', 'Supplier', 'Building Components', 'Berlin',
  'Action Required', null, 0,
  '[{"name":"Martin Weber","role":"Supplier Manager","email":"martin.weber@eurobau-components.de","phone":"","primary":true}]',
  '{Berlin}', '{}', 'DE 118 204 771', 'DE89 3704 0044 0532 0130 00',
  'Industriestraße 42, 10115 Berlin, Germany', '2 hours ago',
  now(), '1.0', 'Martin Weber'),
('supplier_mehmet_yilmaz', 'Yilmaz Elektrotechnik GmbH', 'Prospect', 'Electrical', 'NRW',
  '—', null, 0, '[]',
  '{NRW}', '{}', 'DE 294 817 532', 'DE89 3704 0044 0532 0130 00',
  'Mülheimer Straße 62, 47057 Duisburg, Germany', 'Today',
  now(), '1.0', 'Mehmet Yilmaz')
on conflict (id) do nothing;

-- ── Backfill: one HQ associate per supplier ─────────────────────────────────
-- Address strings are "Street, ZIP City" or "Street, ZIP City, Country".
insert into supplier_associates (id, supplier_id, is_hq, legal_name, vat_id, street, postcode, city,
                                 country, contacts, bank_accounts)
select
  s.id || '-hq',
  s.id,
  true,
  s.name,
  s.vat_id,
  nullif(trim(split_part(s.address, ',', 1)), ''),
  substring(a.rest from '^\d{4,5}'),
  nullif(trim(regexp_replace(a.rest, '^\d{4,5}\s*', '')), ''),
  case when s.address is null then null
       else coalesce(nullif(trim(split_part(s.address, ',', 3)), ''), 'Germany') end,
  coalesce((
    select jsonb_agg(jsonb_build_object(
      'name', c->>'name',
      'function', c->>'role',
      'area', null,
      'phone', nullif(c->>'phone', ''),
      'extension', null,
      'mobile', null,
      'email', nullif(c->>'email', ''),
      'primary', coalesce((c->>'primary')::boolean, false)))
    from jsonb_array_elements(s.contacts) c
  ), '[]'::jsonb),
  case when s.iban is null then '[]'::jsonb
       else jsonb_build_array(jsonb_build_object(
         'purpose', 'Payout', 'holder', s.name, 'iban', s.iban, 'bic', null, 'bank_name', null,
         'valid_from', null, 'valid_until', null, 'approval_status', 'Approved')) end
from suppliers s
cross join lateral (select trim(split_part(coalesce(s.address, ''), ',', 2)) as rest) a
where not exists (select 1 from supplier_associates x where x.supplier_id = s.id and x.is_hq)
on conflict (id) do nothing;

-- ── Portal companies: HQ associates (values from portal-data.ts) ────────────
insert into supplier_associates (id, supplier_id, is_hq, branch_name, legal_name, legal_form, vat_id,
                                 register_no, website, street, postcode, city, country,
                                 onboarding_status, contacts, bank_accounts) values
('supplier_martin_weber-hq', 'supplier_martin_weber', true, 'Berlin', 'EuroBau Components GmbH', 'GmbH',
  'DE 118 204 771', 'HRB 118204', 'www.eurobau-components.de',
  'Industriestraße 42', '10115', 'Berlin', 'Germany', 'Completed',
  '[{"name":"Martin Weber","function":"Supplier Manager","area":null,"phone":null,"extension":null,"mobile":null,"email":"martin.weber@eurobau-components.de","primary":true}]',
  '[{"purpose":"Payout","holder":"EuroBau Components GmbH","iban":"DE89 3704 0044 0532 0130 00","bic":"COBADEHHXXX","bank_name":"Commerzbank AG","valid_from":null,"valid_until":null,"approval_status":"Approved"}]'),
('supplier_mehmet_yilmaz-hq', 'supplier_mehmet_yilmaz', true, 'Cologne', 'Yilmaz Elektrotechnik GmbH', 'GmbH',
  'DE 294 817 532', 'HRB 214839', 'www.yilmaz-elektrotechnik.de',
  'Mülheimer Straße 62', '47057', 'Duisburg', 'Germany', 'In progress',
  '[]',
  '[{"purpose":"Payout","holder":"Yilmaz Elektrotechnik GmbH","iban":"DE89 3704 0044 0532 0130 00","bic":"COBADEFFXXX","bank_name":"Commerzbank AG","valid_from":null,"valid_until":null,"approval_status":"Approved"}]')
on conflict (id) do update set
  branch_name = excluded.branch_name, legal_name = excluded.legal_name, legal_form = excluded.legal_form,
  vat_id = excluded.vat_id, register_no = excluded.register_no, website = excluded.website,
  street = excluded.street, postcode = excluded.postcode, city = excluded.city, country = excluded.country,
  onboarding_status = excluded.onboarding_status, contacts = excluded.contacts,
  bank_accounts = excluded.bank_accounts, updated_at = now();

-- ── BauParts GmbH: HQ München + branches Augsburg and Stuttgart ─────────────
-- From the workbook's Associates / Contacts / BankAccounts sheets. Branch fields
-- marked "(inherited from HQ)" there are null here.
insert into supplier_associates (id, supplier_id, is_hq, branch_name, legal_name, legal_form, industry,
                                 vat_id, tax_number, register_no, register_court, website,
                                 street, postcode, city, country, phone, email,
                                 correspondence_language, onboarding_status, contacts, bank_accounts) values
('bauparts-hq', 'bauparts', true, 'München', 'BauParts GmbH', 'GmbH', 'Construction · Scaffolding',
  'DE289347821', '143/567/89012', 'HRB 187634', 'Munich Local Court', 'bauparts.de',
  'Industriestraße 44', '80807', 'München', 'Germany', '+49 89 4521 3000', 'info@bauparts.de',
  'German', 'Completed',
  '[{"name":"Laura Heinz","function":"Procurement Lead","area":"Orders & dispatch","phone":"+49 89 4521 3300","extension":"3300","mobile":"+49 171 452 1330","email":"laura.heinz@bauparts.de","primary":true},
    {"name":"Klaus Bauer","function":"Finance Director","area":"Accounting","phone":"+49 89 4521 3310","extension":"3310","mobile":null,"email":"k.bauer@bauparts-gmbh.de","primary":false},
    {"name":"Michael Wolf","function":"Managing Director","area":"Management","phone":"+49 89 4521 3301","extension":"3301","mobile":"+49 171 452 1301","email":"m.wolf@bauparts.de","primary":false},
    {"name":"Emergency hotline","function":"24/7 dispatch","area":"Emergency","phone":"+49 89 4521 3999","extension":null,"mobile":null,"email":"notdienst@bauparts.de","primary":false},
    {"name":"Sandra Kraus","function":"Contract Manager","area":"Contracts","phone":"+49 89 4521 3320","extension":"3320","mobile":null,"email":"s.kraus@bauparts.de","primary":false},
    {"name":"Jens Vogt","function":"Lawyer (external)","area":"Legal","phone":"+49 89 220 1180","extension":null,"mobile":null,"email":"vogt@kanzlei-vogt.de","primary":false}]',
  '[{"purpose":"Payout","holder":"BauParts GmbH","iban":"DE44 7002 0270 0012 3130 00","bic":"HYVEDEMMXXX","bank_name":"UniCredit Bank","valid_from":"2021-03-01","valid_until":"2026-11-30","approval_status":"Approved"},
    {"purpose":"Payout","holder":"BauParts GmbH","iban":"DE21 7004 0041 0222 4410 00","bic":"COBADEFFXXX","bank_name":"Commerzbank","valid_from":"2026-12-01","valid_until":null,"approval_status":"Pending four-eyes approval (first approval done)"},
    {"purpose":"Direct debit","holder":"BauParts GmbH","iban":"DE44 7002 0270 0012 3130 00","bic":"HYVEDEMMXXX","bank_name":"UniCredit Bank","valid_from":"2022-04-01","valid_until":null,"approval_status":"Approved"}]'),
('bauparts-augsburg', 'bauparts', false, 'Augsburg', null, null, null,
  null, null, null, null, null,
  'Haunstetter Str. 112', '86161', 'Augsburg', 'Germany', '+49 821 778 400', null,
  null, 'Completed',
  '[{"name":"Tim Öztürk","function":"Branch Manager","area":"Orders & dispatch","phone":"+49 821 778 400","extension":"401","mobile":"+49 171 778 4010","email":"t.oeztuerk@bauparts.de","primary":true}]',
  null),
('bauparts-stuttgart', 'bauparts', false, 'Stuttgart', null, null, null,
  null, null, null, null, null,
  'Heilbronner Str. 340', '70469', 'Stuttgart', 'Germany', '+49 711 900 220', 'stuttgart@bauparts.de',
  null, 'In progress',
  '[{"name":"Aylin Schreiber","function":"Branch Manager","area":"Orders & dispatch","phone":"+49 711 900 220","extension":"221","mobile":null,"email":"a.schreiber@bauparts.de","primary":true}]',
  null)
on conflict (id) do update set
  branch_name = excluded.branch_name, legal_name = excluded.legal_name, legal_form = excluded.legal_form,
  industry = excluded.industry, vat_id = excluded.vat_id, tax_number = excluded.tax_number,
  register_no = excluded.register_no, register_court = excluded.register_court, website = excluded.website,
  street = excluded.street, postcode = excluded.postcode, city = excluded.city, country = excluded.country,
  phone = excluded.phone, email = excluded.email, correspondence_language = excluded.correspondence_language,
  onboarding_status = excluded.onboarding_status, contacts = excluded.contacts,
  bank_accounts = excluded.bank_accounts, updated_at = now();

-- ── Backfill: every supplier has a relation with Urban Habitat ──────────────
insert into supplier_relations (id, principal_id, supplier_id, stage, status)
select
  'rel:principal_urban_habitat:' || s.id,
  'principal_urban_habitat',
  s.id,
  lower(s.stage),
  case when s.compliance = 'Blocked' then 'Blocked' else 'Approved' end
from suppliers s
on conflict (id) do nothing;

-- ── Portal companies: relations (values from src/data.ts) ───────────────────
insert into supplier_relations (id, principal_id, supplier_id, stage, status, pending_count, changes_requested_count) values
('rel:principal_urban_habitat:supplier_martin_weber', 'principal_urban_habitat', 'supplier_martin_weber', 'supplier', 'Approved', 1, 0),
('rel:principal_wincasa:supplier_martin_weber', 'principal_wincasa', 'supplier_martin_weber', 'supplier', 'Approved', 0, 0),
('rel:principal_gch:supplier_martin_weber', 'principal_gch', 'supplier_martin_weber', 'supplier', 'Approved', 0, 0),
('rel:principal_at_immobilien:supplier_martin_weber', 'principal_at_immobilien', 'supplier_martin_weber', 'prospect', 'Approved', 3, 0),
('rel:principal_urban_habitat:supplier_mehmet_yilmaz', 'principal_urban_habitat', 'supplier_mehmet_yilmaz', 'prospect', 'Approved', 4, 1),
('rel:principal_wincasa:supplier_mehmet_yilmaz', 'principal_wincasa', 'supplier_mehmet_yilmaz', 'prospect', 'Approved', 0, 0)
on conflict (id) do update set
  stage = excluded.stage, status = excluded.status,
  pending_count = excluded.pending_count, changes_requested_count = excluded.changes_requested_count;

-- ── BauParts: relations from the SupplierRelation / GroupCompanies sheets ───
-- Workbook status "Active" = Approved. Nordwohn's owner (Jonas Keller) is not
-- one of Urban Habitat's users, so owner_user_id stays null there. Sabine is-- looked up rather than hard-coded, so a project without her users row still runs.
insert into supplier_relations (id, principal_id, supplier_id, stage, status, status_reason, status_until,
                                role, business_partner_no, owner_user_id, segmentation, premium,
                                internal_note, group_companies) values
('rel:principal_urban_habitat:bauparts', 'principal_urban_habitat', 'bauparts', 'supplier', 'Approved', null, null,
  'Creditor & debtor', '4711-0045', (select id from users where id = 'u-sabine-mueller'), 'A', true,
  'Preferred partner for scaffolding in Munich area. Framework renewal in negotiation.',
  '[{"name":"Urbania Residential GmbH","erp_system":"SAP S/4HANA Residential","role":"Creditor","creditor_no":"300045","debtor_no":null,"status":"Active","status_reason":null,"since":"2021-03-01"},
    {"name":"Urbania Commercial GmbH","erp_system":"SAP S/4HANA Commercial","role":"Creditor & debtor","creditor_no":"310077","debtor_no":"100812","status":"Active","status_reason":null,"since":"2022-04-01"},
    {"name":"Urbania Hotels GmbH","erp_system":"SAP S/4HANA Commercial","role":"Creditor","creditor_no":"310078","debtor_no":null,"status":"Blocked","status_reason":"Quality issues (ticket QM-2291)","since":"2026-09-14"}]'),
('rel:principal_nordwohn:bauparts', 'principal_nordwohn', 'bauparts', 'supplier', 'Inactive', 'Company holidays', '2027-01-06',
  'Creditor', 'NW-88213', null, 'B', false,
  'Only scaffolding orders.',
  '[{"name":"Nordwohn AG","erp_system":"SAP S/4HANA","role":"Creditor","creditor_no":"NW-88213","debtor_no":null,"status":"Inactive","status_reason":"Company holidays until 2027-01-06","since":"2026-12-21"}]')
on conflict (id) do update set
  stage = excluded.stage, status = excluded.status, status_reason = excluded.status_reason,
  status_until = excluded.status_until, role = excluded.role, business_partner_no = excluded.business_partner_no,
  owner_user_id = excluded.owner_user_id, segmentation = excluded.segmentation, premium = excluded.premium,
  internal_note = excluded.internal_note, group_companies = excluded.group_companies;

-- ── BauParts: profile activity (was the ACTIVITY constant in SupplierProfile.tsx) ──
-- The first two are relative to the day this runs, in Berlin time, so they read
-- "Today, 09:14" and "Yesterday" on that day.
insert into activity_log (occurred_at, actor, entity_name, supplier_id, action, detail, tone)
select v.occurred_at, v.actor, 'BauParts GmbH', 'bauparts', v.action, v.detail, v.tone
from (values
  ((date_trunc('day', now() at time zone 'Europe/Berlin') + interval '9 hours 14 minutes') at time zone 'Europe/Berlin',
    'Laura Heinz', 'IBAN change request submitted by supplier', 'New payout account Commerzbank from 2026-12-01', 'warning'),
  ((date_trunc('day', now() at time zone 'Europe/Berlin') - interval '1 day' + interval '15 hours 30 minutes') at time zone 'Europe/Berlin',
    'Sabine Müller', 'Manual compliance reminder sent', 'Trade Licence', 'warning'),
  (timestamptz '2026-06-01 08:00 Europe/Berlin', 'System', '30-day auto-notification sent for ISO 9001', null, 'warning'),
  (timestamptz '2026-05-15 08:00 Europe/Berlin', 'System', 'Public Liability Insurance expired — supplier blocked', 'Automatic block (missing document)', 'critical'),
  (timestamptz '2026-03-10 11:20 Europe/Berlin', 'Laura Heinz', 'Compliance resolved — insurance uploaded', 'Automatic unblock', 'success'),
  (timestamptz '2026-02-18 08:00 Europe/Berlin', 'System', 'Compliance flag raised on Framework Contract', null, 'warning'),
  (timestamptz '2026-01-03 08:00 Europe/Berlin', 'System', 'Contract renewal reminder triggered', 'FWK-2024-0047', 'warning'),
  (timestamptz '2025-12-15 10:00 Europe/Berlin', 'Sabine Müller', 'Profile last updated — annual review', null, 'medium')
) as v(occurred_at, actor, action, detail, tone)
where not exists (
  select 1 from activity_log l where l.supplier_id = 'bauparts' and l.action = v.action
);

-- ─────────────────────────────────────────────────────────────────────────
-- SUPPLIER PROFILE STATES (LYNK-114)
-- Same statements as supabase/migrations/2026-12-01_supplier_profile.sql. Keep in step.
-- ─────────────────────────────────────────────────────────────────────────

-- ── Activity: every supplier history so far is Urban Habitat's ──────────────
update activity_log
   set principal_id = 'principal_urban_habitat'
 where supplier_id is not null and principal_id is null;

update activity_log set kind = case action
    when 'IBAN change request submitted by supplier'              then 'data'
    when 'Manual compliance reminder sent'                        then 'document'
    when '30-day auto-notification sent for ISO 9001'             then 'document'
    when 'Public Liability Insurance expired — supplier blocked'  then 'status'
    when 'Compliance resolved — insurance uploaded'               then 'status'
    when 'Compliance flag raised on Framework Contract'           then 'document'
    when 'Contract renewal reminder triggered'                    then 'document'
    when 'Profile last updated — annual review'                   then 'data'
  end
 where supplier_id = 'bauparts' and kind is null;

-- ── Services and regions: backfill every head office from the old arrays ────
update supplier_associates a
   set services = coalesce((
         select jsonb_agg(jsonb_build_object(
           'marketplace', 'principal_urban_habitat', 'category', s.trade, 'service', c,
           'pricing_type', 'As per contract', 'price', null, 'unit', null, 'available', true))
         from unnest(s.capabilities) c), '[]'::jsonb),
       regions = coalesce((
         select jsonb_agg(jsonb_build_object('country', 'DE', 'state', r, 'district', null, 'zip_codes', null))
         from unnest(s.regions_served) r), '[]'::jsonb)
  from suppliers s
 where a.supplier_id = s.id and a.is_hq and a.services is null;

-- ── BauParts (LYNK-114 workbook: Services, Regions, BankAccounts) ───────────
update supplier_associates set
  services = '[
    {"marketplace":"principal_urban_habitat","category":"Construction","service":"Concrete formwork","pricing_type":"As per contract (SPA Bau Bayern 2026)","price":null,"unit":null,"available":true},
    {"marketplace":"principal_urban_habitat","category":"Construction","service":"Steel erection","pricing_type":"As per contract (SPA Bau Bayern 2026)","price":null,"unit":null,"available":true},
    {"marketplace":"principal_urban_habitat","category":"Site Safety","service":"Scaffold supply","pricing_type":"Hourly rate","price":68,"unit":"per hour","available":true},
    {"marketplace":"principal_urban_habitat","category":"Site Safety","service":"Safety barriers","pricing_type":"As per contract","price":null,"unit":null,"available":true},
    {"marketplace":"principal_nordwohn","category":"Site Safety","service":"Scaffold supply","pricing_type":"Hourly rate","price":72,"unit":"per hour","available":true}]',
  regions = '[
    {"country":"DE","state":"Bavaria","district":"Upper Bavaria","zip_codes":"80*, 81*, 82*, 85*"},
    {"country":"DE","state":"Bavaria","district":"Lower Bavaria","zip_codes":"84*"}]',
  bank_accounts = '[
    {"purpose":"Payout","holder":"BauParts GmbH","iban":"DE44 7002 0270 0012 3130 00","bic":"HYVEDEMMXXX","bank_name":"UniCredit Bank","valid_from":"2021-03-01","valid_until":"2026-11-30","approval_status":"Approved","approvals":2,"approvals_required":2},
    {"purpose":"Payout","holder":"BauParts GmbH","iban":"DE21 7004 0041 0222 4410 00","bic":"COBADEFFXXX","bank_name":"Commerzbank","valid_from":"2026-12-01","valid_until":null,"approval_status":"Pending","approvals":1,"approvals_required":2},
    {"purpose":"Direct debit","holder":"BauParts GmbH","iban":"DE44 7002 0270 0012 3130 00","bic":"HYVEDEMMXXX","bank_name":"UniCredit Bank","valid_from":"2022-04-01","valid_until":null,"approval_status":"Approved","approvals":2,"approvals_required":2}]'
 where id = 'bauparts-hq';

update supplier_associates set
  services = '[{"marketplace":"principal_urban_habitat","category":"Site Safety","service":"Scaffold supply","pricing_type":"Hourly rate","price":68,"unit":"per hour","available":true}]',
  regions  = '[{"country":"DE","state":"Bavaria","district":"Swabia","zip_codes":"86*, 87*, 89*"}]'
 where id = 'bauparts-augsburg';

update supplier_associates set
  services = '[{"marketplace":"principal_urban_habitat","category":"Construction","service":"Concrete formwork","pricing_type":"As per contract","price":null,"unit":null,"available":false}]',
  regions  = '[{"country":"DE","state":"Baden-Württemberg","district":"Stuttgart","zip_codes":"70*, 71*, 73*"}]'
 where id = 'bauparts-stuttgart';

-- Urban Habitat's own group company names ("Urbania" in the workbook).
update supplier_relations set group_companies = '[
    {"name":"Urban Habitat Residential GmbH","erp_system":"SAP S/4HANA Residential","role":"Creditor","creditor_no":"300045","debtor_no":null,"status":"Active","status_reason":null,"since":"2021-03-01"},
    {"name":"Urban Habitat Commercial GmbH","erp_system":"SAP S/4HANA Commercial","role":"Creditor & debtor","creditor_no":"310077","debtor_no":"100812","status":"Active","status_reason":null,"since":"2022-04-01"},
    {"name":"Urban Habitat Hotels GmbH","erp_system":"SAP S/4HANA Commercial","role":"Creditor","creditor_no":"310078","debtor_no":null,"status":"Blocked","status_reason":"Quality issues (ticket QM-2291)","since":"2026-09-14"}]'
 where id = 'rel:principal_urban_habitat:bauparts';

update supplier_relations set status_changed_by = 'Jonas Keller', status_changed_at = timestamptz '2026-11-02 09:00 Europe/Berlin'
 where id = 'rel:principal_nordwohn:bauparts';

-- ── Heckmann & Söhne: all fine, single branch ───────────────────────────────
update supplier_associates set
  legal_form = 'GmbH', register_no = 'HRB 48211', register_court = 'Düsseldorf Local Court',
  phone = '+49 211 1234 000', email = 'info@heckmann-soehne.de', website = 'heckmann-soehne.de',
  onboarding_status = 'Completed',
  contacts = '[{"name":"Tobias Heckmann","function":"Owner","area":"Management","phone":"+49 211 1234 006","extension":null,"mobile":null,"email":"tobias@heckmann-soehne.de","primary":true},
               {"name":"Miriam Kost","function":"Dispatcher","area":"Orders & dispatch","phone":"+49 211 1234 010","extension":"10","mobile":null,"email":"dispo@heckmann-soehne.de","primary":false}]',
  bank_accounts = '[{"purpose":"Payout","holder":"Heckmann & Söhne GmbH","iban":"DE12 3005 0110 1008 4471 22","bic":"DUSSDEDDXXX","bank_name":"Stadtsparkasse Düsseldorf","valid_from":"2020-01-01","valid_until":null,"approval_status":"Approved","approvals":2,"approvals_required":2}]'
 where id = 'heckmann-hq';

update supplier_relations set
  status = 'Approved', role = 'Creditor', business_partner_no = '4711-0102',
  owner_user_id = (select id from users where id = 'u-jonas-becker'), segmentation = 'A', premium = false,
  group_companies = '[
    {"name":"Urban Habitat Residential GmbH","erp_system":"SAP S/4HANA Residential","role":"Creditor","creditor_no":"300102","debtor_no":null,"status":"Active","status_reason":null,"since":"2020-02-01"},
    {"name":"Urban Habitat Commercial GmbH","erp_system":"SAP S/4HANA Commercial","role":"Creditor","creditor_no":"310102","debtor_no":null,"status":"Active","status_reason":null,"since":"2020-02-01"},
    {"name":"Urban Habitat Hotels GmbH","erp_system":"SAP S/4HANA Commercial","role":"Creditor","creditor_no":"310103","debtor_no":null,"status":"Active","status_reason":null,"since":"2023-06-01"}]'
 where id = 'rel:principal_urban_habitat:heckmann';

-- Completes Heckmann's required documents, so "all fine" really is all fine.
insert into supplier_docs (id, supplier_id, supplier_name, trade, document_name, document_category,
                           expiry_date, days_until_expiry, status, history)
values ('doc-heckmann-bank-confirmation', 'heckmann', 'Heckmann & Söhne GmbH', 'Logistics',
        'Bank Confirmation Letter', 'Finance', null, 0, 'valid', '[]')
on conflict (id) do nothing;

-- ── TechParts: no owner ─────────────────────────────────────────────────────
update supplier_associates set
  legal_form = 'AG', street = 'Mainzer Landstraße 120', postcode = '60327', city = 'Frankfurt am Main', country = 'Germany',
  phone = '+49 69 1234 000', email = 'info@techparts.eu', vat_id = 'DE811223344',
  bank_accounts = '[{"purpose":"Payout","holder":"TechParts Europa AG","iban":"DE55 5004 0000 0588 1123 00","bic":"COBADEFFXXX","bank_name":"Commerzbank","valid_from":"2022-01-01","valid_until":null,"approval_status":"Approved","approvals":2,"approvals_required":2}]'
 where id = 'techparts-hq';

update supplier_relations set
  status = 'Approved', role = 'Creditor', business_partner_no = '4711-0077', owner_user_id = null,
  group_companies = '[
    {"name":"Urban Habitat Commercial GmbH","erp_system":"SAP S/4HANA Commercial","role":"Creditor","creditor_no":"310077","debtor_no":null,"status":"Active","status_reason":null,"since":"2023-01-01"},
    {"name":"Urban Habitat Hotels GmbH","erp_system":"SAP S/4HANA Commercial","role":"Creditor","creditor_no":"310079","debtor_no":null,"status":"Active","status_reason":null,"since":"2023-01-01"}]'
 where id = 'rel:principal_urban_habitat:techparts';

-- ── Riedel: blocked automatically ───────────────────────────────────────────
update supplier_relations set
  status = 'Blocked', status_reason = 'Public Liability Insurance expired',
  status_changed_by = 'System', status_changed_at = timestamptz '2026-05-11 06:00 Europe/Berlin',
  role = 'Creditor', business_partner_no = '4711-0031',
  owner_user_id = (select id from users where id = 'u-katharina-wiedemann'),
  group_companies = '[
    {"name":"Urban Habitat Residential GmbH","erp_system":"SAP S/4HANA Residential","role":"Creditor","creditor_no":"300031","debtor_no":null,"status":"Active","status_reason":null,"since":"2019-05-01"},
    {"name":"Urban Habitat Commercial GmbH","erp_system":"SAP S/4HANA Commercial","role":"Creditor","creditor_no":"310031","debtor_no":null,"status":"Active","status_reason":null,"since":"2019-05-01"}]'
 where id = 'rel:principal_urban_habitat:riedel';

-- ── Steinbach: blocked manually ─────────────────────────────────────────────
update supplier_relations set
  status = 'Blocked', status_reason = 'Repeated safety violations on site (ticket QM-2310)',
  status_changed_by = 'Sabine Müller', status_changed_at = timestamptz '2026-10-14 09:30 Europe/Berlin',
  role = 'Creditor', business_partner_no = '4711-0058',
  owner_user_id = (select id from users where id = 'u-sabine-mueller'),
  group_companies = '[
    {"name":"Urban Habitat Residential GmbH","erp_system":"SAP S/4HANA Residential","role":"Creditor","creditor_no":"300058","debtor_no":null,"status":"Active","status_reason":null,"since":"2021-08-01"},
    {"name":"Urban Habitat Commercial GmbH","erp_system":"SAP S/4HANA Commercial","role":"Creditor","creditor_no":"310058","debtor_no":null,"status":"Active","status_reason":null,"since":"2021-08-01"},
    {"name":"Urban Habitat Hotels GmbH","erp_system":"SAP S/4HANA Commercial","role":"Creditor","creditor_no":"310059","debtor_no":null,"status":"Active","status_reason":null,"since":"2022-03-01"}]'
 where id = 'rel:principal_urban_habitat:steinbach';

-- Thiel is Blocked too (compliance); give it the automatic reason it has.
update supplier_relations set
  status_reason = coalesce(status_reason, 'Public Liability Insurance expired'),
  status_changed_by = coalesce(status_changed_by, 'System'),
  status_changed_at = coalesce(status_changed_at, timestamptz '2026-11-20 06:00 Europe/Berlin')
 where id = 'rel:principal_urban_habitat:thiel' and status = 'Blocked';

-- ── Hoffmann: inactive until a date ─────────────────────────────────────────
update supplier_relations set
  status = 'Inactive', status_reason = 'Winter break', status_until = '2027-03-01',
  status_changed_by = 'Leonie Hartmann', status_changed_at = timestamptz '2026-11-28 10:00 Europe/Berlin',
  role = 'Creditor', business_partner_no = '4711-0090',
  owner_user_id = (select id from users where id = 'u-leonie-hartmann'),
  group_companies = '[{"name":"Urban Habitat Residential GmbH","erp_system":"SAP S/4HANA Residential","role":"Creditor","creditor_no":"300090","debtor_no":null,"status":"Active","status_reason":null,"since":"2022-04-01"}]'
 where id = 'rel:principal_urban_habitat:hoffmann';

-- ── Keller: only required data ──────────────────────────────────────────────
-- Exactly the fields LYNK-114 marks Required, nothing optional.
update supplier_associates set
  branch_name = 'Berlin', legal_name = 'Keller Renovierungen GmbH', legal_form = 'GmbH',
  street = 'Oranienstraße 12', postcode = '10999', city = 'Berlin', country = 'Germany',
  phone = '+49 30 1234 000', email = 'info@keller-renovierung.de', vat_id = 'DE299118877',
  contacts = '[{"name":"Julia Keller","function":"Owner","area":"Management","phone":"+49 30 1234 025","extension":null,"mobile":null,"email":"julia@keller-renovierung.de","primary":true}]',
  bank_accounts = '[{"purpose":"Payout","holder":"Keller Renovierungen GmbH","iban":"DE70 1007 0000 0123 4567 89","bic":null,"bank_name":null,"valid_from":"2024-01-01","valid_until":null,"approval_status":"Approved","approvals":2,"approvals_required":2}]',
  services = '[{"marketplace":"principal_urban_habitat","category":"Renovation","service":"Renovation","pricing_type":null,"price":null,"unit":null,"available":true}]',
  regions = '[{"country":"DE","state":"Berlin","district":null,"zip_codes":null}]'
 where id = 'keller-hq';

update supplier_relations set
  status = 'Approved', role = 'Creditor', business_partner_no = '4711-0140',
  owner_user_id = (select id from users where id = 'u-tobias-huber'),
  group_companies = '[{"name":"Urban Habitat Residential GmbH","erp_system":"SAP S/4HANA Residential","role":"Creditor","creditor_no":"300140","debtor_no":null,"status":"Active","status_reason":null,"since":"2024-01-01"}]'
 where id = 'rel:principal_urban_habitat:keller';

-- ── Status history for the seeded states ────────────────────────────────────
insert into activity_log (occurred_at, actor, entity_name, supplier_id, principal_id, action, detail, tone, kind)
select v.occurred_at, v.actor, s.name, v.supplier_id, v.principal_id, v.action, v.detail, v.tone, 'status'
from (values
  (timestamptz '2026-09-14 11:00 Europe/Berlin', 'Lukas Hoffmann', 'bauparts', 'principal_urban_habitat',
    'Supplier blocked for Urban Habitat Hotels GmbH', 'Quality issues (ticket QM-2291)', 'critical'),
  (timestamptz '2026-11-02 09:00 Europe/Berlin', 'Jonas Keller', 'bauparts', 'principal_nordwohn',
    'Set inactive until 2027-01-06', 'Company holidays', 'warning'),
  (timestamptz '2026-05-11 06:00 Europe/Berlin', 'System', 'riedel', 'principal_urban_habitat',
    'Public Liability Insurance expired — supplier blocked', 'Automatic block (missing document)', 'critical'),
  (timestamptz '2026-10-14 09:30 Europe/Berlin', 'Sabine Müller', 'steinbach', 'principal_urban_habitat',
    'Supplier blocked', 'Repeated safety violations on site (ticket QM-2310)', 'critical'),
  (timestamptz '2026-11-20 06:00 Europe/Berlin', 'System', 'thiel', 'principal_urban_habitat',
    'Public Liability Insurance expired — supplier blocked', 'Automatic block (missing document)', 'critical'),
  (timestamptz '2026-11-28 10:00 Europe/Berlin', 'Leonie Hartmann', 'hoffmann', 'principal_urban_habitat',
    'Set inactive until 2027-03-01', 'Winter break', 'warning')
) as v(occurred_at, actor, supplier_id, principal_id, action, detail, tone)
join suppliers s on s.id = v.supplier_id
where not exists (
  select 1 from activity_log l
   where l.supplier_id = v.supplier_id and l.principal_id = v.principal_id and l.action = v.action
);

-- ── LYNK-114: internal notes (same as 2026-12-03_supplier_notes.sql) ──────────
-- == Notes ===================================================================
-- Seeded notes have fixed ids, so a re-run skips them.
insert into supplier_notes (id, relation_id, author_user_id, author_name, body, pinned, created_at, updated_at)
select v.id, v.relation_id, (select u.id from users u where u.id = v.author_user_id),
       v.author_name, v.body, v.pinned, v.created_at, v.created_at
from (values
  ('note-bauparts-uh-1', 'rel:principal_urban_habitat:bauparts', 'u-sabine-mueller', U&'Sabine M\00FCller',
    'Preferred partner for scaffolding in the Munich area. Framework renewal in negotiation.', true,
    timestamptz '2026-10-15 10:00 Europe/Berlin'),
  ('note-bauparts-uh-2', 'rel:principal_urban_habitat:bauparts', null, 'Lukas Hoffmann',
    'Duplicate business partner 4711-0091 was merged with this record.', false,
    timestamptz '2026-09-12 14:30 Europe/Berlin'),
  ('note-bauparts-nw-1', 'rel:principal_nordwohn:bauparts', null, 'Jonas Keller',
    'Only scaffolding orders.', true,
    timestamptz '2026-11-02 09:15 Europe/Berlin')
) as v(id, relation_id, author_user_id, author_name, body, pinned, created_at)
where exists (select 1 from supplier_relations r where r.id = v.relation_id)
on conflict (id) do nothing;

-- Any other relation's internal note moves over as a pinned note by its owner.
insert into supplier_notes (id, relation_id, author_user_id, author_name, body, pinned, created_at, updated_at)
select 'note-migrated-' || r.id, r.id, r.owner_user_id, coalesce(u.name, 'Unknown'),
       r.internal_note, true, r.created_at, r.created_at
from supplier_relations r
left join users u on u.id = r.owner_user_id
where coalesce(trim(r.internal_note), '') <> ''
  and r.id not in ('rel:principal_urban_habitat:bauparts', 'rel:principal_nordwohn:bauparts')
on conflict (id) do nothing;

-- ── LYNK-114: document review (same as 2026-12-03_document_review.sql) ────────
-- == IBAN change: the Commerzbank account, first approval by Jonas Becker ====
update data_governance_requests set
  requested_by = 'Laura Heinz',
  requested_at = '27 Nov 2026, 09:14',
  reason = 'New payout account at Commerzbank, valid as of 01 Dec 2026. The UniCredit account ends on 30 Nov 2026.',
  fields = '[{"label":"IBAN","before":"DE44 7002 0270 0012 3130 00","after":"DE21 7004 0041 0222 4410 00","sensitive":true},
             {"label":"Bank Name","before":"UniCredit Bank","after":"Commerzbank"},
             {"label":"BIC / SWIFT","before":"HYVEDEMMXXX","after":"COBADEFFXXX"},
             {"label":"Valid from","before":"2021-03-01","after":"2026-12-01"}]',
  status = U&'Endorsed \2014 Awaiting 2nd Approval',
  approval_step = 2,
  endorsed_by = (select id from users where id = 'u-jonas-becker'),
  endorsed_at = '28 Nov 2026, 16:05',
  rejection_reason = null
 where id = 'dgr-1';

update tickets set
  title = U&'IBAN change request \2014 awaiting second approval',
  age_label = '5 days ago', primary_action = 'Approve',
  status = 'To do', resolved = false, resolved_at = null
 where id = 't5';

-- == BauParts documents ======================================================
-- Conflict Minerals: the supplier resubmitted as requested.
-- \u0055 is U: the SQL Editor reads a keyword plus a word as a table name, even inside strings.
update supplier_docs set
  expiry_date = '30 Sep 2027', days_until_expiry = 301, status = 'pending-review',
  status_note = 'BauParts GmbH resubmitted the declaration as requested. It is waiting for your review.',
  uploaded_by = 'Laura Heinz', uploaded_at = timestamptz '2026-11-28 10:20 Europe/Berlin',
  check_result = 'Manual review', file_url = '/samples/sample-document.pdf',
  history = '[{"date":"02 Feb 2026","event":"Document uploaded by supplier","actor":"Jonas Bauer","type":"upload"},
              {"date":"05 Feb 2026","event":"\u0055pdate requested","actor":"Sabine M\u00fcller","type":"update-requested","reason":"Unreadable or incomplete","comment":"Smelter list is incomplete."},
              {"date":"28 Nov 2026","event":"Resubmitted by supplier","actor":"Laura Heinz","type":"upload"}]'
 where id = 'doc-002';

-- ISO 9001: renewal waiting for review (history unchanged). Status set here too,
-- so the check holds even if the renewal was approved in the app before.
update supplier_docs set
  status = 'pending-review',
  uploaded_by = 'Jonas Bauer', uploaded_at = timestamptz '2026-06-20 14:12 Europe/Berlin',
  check_result = 'Manual review', file_url = '/samples/sample-document.pdf'
 where id = 'doc-003';

-- Trade Licence: approved, expiring 14 Feb 2027.
update supplier_docs set
  expiry_date = '14 Feb 2027', days_until_expiry = 73, status = 'warning-60',
  uploaded_by = 'Laura Heinz', uploaded_at = timestamptz '2024-08-31 11:00 Europe/Berlin',
  check_result = 'Manual review', file_url = '/samples/sample-document.pdf',
  history = '[{"date":"31 Aug 2024","event":"Document verified \u2014 valid","actor":"System","type":"verified"},
              {"date":"01 Dec 2026","event":"Reminder sent automatically","actor":"System","type":"reminder"}]'
 where id = 'doc-006';

insert into supplier_docs (id, supplier_id, supplier_name, trade, document_name, document_category,
                           expiry_date, days_until_expiry, does_not_expire, status, status_note, history,
                           uploaded_by, uploaded_at, check_result, requires_four_eyes,
                           first_approved_by, first_approved_at, data_change_id, file_url)
values
  ('doc-bauparts-48b', 'bauparts', 'BauParts GmbH', 'Construction',
    U&'Exemption certificate \00A7 48b EStG', 'Tax', '31 Dec 2027', 393, false, 'valid', null,
    '[{"date":"03 Nov 2026","event":"Document uploaded by supplier","actor":"Laura Heinz","type":"upload"},
      {"date":"03 Nov 2026","event":"BZSt online check passed","actor":"System","type":"verified"},
      {"date":"04 Nov 2026","event":"Approved","actor":"Sabine M\u00fcller","type":"approved"}]',
    'Laura Heinz', timestamptz '2026-11-03 09:00 Europe/Berlin',
    U&'BZSt online check passed \00B7 03 Nov 2026', false, null, null, null, '/samples/sample-document.pdf'),
  ('doc-bauparts-coc', 'bauparts', 'BauParts GmbH', 'Construction',
    'Code of Conduct', 'Compliance', null, 0, true, 'valid', null,
    '[{"date":"12 Mar 2025","event":"Signed by supplier","actor":"Laura Heinz","type":"upload"},
      {"date":"14 Mar 2025","event":"Approved","actor":"Sabine M\u00fcller","type":"approved"}]',
    'Laura Heinz', timestamptz '2025-03-12 10:41 Europe/Berlin',
    'Signed', false, null, null, null, '/samples/sample-document.pdf'),
  ('doc-bauparts-bank-confirmation', 'bauparts', 'BauParts GmbH', 'Construction',
    'Bank confirmation', 'Finance', null, 0, true, 'pending-review',
    'Confirms the new Commerzbank payout account. Needs a second approval by a different person.',
    '[{"date":"27 Nov 2026","event":"Document uploaded by supplier","actor":"Laura Heinz","type":"upload"},
      {"date":"28 Nov 2026","event":"First approval","actor":"Jonas Becker","type":"first-approval"}]',
    'Laura Heinz', timestamptz '2026-11-27 09:14 Europe/Berlin',
    null, true, (select id from users where id = 'u-jonas-becker'),
    timestamptz '2026-11-28 16:05 Europe/Berlin',
    (select id from data_governance_requests where id = 'dgr-1'), '/samples/sample-document.pdf')
on conflict (id) do update set
  document_name = excluded.document_name, document_category = excluded.document_category,
  expiry_date = excluded.expiry_date, days_until_expiry = excluded.days_until_expiry,
  does_not_expire = excluded.does_not_expire, status = excluded.status, status_note = excluded.status_note,
  history = excluded.history, uploaded_by = excluded.uploaded_by, uploaded_at = excluded.uploaded_at,
  check_result = excluded.check_result, requires_four_eyes = excluded.requires_four_eyes,
  first_approved_by = excluded.first_approved_by, first_approved_at = excluded.first_approved_at,
  data_change_id = excluded.data_change_id, file_url = excluded.file_url;

-- Heckmann's bank confirmation is four-eyes too (already approved).
update supplier_docs set requires_four_eyes = true, does_not_expire = true
 where id = 'doc-heckmann-bank-confirmation';

-- == Ticket for the resubmitted declaration ==================================
insert into tickets (id, title, criticality, entity_name, entity_type, age_label, primary_action,
                     source, category, target_id)
values ('t-bauparts-cmd', U&'Conflict Minerals Declaration \2014 resubmitted, review needed', 'high',
        'BauParts GmbH', 'Supplier', '5 days ago', 'Review', 'compliance-monitoring',
        'Document compliance', 'doc-002')
on conflict (id) do update set
  title = excluded.title, primary_action = excluded.primary_action, target_id = excluded.target_id,
  status = 'To do', resolved = false, resolved_at = null;

-- == Activity: the resubmission ==============================================
insert into activity_log (occurred_at, actor, entity_name, supplier_id, principal_id, action, detail, tone, kind)
select timestamptz '2026-11-28 10:20 Europe/Berlin', 'Laura Heinz', 'BauParts GmbH', 'bauparts',
       'principal_urban_habitat', 'Document resubmitted by supplier', 'Conflict Minerals Declaration',
       'warning', 'document'
where exists (select 1 from suppliers where id = 'bauparts')
  and not exists (select 1 from activity_log
                   where supplier_id = 'bauparts' and action = 'Document resubmitted by supplier'
                     and detail = 'Conflict Minerals Declaration');

-- -- LYNK-114: principal-only sections, note attachments, contract file names
--    (same as 2026-12-05_profile_internal_sections.sql) --------------------
-- == BauParts relations ======================================================
update supplier_relations set
  id_no_2 = '300045',
  team_code = 'PB-01',
  erp_sync_status = 'synced',
  erp_synced_at = timestamptz '2026-11-12 08:14 Europe/Berlin',
  sepa_mandates = '[{"company":"Urban Habitat Commercial GmbH","reference":"URB-C-000812","since":"2022-04-01","status":"Active (B2B)"}]',
  additional_fields = '[{"label":"SAP search term 1 / 2","value":"BAUPARTS / MUC","maintained_by":"Principal"},
                        {"label":"KYC compliance check","value":"Passed 10 Mar 2026","maintained_by":"Principal (compliance team)"}]'
 where id = 'rel:principal_urban_habitat:bauparts';

update supplier_relations set
  erp_sync_status = 'not-connected',
  erp_synced_at = null,
  additional_fields = '[{"label":"Framework category","value":"B - regional","maintained_by":"Principal"}]'
 where id = 'rel:principal_nordwohn:bauparts';

-- == Note with the Q2 audit report ===========================================
insert into supplier_notes (id, relation_id, author_user_id, author_name, body, pinned, attachments, created_at, updated_at)
select 'note-bauparts-uh-audit', 'rel:principal_urban_habitat:bauparts',
       (select u.id from users u where u.id = 'u-sabine-mueller'), U&'Sabine M\00FCller',
       U&'Q2 audit done on site in M\00FCnchen. Report attached.', false,
       '[{"name":"Audit_Q2-2026.pdf","file_url":"/samples/sample-document.pdf"}]',
       timestamptz '2026-06-30 16:00 Europe/Berlin', timestamptz '2026-06-30 16:00 Europe/Berlin'
where exists (select 1 from supplier_relations where id = 'rel:principal_urban_habitat:bauparts')
on conflict (id) do update set attachments = excluded.attachments;

-- == Framework contract PDF ==================================================
update contracts set file_name = 'Framework_FWK-2024-0047.pdf' where ref = 'FWK-2024-0047';

-- == LYNK-114: Contracts tab (2026-12-06_contracts_profile.sql) ==============
update contracts set
  title = 'Scaffolding and site safety Bavaria',
  start_date = '01 Jul 2024',
  end_date = '18 Dec 2026'
 where ref = 'FWK-2024-0047';

-- == LYNK-114: portal status, reason split (2026-12-06_portal_status.sql) ======
-- == Split the existing reasons ==============================================
update supplier_relations
   set status_automatic = true
 where status = 'Blocked' and status_changed_by = 'System' and not status_automatic;

update supplier_relations set status_reason_category = case
    when status_automatic then 'Missing document'
    when status_reason ilike 'Quality issues%' or status_reason ilike '%safety%' then 'Quality issues'
    when status_reason ilike 'Compliance violation%' then 'Compliance violation'
    when status_reason ilike 'Payment or fraud suspicion%' then 'Payment or fraud suspicion'
    when status_reason ilike 'Contract breach%' then 'Contract breach'
    when status_reason ilike 'Company holidays%' or status_reason ilike 'Winter break%' then 'Company holidays'
    when status_reason ilike 'Capacity limit%' then 'Capacity limit'
    else 'Other'
  end
 where status in ('Blocked', 'Inactive') and status_reason_category is null;

-- The old text becomes the internal comment, unless it was only the category.
update supplier_relations
   set status_comment = status_reason
 where status_comment is null
   and status_reason is not null
   and status_reason <> coalesce(status_reason_category, '');

-- Blocked group companies: shared category next to the internal reason.
update supplier_relations r
   set group_companies = (
     select jsonb_agg(
              case when g->>'status' = 'Blocked' and g->>'status_reason_category' is null
                   then g || jsonb_build_object('status_reason_category',
                          case when g->>'status_reason' ilike 'Quality issues%' then 'Quality issues'
                               when g->>'status_reason' ilike 'Compliance violation%' then 'Compliance violation'
                               when g->>'status_reason' ilike 'Payment or fraud suspicion%' then 'Payment or fraud suspicion'
                               when g->>'status_reason' ilike 'Contract breach%' then 'Contract breach'
                               else 'Other' end)
                   else g end
              order by t.ord)
       from jsonb_array_elements(r.group_companies) with ordinality as t(g, ord))
 where jsonb_typeof(r.group_companies) = 'array'
   and jsonb_array_length(r.group_companies) > 0
   and exists (select 1 from jsonb_array_elements(r.group_companies) g
                where g->>'status' = 'Blocked' and g->>'status_reason_category' is null);

-- == LYNK-114: second tenant, Nordwohn AG (2026-12-06_principal_switch.sql) ====
-- == Jonas Keller (Nordwohn) =================================================
insert into users (id, name, email, team, avatar_initials, principal_id)
values ('u-jonas-keller', 'Jonas Keller', 'jonas.keller@nordwohn.de', 'Einkauf Nordwohn', 'JK', 'principal_nordwohn')
on conflict (id) do update set principal_id = excluded.principal_id, team = excluded.team;

update supplier_relations set owner_user_id = 'u-jonas-keller'
 where id = 'rel:principal_nordwohn:bauparts' and owner_user_id is null;

update supplier_notes set author_user_id = 'u-jonas-keller'
 where id = 'note-bauparts-nw-1' and author_user_id is null;

-- == Nordwohn requirement: tariff compliance declaration =====================
insert into supplier_docs (id, supplier_id, supplier_name, trade, document_name, document_category,
                           expiry_date, days_until_expiry, does_not_expire, status, status_note, history,
                           uploaded_by, uploaded_at, check_result, file_url, principal_id)
select 'doc-bauparts-nw-tariff', 'bauparts', 'BauParts GmbH', 'Construction',
       'Tariff compliance declaration', 'Compliance', '31 Dec 2026', 25, false, 'pending-review',
       'BauParts GmbH uploaded the declaration for 2026. It is waiting for your review.',
       '[{"date":"02 Dec 2026","event":"Document uploaded by supplier","actor":"Laura Heinz","type":"upload"}]',
       'Laura Heinz', timestamptz '2026-12-02 10:30 Europe/Berlin', 'Manual review',
       '/samples/sample-document.pdf', 'principal_nordwohn'
where exists (select 1 from suppliers where id = 'bauparts')
on conflict (id) do update set principal_id = excluded.principal_id;

-- == Nordwohn framework contract =============================================
insert into contracts (id, supplier_name, ref, type, annual_value, end_date, renewal_by, notice_period,
                       time_left_label, status, file_name, title, start_date, principal_id)
values ('c-nw-1', 'BauParts GmbH', 'NW-RV-2025-12', 'Framework', 95000, '31 Dec 2027', '30 Sep 2027', '90d',
        '390d left', 'Active', 'Rahmenvertrag_NW-RV-2025-12.pdf', 'Scaffolding services', '01 Jan 2025',
        'principal_nordwohn')
on conflict (id) do update set principal_id = excluded.principal_id, title = excluded.title,
  start_date = excluded.start_date, file_name = excluded.file_name;

-- == Nordwohn task ===========================================================
insert into tickets (id, title, criticality, entity_name, entity_type, age_label, primary_action,
                     source, category, target_id, status, assignee_id, principal_id)
values ('t-nw-1', 'Tariff compliance declaration - review needed', 'high', 'BauParts GmbH', 'Supplier',
        '4 days ago', 'Review', 'compliance-monitoring', 'Document compliance', 'doc-bauparts-nw-tariff',
        'To do', 'u-jonas-keller', 'principal_nordwohn')
on conflict (id) do update set principal_id = excluded.principal_id, assignee_id = excluded.assignee_id;

-- == LYNK-114: healthy supplier scenario, Vogel Dachtechnik (2026-12-07_healthy_supplier.sql) ==
-- == Company data, contacts, bank accounts (head office = only branch) =======
update supplier_associates set
  branch_name = U&'D\00FCsseldorf',
  legal_form = 'GmbH',
  industry = 'Roofing',
  vat_id = 'DE301558214',
  tax_number = '103/5714/2208',
  register_no = 'HRB 81422',
  register_court = U&'D\00FCsseldorf Local Court',
  website = 'vogel-dach.de',
  street = 'Kesselstrasse 9',
  postcode = '40221',
  city = U&'D\00FCsseldorf',
  country = 'Germany',
  phone = '+49 211 1234 000',
  email = 'info@vogel-dach.de',
  correspondence_language = 'German',
  onboarding_status = 'Completed',
  contacts = '[{"area":"Orders & dispatch","name":"Hans Vogel","function":"Owner","phone":"+49 211 1234 015","extension":"15","mobile":"+49 171 223 4015","email":"hans@vogel-dach.de","primary":true},
               {"area":"Accounting","name":"Petra Lenz","function":"Bookkeeping","phone":"+49 211 1234 020","extension":"20","mobile":null,"email":"buchhaltung@vogel-dach.de","primary":false},
               {"area":"Emergency","name":"Storm damage hotline","function":"24/7 dispatch","phone":"+49 211 1234 999","extension":null,"mobile":null,"email":"notdienst@vogel-dach.de","primary":false}]',
  bank_accounts = '[{"purpose":"Payout","holder":"Vogel Dachtechnik GmbH","iban":"DE12 3005 0110 1008 4471 25","bic":"DUSSDEDDXXX","bank_name":"Stadtsparkasse Duesseldorf","valid_from":"2023-01-01","valid_until":null,"approval_status":"Approved","approvals":2,"approvals_required":2}]',
  updated_at = now()
 where id = 'vogel-hq';

-- == Relation with Urban Habitat ==============================================
update supplier_relations set
  status = 'Approved',
  role = 'Creditor',
  business_partner_no = '4711-0095',
  owner_user_id = (select u.id from users u where u.id = 'u-leonie-hartmann'),
  segmentation = 'A',
  premium = true,
  id_no_2 = '300112',
  team_code = 'RF-02',
  erp_sync_status = 'synced',
  erp_synced_at = timestamptz '2026-12-01 07:30 Europe/Berlin',
  group_companies = '[{"name":"Urban Habitat Residential GmbH","erp_system":"SAP S/4HANA Residential","role":"Creditor","creditor_no":"300112","debtor_no":null,"status":"Active","status_reason":null,"since":"2023-02-01"},
                      {"name":"Urban Habitat Commercial GmbH","erp_system":"SAP S/4HANA Commercial","role":"Creditor","creditor_no":"310140","debtor_no":null,"status":"Active","status_reason":null,"since":"2023-02-01"}]',
  additional_fields = '[{"label":"SAP search term 1 / 2","value":"VOGEL / DUS","maintained_by":"Principal"}]'
 where id = 'rel:principal_urban_habitat:vogel';

-- == Required documents, all approved =========================================
insert into supplier_docs (id, supplier_id, supplier_name, trade, document_name, document_category,
                           expiry_date, days_until_expiry, does_not_expire, status, history,
                           uploaded_by, uploaded_at, check_result, file_url)
select v.id, 'vogel', 'Vogel Dachtechnik GmbH', 'Roofing', v.name, v.category, v.expiry, v.days, v.no_expiry,
       'valid', v.history::jsonb, 'Hans Vogel', v.uploaded, v.check_result, '/samples/sample-document.pdf'
from (values
  ('doc-vogel-incorporation', 'Certificate of Incorporation', 'Legal', null, 0, true,
   timestamptz '2023-01-12 09:00 Europe/Berlin', 'Manual review passed',
   '[{"date":"12 Jan 2023","event":"Document uploaded by supplier","actor":"Hans Vogel","type":"upload"},{"date":"13 Jan 2023","event":"Approved","actor":"Leonie Hartmann","type":"approved"}]'),
  ('doc-vogel-vat', 'VAT Registration Certificate', 'Tax', null, 0, true,
   timestamptz '2023-01-12 09:05 Europe/Berlin', 'Manual review passed',
   '[{"date":"12 Jan 2023","event":"Document uploaded by supplier","actor":"Hans Vogel","type":"upload"},{"date":"13 Jan 2023","event":"Approved","actor":"Leonie Hartmann","type":"approved"}]'),
  ('doc-vogel-liability', 'Public Liability Insurance', 'Insurance', '31 Aug 2028', 634, false,
   timestamptz '2026-08-20 14:10 Europe/Berlin', 'Manual review passed',
   '[{"date":"20 Aug 2026","event":"Document uploaded by supplier","actor":"Hans Vogel","type":"upload"},{"date":"21 Aug 2026","event":"Approved","actor":"Leonie Hartmann","type":"approved"}]'),
  ('doc-vogel-bank', 'Bank Confirmation Letter', 'Finance', null, 0, true,
   timestamptz '2023-01-12 09:10 Europe/Berlin', 'Four-eyes approval complete',
   '[{"date":"12 Jan 2023","event":"Document uploaded by supplier","actor":"Hans Vogel","type":"upload"},{"date":"16 Jan 2023","event":"Approved (second approval)","actor":"Leonie Hartmann","type":"approved"}]'),
  ('doc-vogel-trade', 'Trade Licence', 'Legal', '30 Jun 2029', 937, false,
   timestamptz '2026-11-09 10:00 Europe/Berlin', 'Manual review passed',
   '[{"date":"9 Nov 2026","event":"Document uploaded by supplier","actor":"Hans Vogel","type":"upload"},{"date":"10 Nov 2026","event":"Approved","actor":"Leonie Hartmann","type":"approved"}]')
) as v(id, name, category, expiry, days, no_expiry, uploaded, check_result, history)
where exists (select 1 from suppliers where id = 'vogel')
on conflict (id) do update set
  status = excluded.status, expiry_date = excluded.expiry_date, days_until_expiry = excluded.days_until_expiry,
  does_not_expire = excluded.does_not_expire, history = excluded.history, check_result = excluded.check_result,
  file_url = excluded.file_url;

update supplier_docs set file_url = '/samples/sample-document.pdf' where id = 'doc-018' and file_url is null;

-- == Contract: active until 2028 ==============================================
update contracts set
  title = 'Roof maintenance and storm damage NRW',
  start_date = '01 Feb 2026',
  end_date = '31 Jan 2028',
  renewal_by = '31 Oct 2027',
  time_left_label = '421d left',
  status = 'Active',
  file_name = 'Service_SVC-2026-0031.pdf'
 where id = 'c8';

-- == A short, calm history ====================================================
insert into activity_log (occurred_at, actor, entity_name, supplier_id, principal_id, action, detail, tone, kind)
select v.at, v.actor, 'Vogel Dachtechnik GmbH', 'vogel', 'principal_urban_habitat', v.action, v.detail, v.tone, v.kind
from (values
  (timestamptz '2026-11-10 10:00 Europe/Berlin', 'Leonie Hartmann', 'Document approved: Trade Licence', null, 'success', 'document'),
  (timestamptz '2025-12-15 09:00 Europe/Berlin', 'Leonie Hartmann', 'Profile last updated ' || U&'\2014' || ' annual review', null, 'medium', 'data')
) as v(at, actor, action, detail, tone, kind)
where exists (select 1 from suppliers where id = 'vogel')
  and not exists (select 1 from activity_log a where a.supplier_id = 'vogel' and a.action = v.action and a.occurred_at = v.at);
