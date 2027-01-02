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
│ Links (Show ▾ / Hide ▴):       │──→ FlowLinks.tsx
│  Where it went (donut)         │──→ WhereItWent.tsx
│  Category trends (stacked)     │──→ CategoryTrends.tsx
│  Top categories (ranked)       │──→ TopCategories.tsx
├───────────────────────────────┤
│ Groups → category rows         │──→ FlowCategoryRow.tsx
│  tap: 12-month line + average  │──→ CategorySpendChart.tsx
│  Planned field, From row, pad  │──→ CategoryAssignPanel.tsx
│   (none in a closed month)     │
│  From ▾ → where money comes    │──→ MoneySourceSheet.tsx
│  3 recent; ⋯ menu in the row   │
│ Attention "Fix" → take-from    │──→ TakeFromSheet.tsx
└───────────────────────────────┘
```

- Pure rules (pace, dot, paid-bill check, heat buckets): `../../domain/flowMath.ts`.
- Lazy SQL: calendar reads one per-day sum only while open (cached by month + dataVersion); an expanded row reads its 14-month series and 3 transactions.
- "Usual" = 12-month average (`averageMonthlySpentByCategory`, `totalActivityByMonth`).
- Calendar open/closed persists in settings (`flow_calendar_open`); links in `flow_links_open`.
- Links: closed = not mounted, no SQL. Open = one query per kind (`flowInsightsData.ts`), cached by board + month + dataVersion, shared by Where it went and Top categories. Pure series math: `../../domain/categoryTrends.ts`.
