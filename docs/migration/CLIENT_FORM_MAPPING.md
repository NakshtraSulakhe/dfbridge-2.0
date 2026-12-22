# Client Form Mapping — Milestone 3B Phase 0

## 1. Add / Edit Client Form (`clients.php` `#clientModal`, `action=save_client`)

| Legacy Field | Legacy Label | Input Type | Required | Options / Normalization | Planned Component | Parity Target |
|---|---|---|---|---|---|---|
| `client_id` | — | Hidden | No (`0` on create) | Positive integer on edit | Route param / state | Exact |
| `client_code` | Client Code | Text | Yes | Unique code (`DFB-<3_ALPHA>-<4_DIGIT>` or custom) | `Input` | Exact |
| `name` | Client Name | Text | Yes | Trimmed client name | `Input` | Exact |
| `website` | Website | Text | No | Placeholder `https://`; extracts `website_domain` via `extractDomain()` | `Input` | Exact |
| `industry` | Industry | Text | No | Free text | `Input` | Exact |
| `country` | Country | Text | No | Free text | `Input` | Exact |
| `tags` | Tags | Text | No | Comma/newline-separated -> `tags` + `client_tags` | `Input` | Exact |
| `notes` | Notes | Textarea | No | Free text (3 rows) | `Textarea` | Exact |

## 2. Add Contact Form (`clients.php`, `action=add_contact`)

| Legacy Field | Legacy Label | Input Type | Required | Planned Component | Parity Target |
|---|---|---|---|---|---|
| `client_id` | — | Hidden | Yes | Context ID | Exact |
| `contact_name` | Contact Name | Text | Yes | `Input` | Exact |
| `contact_email` | Email | Email | No | `Input` | Exact |
| `contact_phone` | Phone | Text | No | `Input` | Exact |
| `contact_title` | Title | Text | No | `Input` | Exact |

## 3. Create Client Login Form (`clients.php` & `client-users.php`, `action=create_client_user`)

| Legacy Field | Legacy Label | Input Type | Required | Options / Rules | Planned Component | Parity Target |
|---|---|---|---|---|---|---|
| `client_id` | Client | Select / Hidden | Yes | Locked to `user.client_id` for client portal admins | `Select` | Exact |
| `username` | Username | Text | Yes | Unique check on `users.username` | `Input` | Exact |
| `full_name` | Full Name | Text | Yes | Free text | `Input` | Exact |
| `email` | Email | Email | Yes | Free text | `Input` | Exact |
| `role` | Role | Select | Yes | `client_admin`, `client_sdr` (+ client-scoped custom roles) | `Select` | Exact |
| `password` | Password | Password | No | Random 8-hex fallback if blank; `bcrypt` hash | `Input` | Exact |
| `is_active` | Active | Checkbox | No | `1` / `0` (`users.is_active`) | `Checkbox` | Exact |

## 4. Client Billing Profile Form (`client-billing.php`, `action=save_client_billing`)

| Legacy Field | Legacy Label | Input Type | Required | Planned Component | Parity Target |
|---|---|---|---|---|---|
| `billing_name` | Billing Name | Text | No | `Input` | Exact |
| `billing_email` | Billing Email | Email | No | `Input` | Exact |
| `billing_phone` | Billing Phone | Text | No | `Input` | Exact |
| `billing_address` | Billing Address | Textarea | No | `Textarea` | Exact |
| `tax_id` | Tax ID / GST / VAT | Text | No | `Input` | Exact |
| `bank_name` | Bank Name | Text | No | `Input` | Exact |
| `bank_account_name` | Account Name | Text | No | `Input` | Exact |
| `bank_account_number` | Account Number | Text | No | `Input` | Exact |
| `bank_ifsc_swift` | IFSC / SWIFT | Text | No | `Input` | Exact |
| `bank_iban` | IBAN | Text | No | `Input` | Exact |
| `notes` | Notes | Textarea | No | `Textarea` | Exact |
