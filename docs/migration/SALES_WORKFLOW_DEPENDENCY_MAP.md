# Sales Workflow Dependency Map — Phase 0

```text
HRMS (`users`, `roles`, `teams`, `hr_departments`)
   │
   ├──> Sales Hierarchy (`sales_manager_sdr_map`: Sales Director -> Sales Manager -> SDR)
   │       │
   │       └──> Sales Scope (`getSalesScopeUserIdsForCurrentUser`)
   │               │
   │               ├──> Sales Prospects (`sales_leads`)
   │               │       ├── Duplicate Check (`findDuplicateSalesLeads`)
   │               │       ├── Activities & Follow-ups (`sales_lead_activities`, `next_follow_up_at`)
   │               │       └── Closed Won -> `convertSalesLeadToClient()`
   │               │               ├── Generates `DFB-<3CHAR>-<4DIGIT>`
   │               │               ├── Creates `clients` + `client_contacts`
   │               │               ├── Links `sales_leads.client_id`
   │               │               └── Upserts `sales_client_ownership`
   │               │                       └──> Downstream Campaigns (M5) & Revenue Commissions (M9)
   │               │
   │               └──> Sales Targets (`sales_targets`, `sales_commission_settings`, `fx_rates`)
   │                       └── Consumes `revenue_invoices` (`Paid`) & `sales_commissions`
```
