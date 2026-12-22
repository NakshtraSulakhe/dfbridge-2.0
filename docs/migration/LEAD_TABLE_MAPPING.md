# Lead Table Mapping — M6 Phase 0

**Sources:** `my-leads.php`, `leads-edit.php`, `form-filler.php`, `includes/functions.php` (`getLeads`, `getLeadSortSql`)

## 1. My Leads (`my-leads.php`) & Manage Leads (`leads-edit.php`)
- **Pagination & Sorting:** Default `perPage = 25` (`max(5, per_page)`), `sort_by` allowlist (`created_at`, `lead_id`, `agent`, `campaign`, `email`, `job_title`, `company_name`, `qa_status`, `form_status`), `sort_dir` (`ASC`/`DESC`).
- **Filters:** `campaign_id`, `agent_id`, `client_code`, `date_from`, `date_to`, `qa_status` (`Pending`, `TBD`, `In Progress`, `Qualified`, `Disqualified`, `Rework Needed`, `Reopened`, `Rectified`, `Duplicate/Supp`), `form_done` (`Yes`/`No`), `search`.
- **Columns:** Lead ID (`LD*`), Campaign (`crmCampaignDisplayName` / client_code masking), Agent, Contact (`first_name`, `last_name`, `email`, `contact_phone`, `job_title`, `linkedin_link`), Company (`company_name`, `industry`, `company_size`, `country`), QA Status (`qa_status`), Delivery Status (`client_delivery_status`), Form Status (`form_done`), Recording (`recording_path`), Created At, Actions (View Details, Edit, Update QA/Form, Export, Delete where `canDeleteLeadForUser()`).
- **Scoping:**
  - `my-leads.php`: `agent_id = user.id` (or `vendor_id = user.vendor_id` for `vendor_admin`; `agent_id = user.id` for `vendor_user`).
  - `leads-edit.php`: Admin/Director/Ops/Sales/QA see authorized scope; agents blocked from editing other agents' leads.
