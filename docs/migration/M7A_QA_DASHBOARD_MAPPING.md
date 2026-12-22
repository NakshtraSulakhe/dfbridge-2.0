# M7A QA Dashboard & Queue Mapping

**Sources:** `modules/qa/dashboard.php`, `modules/qa/audit.php`

- **Dashboard (`qa/dashboard.php`):** Displays pending audit counts, qualified/disqualified/rework breakdown, campaign-level QA progress, and quick links to the Audit Queue.
- **Audit Queue (`qa/audit.php`):**
  - **Filters:** Campaign, QA Status (`Pending`, `TBD`, `In Progress`, `Rework Needed`, `Reopened`, `Rectified`, `Qualified`, `Disqualified`, `Duplicate/Supp`), Delivery Status, Date Range, Search (`lead_id`, `email`, `company_name`, `first_name`, `last_name`).
  - **Row Actions:** Inline/modal QA review (`action.php`), recording playback, transcript viewer (`transcript_action.php`), and lead detail link.
