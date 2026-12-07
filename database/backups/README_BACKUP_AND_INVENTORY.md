# Pre-Reestablishment Full Backup & Inventory

- **Backup Timestamp**: 2026-12-04T18:04:21.715Z
- **Snapshot JSON**: `database/backups/pre_reestablishment_backup_2026_12_04.json`
- **Schema SQL Snapshot**: `database/backups/pre_reestablishment_schema_snapshot.sql`
- **Schema Objects in Snapshot**: 42 tables, 0 indexes, 2 RLS policies.

## 1. Live Supabase Tables Status
| Table | HTTP | Row Count | Notes |
|---|---:|---:|---|
| `departments` | 200 | 0 | OK |
| `job_positions` | 200 | 0 | OK |
| `app_users` | 200 | 0 | OK |
| `roles` | 200 | 0 | OK |
| `user_roles` | 200 | 0 | OK |
| `permissions` | 200 | 0 | OK |
| `role_permissions` | 200 | 0 | OK |
| `user_permission_overrides` | 200 | 0 | OK |
| `telecom_lines` | 200 | 0 | OK |
| `domains` | 200 | 0 | OK |
| `wanted_domains` | 200 | 0 | OK |
| `providers` | 200 | 0 | OK |
| `api_keys` | 200 | 0 | OK |
| `sites` | 200 | 0 | OK |
| `payments` | 200 | 0 | OK |
| `apps` | 200 | 0 | OK |
| `deliverables` | 200 | 0 | OK |
| `team` | 200 | 0 | OK |
| `hardware_assets` | 200 | 0 | OK |
| `suppliers` | 200 | 0 | OK |
| `invoices` | 200 | 0 | OK |
| `payment_schedule` | 200 | 0 | OK |
| `ledger_entries` | 200 | 5 | OK |
| `sla_agreements` | 200 | 0 | OK |
| `documents` | 200 | 9 | OK |
| `legal_records` | 200 | 6 | OK |
| `operations_cases` | 200 | 4 | OK |
| `task_assignments` | 200 | 0 | OK |
| `approval_requests` | 200 | 0 | OK |
| `dashboard_questions` | 200 | 0 | OK |
| `marketing_topics` | 200 | 0 | OK |
| `decisions_log` | 200 | 0 | OK |
| `backup_jobs` | 200 | 0 | OK |
| `master_registry` | 200 | 0 | OK |
| `archived_questions` | 200 | 0 | OK |
| `partners_4b` | 200 | 0 | OK |
| `partner_vehicle_inspections` | 200 | 0 | OK |
| `tourism_suppliers` | 200 | 0 | OK |
| `audit_log` | 200 | 0 | OK |
| `audit_logs` | 200 | 183 | OK |
| `integrations` | 200 | 0 | OK |
| `api_secrets` | 401 | - | {"code":"42501","details":null,"hint":"Grant the required privileges to the current role with: GRANT SELECT ON public.ap |
| `marketing_app_progress` | 404 | - | {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public.marketing_app_progress' in the |
| `registry_verifications` | 404 | - | {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public.registry_verifications' in the |
| `meshawir_team_profiles` | 200 | 0 | OK |
| `meshawir_rack_devices` | 200 | 0 | OK |
| `meshawir_rack_ports` | 200 | 0 | OK |
| `meshawir_cctv_cameras` | 200 | 0 | OK |
| `meshawir_voip_extensions` | 200 | 0 | OK |
| `meshawir_quotations` | 200 | 0 | OK |
| `meshawir_facility_zones` | 200 | 0 | OK |
| `meshawir_legal_dossiers` | 200 | 0 | OK |
| `floor_plan_state` | 404 | - | {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public.floor_plan_state' in the schem |
| `joint_tasks` | 404 | - | {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public.joint_tasks' in the schema cac |
| `handover_items` | 404 | - | {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public.handover_items' in the schema  |

## 2. Excel Workbook Inventory (`public/exports/NOUB_CRM_Meshawir_Latest.xlsx`)
| Sheet | Row Count | Sample Columns |
|---|---:|---|
| ملخص المشاريع (9) | 9 | الكود, اسم_المشروع, الأولوية, التصنيف, حالة_المعرفة, الحالة_التنفيذية |
| الاتصالات | 4 | الاسم_والوصف, النوع, الرقم_أو_المرجع, الخدمة, المزود, الباقة |
| الدومينات والاستضافة | 2 | الدومين_أو_الخدمة, النوع, المزود, تاريخ_الاشتراك, الدورة, المبلغ_ج_م |
| دومينات مطلوبة | 3 | الاسم_المقترح, الامتداد, المزود, السعر_السنوي, الأولوية, الحالة |
| مزودو الخدمات والبوابات (20) | 20 | المزود, التصنيف, مدير_الحساب, اسم_المستخدم, رابط_الدخول, الحالة |
| مفاتيح API والخدمات | 17 | المصدر, المزود, الخدمة, التطبيق, البيئة, اسم_المفتاح |
| المواقع والبريد (Zoho) | 6 | النوع, الاسم_أو_البريد, الرابط, الغرض_أو_الدور, المزود_أو_السعة, المسؤول |
| الفواتير والسداد والعقود | 16 | المصدر, رقم_المرجع, البيان, التاريخ, قبل_الضريبة_ج_م, الضريبة_ج_م |
| التطبيقات ومسار الاستلام | 5 | السجل, التطبيق, المرحلة, البند, المسؤول, المستهدف |
| الهيكل الوظيفي (18) | 18 | الترتيب, الاسم_الكامل, المسمى_الوظيفي, القطاع, الكفاءة, البريد |
| المهام التنفيذية (15) | 15 | رقم_المهمة, المشروع, المحور, العنوان, الأولوية, الحالة |
| المهام المشتركة (105) | 105 | رقم_البند, القسم, البند, الحالة, المسؤول |
| الراك والمنافذ (27U) | 58 | الجهاز_بالراك, رقم_المنفذ, التسمية, الحالة, الجهاز_المتصل, الموقع_أو_المستخدم |
| الكاميرات والتحويلات | 44 | الفئة, المرجع, الاسم_أو_الموقع, التفاصيل, الشبكة_أو_المنفذ, الحالة |
| مصفوفة التحقق (30) | 30 | رقم, المحور, البند, حالة_المعرفة, السياق_والتحفظ, ملاحظة_التحقق |
| السجل الشامل (450) | 450 | رقم_البند, القسم, النوع, البيان, المسؤول, الحالة |
| فريق ومواضيع الدعاية | 12 | القسم, العنوان_أو_الاسم, التطبيق_أو_الدور, التوقيت_أو_الحساب, المسؤول, الحالة |
| صلاحيات الحسابات (19) | 19 | اسم_المستخدم, التسمية, الدور, الحالة, صلاحية_الإضافة, صلاحية_التعديل |
| التضاربات والمقترحات (15) | 15 | النوع, رقم, المعرف, البند, الطرف_الأول_أو_الاقتراح_1, الطرف_الثاني_أو_الاقتراح_2 |
| تسليم 4B وتفصيل WE | 15 | القسم, المرجع, البند, التصنيف_أو_المواصفة, التفاصيل, الإجراء_أو_القيمة_السنوية_ج_م |
| توزيع وإسناد المهام | 1 | ملاحظة |
| بنك القرارات المعلّقة (36) | 36 | رقم, المحور, السؤال, الاقتراح_المعروض, الإجابة_المختارة, نص_حر_إضافي |

## 3. Honest Availability Audit of Sources
- **Available & Extracted**:
  - Live Supabase tables (`documents`: 9, `legal_records`: 6, `operations_cases`: 4, `ledger_entries`: 5, `audit_logs`: 183 state snapshots)
  - Excel Workbook `public/exports/NOUB_CRM_Meshawir_Latest.xlsx` (22 sheets, 900 rows)
  - SQL Dump `public/exports/meshawir_noub_crm_latest.sql` (2,508 lines) & `phase1_migration_final.sql` & `schema_only_dump.sql`
  - Source seed & master datasets under `src/data/*.ts` (450 Master Registry, 105 Joint Tasks, 86+14 Questions, 36 Decisions, Meshawir ecosystem, Handover, Floor Plan, Operational Seeds, Document Extraction Batch)
  - PDF Tax Invoice `public/assets/aistudio/DJS8K95P056MXPZYZ61QTH7M10_4e8f72e1.pdf` (Digital Dreams ETA `SO-4-4310`, 59,625.00 EGP)
- **Unavailable / Restricted Sources (Explicitly Logged in Archive as `source_unavailable`)**:
  - `public.api_secrets` in Supabase: HTTP 401 permission denied for anon/publishable key (logged transparently, not fabricated).
  - Prior external conversational transcripts outside repository disk & PDF attachment: not present on workspace filesystem (logged transparently as unavailable unless re-supplied by Super Admin).