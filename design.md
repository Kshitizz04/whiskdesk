# WhiskDesk Frontend Design Notes

This document captures the agreed UI/UX direction for the first implementation pass of WhiskDesk. It covers the pages designed so far: Orders, Subscriptions, Customers, Payments, and Prep Board.

## Product Direction

WhiskDesk is a mobile-first PWA for home cooks, tiffin services, home bakeries, and small food businesses. The interface should feel calm, capable, professional, and easy to use while cooking or handling customer calls.

Primary design goals:

- Replace notebooks and spreadsheets without feeling like accounting software.
- Make daily operational decisions obvious.
- Keep dense retrieval pages professional and table-first.
- Keep the Prep Board action-first and kitchen-friendly.
- Support both mobile and desktop layouts.

Visual tone:

- Clean SaaS-style structure with warm food-business softness.
- Light warm-teal page background.
- White surfaces, subtle borders, restrained shadows.
- Navy text and primary actions.
- Teal for active/positive states.
- Amber/red only for urgency, partial payment, overdue, cancellation, or attention.
- Avoid heavy gradients, decorative food illustrations, and overcrowded cards.

## Global App Shell

Use a top header navbar, not a sidebar, for daily product navigation.

Primary nav:

- Logo: navigates to Dashboard.
- Prep Board.
- Orders.
- Subscriptions.
- Customers.
- Payments.
- Notification bell.
- User/business profile: navigates to Organization settings.

Desktop:

- Header navbar stays at top.
- Use compact breadcrumbs directly below navbar.
- Breadcrumbs should be tiny and secondary, e.g. `Home > Orders`.

Mobile:

- No breadcrumbs.
- Use compact header with logo, notification/profile icons, and page-level controls.
- Do not squeeze desktop navigation into a sidebar.

Organization page:

- Can use its own internal sidebar for settings sections such as menu, subscription plans, fulfillment modes, tax/business settings, etc.

## Shared List Page Pattern

Orders, Subscriptions, Customers, and Payments should share one table-first pattern because these pages are primarily for viewing, searching, filtering, and retrieving records.

Desktop layout:

- Header navbar.
- Breadcrumb row.
- Page title and concise helper copy.
- Top actions: Export, Columns, Add entity.
- Summary metrics row.
- Left filter panel.
- Main table card.
- Table toolbar with saved views, result count, search, sorting, and density controls.
- Pagination at table bottom.

Mobile layout:

- Header.
- Page title and compact count summary.
- Primary add action.
- Saved-view chips.
- Search, Filter, and Sort controls.
- Active filter chips.
- Stacked table-list rows instead of a horizontal table.

### Filter Behavior

Filters auto-apply. Do not use bottom `Apply filters` or `Reset` buttons.

Each filter panel should have:

- Title: `Filters`.
- Short helper text: `Auto-applies as you filter.`
- Top-right `Clear all` action.
- Active filter chips near the top.
- Entity-specific filter fields.

Do not place a footer action bar inside the filter panel.

### Table Behavior

Desktop tables should be professional and retrieval-focused:

- Fixed-width critical columns.
- Sticky or visually stable actions column where useful.
- Status and payment pills.
- Row actions should prioritize `View` and overflow menu.
- Destructive actions should not be visually prominent in each row.
- Pagination should mirror backend list endpoints.
- Tables should support column visibility via the `Columns` control.

Mobile tables should become stacked list rows:

- One record per row/card.
- Show the most useful fields only.
- Keep touch targets large.
- Use overflow or bottom sheets for secondary actions.

## Orders Page

Purpose:

Help the operator find and manage one-off customer orders by customer, time, status, payment, source, and fulfillment mode.

Desktop columns:

- Select.
- Order.
- Customer.
- Items.
- Amount.
- Status.
- Payment.
- Fulfillment.
- Scheduled.
- Source.
- Actions.

Useful filters:

- Customer or order.
- Scheduled date.
- Source.
- Fulfillment.
- Order status.
- Payment status.
- Slot.
- Total amount.

Saved views:

- All orders.
- Today.
- Needs payment.
- Ready to dispatch.

Important row content:

- Order number.
- Customer name and phone.
- Item summary with quantities.
- Total amount.
- Order status.
- Payment status.
- Fulfillment mode.
- Scheduled slot/requested time.
- Source.

## Subscriptions Page

Purpose:

Help the operator review recurring food services, pause states, billing cycles, upcoming service dates, and payment state.

Desktop columns:

- Subscription.
- Customer.
- Service.
- Cycle.
- Status.
- Billing.
- Next service.
- Payment.
- Actions.

Useful filters:

- Customer or subscription.
- Status.
- Billing cycle.
- Plan or product.
- Start date.
- Next service.
- Payment state.

Saved views:

- All.
- Active.
- Paused.
- Billing due.

Important row content:

- Subscription number.
- Customer name and phone.
- Service name and description.
- Billing cycle.
- Subscription status.
- Billing amount.
- Next service date/slot.
- Payment state.

## Customers Page

Purpose:

Help the operator find customers by phone, address, tags, and business history.

Desktop columns:

- Customer.
- Phone.
- Tags.
- Primary address.
- Orders.
- Total spent.
- Last order.
- Actions.

Useful filters:

- Customer search.
- City.
- State.
- Tags.
- Last order.
- Payment due.
- Address status.

Saved views:

- All.
- New.
- VIP.
- Owes payment.

Important row content:

- Customer name.
- Phone number.
- Tags.
- Primary address label and address preview.
- Order count.
- Total spend.
- Last order date.

Customer actions should make calling, WhatsApp, and viewing customer history easy, but these can live in row overflow or detail views if the table becomes crowded.

## Payments Page

Purpose:

Help the operator review collected money, pending payments, allocation targets, methods, and references.

Desktop columns:

- Customer.
- Amount.
- Status.
- Method.
- Applied to.
- Paid at.
- Created.
- Provider / Ref.
- Actions.

Useful filters:

- Customer.
- Status.
- Method.
- Amount.
- Paid at.
- Created at.
- Allocation.

Saved views:

- All.
- Successful.
- Pending.
- Refunded.

Important row content:

- Customer name and phone.
- Payment amount.
- Payment status.
- Method.
- Allocation target, such as order or subscription charge.
- Paid-at date.
- Created date.
- UPI/provider/reference details.

## Prep Board

Prep Board is the daily kitchen command center. It should not use the same table-first pattern as list pages.

The agreed direction is a Jira-style board on desktop using actual schema statuses as columns. Users should be able to drag tickets between statuses.

### Desktop Prep Board

Use a kanban board for today's work only.

Order status columns:

- Confirmed.
- In prep.
- Ready.
- Out for delivery.
- Delivered.

Regular orders appear when status is:

- Confirmed.
- In prep.
- Ready.
- Out for delivery.

Delivered can remain visible but should be visually quieter or collapsible.

Subscription services can be included as service tickets. Their service status should use schema states:

- Scheduled.
- Served.
- Skipped.
- Cancelled.

Subscription service state should be visible inside the ticket metadata or through service-specific actions. Do not create unrelated task-management states such as review, assigned, sprint, or backlog.

### Prep Board Sorting

Within each status column, tickets should be sorted by:

1. Scheduled/requested time when present.
2. Fulfillment slot when useful.
3. Created time for unscheduled orders.

This avoids a rigid all-day timeline while still keeping urgent work near the top.

### Current Prep Window And Batch Cues

Batching should be separate from the status queues.

Show a compact current-window strip above the board:

Example:

`Current prep window · 2:30-4:30 PM`

Batch cue examples:

- `8 rotis`
- `5 lunch tiffins`
- `3 chocolate cakes`
- `4 delivery labels`

Batch cues should only apply to orders/services around the current time window. They should not live inside each queue and should not become large task cards.

Do not put `Add order` buttons inside batch cues.

Optional board action:

- `View batch details`

### Prep Board Settings

Board settings change how the board behaves, not which records are included.

Recommended settings:

- Sort: scheduled time, then created time.
- Batch window: ±30 min, ±60 min, or current slot.
- Card density: comfortable or compact.
- Delivered column: show, collapse, or hide.
- Subscription services: show or hide.
- Auto-refresh: off, 30 sec, or 1 min.
- Status update mode: drag only, or drag plus buttons.

These should be compact controls near the page title or board toolbar, not a sidebar.

### Prep Board Filters

Filters change which tickets are visible.

Recommended filters:

- Fulfillment: delivery, pickup, dine-in.
- Slot: morning, lunch, evening, dinner.
- Payment: unpaid, partial, paid.
- Source: WhatsApp, phone, manual.
- Has notes: any, kitchen note, customer note.
- Unscheduled: show or hide.
- Type: orders, subscription services.

Active filters should appear as chips.

### Desktop Ticket Content

Each ticket should show:

- Order number or service identifier.
- Customer name.
- Scheduled time, slot, or `Unscheduled`.
- Fulfillment mode.
- Payment state.
- Source.
- Item summary with quantities.
- Kitchen note, when present.
- Customer note, when present if operationally important.
- Address/instruction preview for delivery orders.
- Status-specific next action.
- Quick access to call, WhatsApp, and details.

Kitchen notes should be hard to miss.

### Desktop Ticket Actions

Status-specific actions:

- Confirmed: Start prep.
- In prep: Mark ready.
- Ready: Dispatch, mark delivered, or mark picked up depending on fulfillment.
- Out for delivery: Mark delivered.
- Subscription scheduled: Serve, skip, or cancel.

Secondary actions:

- Call.
- WhatsApp.
- Record payment.
- View details.
- More menu.

### Mobile Prep Board

Do not show full kanban columns on mobile. It will be too cramped.

Use a mobile-native version of the board:

1. Mobile header.
2. Page title and today/date selector.
3. Current prep window strip.
4. Horizontal status tabs.
5. Active filter chips.
6. Priority-sorted ticket list for the selected status.

Mobile status tabs:

- Confirmed.
- In prep.
- Ready.
- Out.
- Done.

Each tab should show a count. Only one status list is visible at a time.

Mobile current-window strip:

- Compact and sticky near top.
- Example: `Now · 2:30-4:30 PM`.
- Show batch cue chips such as `8 rotis`, `5 tiffins`, `3 cakes`, `4 labels`.
- Include a subtle `Details` action.
- Do not show full batch cards inline.

Mobile ticket cards:

- Order/service ID.
- Customer.
- Time/slot or `Unscheduled`.
- Fulfillment mode.
- Payment state.
- Item summary with quantities.
- Kitchen note strip when present.
- Exactly one primary next action.
- Small secondary icons for call, WhatsApp, and more.

Mobile status changes:

- Dragging between columns is not the primary mobile interaction.
- Use a tap-driven action sheet or bottom sheet for status transitions.
- Optional swipe actions can be added later.

Example mobile action sheet actions:

- Move to In prep.
- Mark ready.
- Dispatch.
- Mark delivered.
- Serve.
- Skip.
- Cancel.

## Interaction Principles

Daily work should stay flat and fast:

- Prefer direct actions over deep menus.
- Use bottom sheets on mobile for filters, details, and status changes.
- Keep primary action singular on each ticket.
- Put destructive actions in overflow menus or confirmation flows.
- Make payment state visible wherever it can affect fulfillment decisions.
- Make delivery/pickup/dine-in mode obvious.
- Keep WhatsApp sharing available where it naturally helps.

## Implementation Notes

Frontend stack:

- React + TypeScript.
- Ant Design for form controls, tables, dropdowns, modals, drawers, and pagination.
- Tailwind utilities for layout, spacing, typography, and product styling.
- lucide-react icons.

List pages:

- Reuse one shared page pattern and table/filter components where practical.
- Filters should auto-apply with debounced search.
- Build query strings with `URLSearchParams` and omit empty params.
- Pagination should mirror API list endpoints.
- Keep loading, empty, and error states explicit.

Prep Board:

- Desktop can use a kanban implementation or custom drag-and-drop.
- Drag/drop should update schema status directly.
- Mobile should use tabs and action sheets rather than full drag/drop columns.
- Batch cues can be derived from current visible tickets in the current time window.

Data model should remain unchanged unless explicitly requested.

## Open Decisions

These are not locked yet:

- Final Dashboard design.
- Organization/settings design.
- Detailed order/customer/payment/subscription detail pages.
- Exact drag-and-drop library for Prep Board.
- Exact mobile bottom navigation strategy for the PWA.
- Whether Delivered is shown, collapsed, or hidden by default.
- Whether subscription service tickets appear in the same board by default or behind a toggle.
