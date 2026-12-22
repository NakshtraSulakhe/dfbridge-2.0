# M7B QA API Mapping

| Endpoint | Method | Permission | Purpose |
|---|---|---|---|
| `/api/v1/qa/dashboard` | `GET` | `qa.access`, `qa.dashboard.page` | Scoped QA dashboard metrics |
| `/api/v1/qa/pending` | `GET` | `qa.access`, `qa.audit.page` | Scoped pending QA audit queue |
| `/api/v1/qa/assignments` | `GET` | `qa.assignments`, `qa.access` | List assignments, campaigns & QA users |
| `/api/v1/qa/assignments` | `POST` | `qa.assignments` | Assign QA user to campaign |
| `/api/v1/qa/assignments/:id` | `DELETE` | `qa.assignments` | Remove QA campaign assignment |
| `/api/v1/qa/assignment-requests` | `GET` | `qa.access`, `qa.assignments` | List assignment requests |
| `/api/v1/qa/assignment-requests` | `POST` | `qa.access` | Submit assignment request |
| `/api/v1/qa/assignment-requests/:id` | `PATCH` | `qa.assignments` | Approve or reject request |
