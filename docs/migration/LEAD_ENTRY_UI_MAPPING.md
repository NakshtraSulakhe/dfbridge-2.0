# Lead Entry UI Mapping (M6A)

| Legacy UI Section (`agent.php`) | Next.js Component (`/leads/entry`) | `@dfbridge/ui` & Styling | Behavior |
|---|---|---|---|
| Page header & status badges | `PageHeader` + `Badge` | Neumorphism `--ft-*` tokens | Displays campaign code, `Active`/`Live` badge, and recording badge |
| Campaign selector | `Card` + `Select` | Raised surface + inset select | Auto-selects first authorized campaign; displays assigned form & dynamic table |
| Dynamic form fields (`cf[key]`) | Grid (`grid-cols-1 md:grid-cols-2`) | `Input`, `Select`, `Checkbox`, styled `textarea`, radio & file | Preserves schema order, `required`, `visible`, `conditional` visibility, `help_text` |
| Duplicate / Suppression alerts | Alert banners inside `Card` | `--ft-danger-soft`, `--ft-warning-soft` | Displays 90-day client domain suppression and per-field duplicate limit warnings |
| Call recording upload | Dedicated `Card` + file input | Dashed `--ft-border-color` + inset surface | Accepts `.mp3,.wav,.m4a,.aac,.ogg` up to 50 MB |
| Submit & confirmation | `Button` + Confirmation `Card` | `--ft-success-soft` + `Badge` | Prevents double submission (`isPending`), displays `LD*` code, offers reset |
