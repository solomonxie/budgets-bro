# Flow

```
BudgetScreen.tsx
┌───────────────────────────────┐
│ FlowHeader: free to spend,     │──→ FlowHeader.tsx
│ income · day · usual pace,     │
│ Calendar ▾ chip                │
├───────────────────────────────┤
│ Slim lines, only when present: │
│ over-planned, backup, flagged, │──→ ../../components/ui/slimBanner.ts
│ scheduled to approve           │
├───────────────────────────────┤
│ SpendCalendar (when open):     │──→ SpendCalendar.tsx
│ ‹ month › + daily heat grid    │
├───────────────────────────────┤
│ Groups → category rows         │──→ FlowCategoryRow.tsx
│  tap: 6-month bars, Planned/   │
│  Spent/Left, 3 recent, actions │
│  Planned box → assign panel    │──→ CategoryAssignPanel.tsx
│  Move money → take-from sheet  │──→ TakeFromSheet.tsx
└───────────────────────────────┘
```

- Pure rules (pace, dot, paid-bill check, heat buckets): `../../domain/flowMath.ts`.
- Lazy SQL: calendar reads one per-day sum only while open (cached by month + dataVersion); an expanded row reads its 6-month series and 3 transactions.
- "Usual" = 12-month average (`averageMonthlySpentByCategory`, `totalActivityByMonth`).
- Calendar open/closed persists in settings (`flow_calendar_open`).
