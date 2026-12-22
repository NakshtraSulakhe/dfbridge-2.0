# Role & Permission Mapping — DemandFlow Bridge

**Source:** `includes/auth.php`, `config/access/manifest.php`, `config/access/navigation.php`, `includes/constants.php`

---

## 1. Authentication & Security Controls (`includes/auth.php`)

1. **Session Management:**
   - File-based PHP sessions (`tmp/sessions`), `HttpOnly = 1`, `SameSite = Lax`, `use_strict_mode = 1`.
   - Idle timeout: `900` seconds (`CRM_SESSION_IDLE_TIMEOUT_SEC`). Tracks `last_user_activity` (AJAX requests only refresh `last_user_activity` if `X-CRM-User-Active: 1` header is present).
   - Session ID regeneration every `900` seconds on non-AJAX requests.
2. **Brute-Force Protection:**
   - `login_attempts` table tracks failed attempts by `(ip_address, username)`.
   - Blocks login if `>= 5` failed attempts within 15 minutes (`too_many_attempts`).
   - Account lock check `isAccountLocked()` via `users.is_locked` & `users.locked_until`.
3. **IP Access Policy (`user_ip_access` + `app_settings`):**
   - `security.ip_access.enabled` (`0`/`1`), `security.ip_access.bypass_roles`, `security.ip_access.trust_xff`, `security.ip_access.allow_localhost_bypass`.
   - Per-user mode (`open` vs `static`) with CIDR and wildcard IP matching (`isIpAllowedByPolicy()`).
4. **Duplicate POST Guard:**
   - Non-AJAX POSTs with valid `csrf_token` are hashed (`sha256(userId + URI + POST + FILES)`) and blocked for 15 seconds if repeated.
5. **Active Session Tracking:**
   - `user_sessions` table logs `login_time`, `logout_time`, `ip_address`, `user_agent`.

---

## 2. Canonical Roles & Normalization (`getKnownRoles()`, `normalizeRole()`)

| Canonical Role | Legacy Aliases | Scope | Default Landing Dashboard |
|---|---|---|---|
| `admin` | — | Internal (Wildcard `*`) | `admin-dashboard` |
| `director` | — | Internal | `admin-dashboard` |
| `manager_director` | — | Internal | `admin-dashboard` |
| `operations_director` | — | Internal | `operations-dashboard` |
| `operations_manager` | — | Internal | `operations-dashboard` |
| `operations_agent` | `agent` | Internal | `operations-dashboard` |
| `email_marketing_director` | — | Internal | `email-marketing-dashboard` |
| `email_marketing_manager` | — | Internal | `email-marketing-dashboard` |
| `email_marketing_agent` | `email_marketing_executive`, `form_filler` | Internal | `email-marketing-dashboard` |
| `qa_director` | — | Internal | `qa/dashboard` |
| `qa_manager` | — | Internal | `qa/dashboard` |
| `qa_agent` | `qa` | Internal | `qa/dashboard` |
| `sales_director` | — | Internal | `sales-dashboard` |
| `sales_manager` | — | Internal | `sales-dashboard` |
| `sdr` | — | Internal | `sales-dashboard` |
| `client_admin` | — | Client (`client_id > 0`) | `client-dashboard` |
| `client_sdr` | — | Client (`client_id > 0`) | `client-dashboard` |
| `vendor_admin` | — | Vendor (`vendor_id > 0`) | `vendor-dashboard` |
| `vendor_user` | — | Vendor (`vendor_id > 0`) | `vendor-dashboard` |

*Custom roles* can also be defined in `app_settings` under key `access.custom_roles` (JSON).

---

## 3. Permission Keys (67 Capability Keys in `config/access/manifest.php`)

- **Dashboard:** `dashboard.admin`, `dashboard.operations`, `dashboard.qa`, `dashboard.sales`, `dashboard.client`, `dashboard.vendor`, `dashboard.marketing`, `dashboard.access`
- **Notifications & Chat:** `notifications.access`, `chat.access`
- **Users:** `users.profile`, `users.internal.manage`, `clients.users.manage`, `vendors.users.manage`
- **Leads:** `leads.view`, `leads.manage`, `leads.export`, `leads.entry`, `leads.my`, `leads.bulk_upload`, `leads.tracking`, `leads.purge`, `leads.marketing`, `leads.email`
- **Campaigns & Forms:** `campaigns.dashboard`, `campaigns.view`, `campaigns.manage`, `campaigns.export`, `forms.manage`
- **QA:** `qa.access`, `qa.assignments`
- **Sales & Directories:** `sales.access`, `clients.access`, `vendors.access`
- **HR & Payroll:** `hr.access`, `hr.attendance`, `hr.leaves`, `hr.payslips`, `hr.attendance_admin`, `hr.shifts`, `hr.payroll`, `hr.break_automation`
- **Revenue:** `revenue.access`
- **Tasks:** `tasks.access`, `tasks.create`, `tasks.manage`, `tasks.assign`, `tasks.override`, `tasks.reports`
- **Performance (FunnelTrack360):** `funneltrack360.access`, `funneltrack360.team`, `funneltrack360.admin`, `funneltrack360.targets`, `funneltrack360.reports`
- **DBMS:** `dbms.access`, `dbms.upload`, `dbms.explorer`, `dbms.assignment`, `dbms.my`, `dbms.view`, `dbms.research`, `dbms.cdqa`, `dbms.export`, `dbms.reports`
- **Admin:** `admin.settings`, `admin.analytics`, `admin.data_reset`

---

## 4. Permission Evaluation Rules (`includes/auth.php`)

1. `admin` role always returns `true` for `userHasPermission()`.
2. Role permissions are loaded from `app_settings` (`access.role_permissions`) or fallback to `getDefaultAccessRolePermissionsConfig()`.
3. Wildcards (`prefix.*` or `*`) are supported in `roleHasPermission()`.
4. **Hardcoded Scope Guardrails:**
   - Client and Vendor roles are stripped of all `hr.*` permissions and blocked in `requireRole()`.
   - Navigation menus in `config/access/navigation.php` enforce `scope`: `'internal'`, `'client'`, `'vendor'`, or `'any'`.
5. **Route-Level Enforcement:**
   - `requireRole()` calls `inferPermissionKeyForRequest()` -> matches regex routes in `manifest.php` (87 page/endpoint keys) -> falls back to `inferLegacyPermissionKeyForRequest()`.
   - Permission aliases map new page keys (e.g. `hr.payroll.page`) to `legacy_permissions` (e.g. `hr.payroll`), and `hr.attendance`/`hr.leaves`/`hr.payslips` alias to `hr.access`.
6. **Data Scopes (Row-Level):**
   - **Leads:** `canUserAccessLead()` checks role, `agent_id`/`created_by`/`assigned_to_user`, `operations_campaign_assignments`, `qa_campaign_assignments`, `team_campaigns`, `client_id`, `vendor_id`.
   - **Campaigns:** `getScopedVisibleCampaignIdsForUser()`, `getOpsVisibleCampaignIdsForUser()`, `getQaVisibleCampaignIdsForUser()`, `getTeamVisibleCampaignIdsForUser()`.
   - **Sales:** `getSalesScopeUserIdsForCurrentUser()` restricts SDRs to own leads, Sales Managers to mapped SDRs (`sales_manager_sdr_map`), Sales Directors/Admins to all.
   - **Chat:** `dfChatAllowedPeerIdsForUser()` restricts client/vendor users to connected sales users.
