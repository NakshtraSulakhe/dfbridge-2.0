# M7A QA Form Mapping

**Sources:** `modules/qa/audit.php`, `modules/qa/action.php`, `modules/qa/assignments.php`

## 1. QA Review Action Form (`modules/qa/action.php:23–36`)
| Field Name | Type | Required | Normalization / Options |
|---|---|---|---|
| `csrf_token` | Hidden | Yes | `hash_equals($_SESSION['csrf_token'])` |
| `lead_id` | Hidden (`int`) | Yes | Must exist in `leads` |
| `qa_status` | Select | Conditional | `normalizeQaStatus()`: `Pending`, `TBD`, `In Progress`, `Qualified`, `Disqualified`, `Rework Needed`, `Reopened`, `Rectified`, `Duplicate/Supp` |
| `qa_comment_internal` (`qa_comment`) | Textarea | Optional | Internal QA notes (`leads.qa_comment`) |
| `qa_comment_client` | Textarea | Optional | Client-facing feedback (`leads.qa_client_comment`) |
| `client_delivery_status` | Select | Optional | `normalizeClientDeliveryStatus()`: `Pending`, `Delivered`, `Accepted`, `Rejected` |
| `return_url` | Hidden | Optional | Redirect target (`audit` or `leads-edit`) |

## 2. QA Campaign Assignment Form (`modules/qa/assignments.php`)
- `campaign_id` (Select), `user_ids[]` (Multi-select QA users), `csrf_token`.
