# Phase 8 — Evanto CRM Modules

## Status: delivered

All former sidebar placeholders are now live owner-scoped modules.

| Module | Routes | Notes |
|--------|--------|-------|
| Bookings | `GET/POST/PATCH /owner/bookings` + `.../action` | Venue CRM: create walk-in/phone bookings, manage status, approve online requests |
| Leads | `GET/POST/PATCH /owner/leads` | Walk-in capture + status updates |
| Customers | `GET /owner/customers` | Derived from bookings (incl. owner-created) |
| Calendar | `GET /owner/calendar` | Month bookings + block/unblock availability |
| Invoices | `GET /owner/invoices` | From approved bookings |
| Payments | `GET /owner/payments` | Incoming payments |
| Tasks | `GET/POST/PATCH /owner/tasks` | Owner to-dos |
| Staff | `GET/POST/PATCH /owner/staff` | New `BusinessStaff` model |
| Inventory | `GET/POST/PATCH /owner/inventory` | New `InventoryItem` model |
| Reports | `GET /owner/reports` | GMV / series / by-business |
| Settings | `GET /owner/settings/businesses` + business PATCH | Contacts, tax, bank, policy |

## Multi-venue workspace
- Header **venue switcher** scopes every CRM page (`All venues` or one property)
- Choice persists in `localStorage` (`vm_selected_venue`)
- Owner list APIs accept optional `?businessId=`
- Demo: `pnpm db:seed-multi-venue` adds **Emerald Lakeside Lawn** for `owner1` with its own bookings/leads/staff/inventory (distinct from Royal Orchid)
- Full seed also assigns a second approved venue to `owner1`


## Manual test
1. Login `owner1@venuemanager.in` / `Password@123`
2. **Bookings → New booking** — create a walk-in; change status from the row dropdown
3. Open each sidebar CRM item — no Phase 4 placeholder
4. Add a lead, task, staff member, inventory item
5. Calendar: block a date; Reports: switch 7/30/90 days
6. Confirm walk-in customer appears under **Customers**
