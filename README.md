# Dropbook

**The dispatcher's logbook for small delivery companies, where every page is a screen OpenUI writes for you.**

Built for [Burn The Chat](https://www.burnthechat.com), the OpenUI buildathon, Application track.

> Status: in progress. Every page is written live by the model through OpenUI Gateway (`/`); `/test` replays hand-written pages with no model. Paystack split payments at the door work end to end (test mode). The company and its drops are demo data.

## The problem

Lagos has many small delivery companies running 10 to 30 bike riders for Instagram and WhatsApp sellers. Most drops are pay-on-delivery: the rider collects cash or a transfer, and the company later pays the seller. The day is run from WhatsApp and a paper logbook, and money goes missing in the gaps:

- orders arrive as messy chat messages,
- riders carry cash all day and the evening handover does not match,
- sellers say "you never sent my money",
- customers keep calling to ask where their package is.

## What Dropbook does

The dispatcher taps; they do not type. Each tap asks the model for the next page, and OpenUI streams it in as the old page flips up over the spiral.

| Tap | Page |
| --- | --- |
| Open the app | Today: late drops, cash still out with riders, sellers to pay, delivered |
| Late | Late drops, worst first, with Move (Call coming) |
| Move | Nearest free riders; tap one to hand the drop over |
| Cash out there | Riders with a Short or OK stamp |
| A rider | Their cash sheet: should collect, handed in, short; tap what happened |
| On the road → Collect | At the door: make a Paystack pay link, the buyer pays, Paystack splits it (seller's share to the seller, delivery fee to the company); Check payment stamps it Paid · split |
| Cash to settle | Cash drops only: what each seller is owed; tap Settled once paid by hand |
| + Order | Pick the seller, paste their WhatsApp message: the model reads it into a waybill, code checks every field against the text (no amount in the message = no waybill), Save gives it to the nearest free rider |
| Sellers → + Add seller | Shop name, bank, account number: Paystack reads out the name on the account, Save opens the seller's split account |
| ✕ (or two idle minutes) | The cover closes over the page so nobody at the counter reads the cash figures; tap to open |

## How OpenUI is used

- **Our own component library** ([src/desk/library.tsx](src/desk/library.tsx)): `Screen`, `Tiles`, `StatTile`, `Row`, `MoneyRow`, `CashSheet`, `Note`, `BtnBar`, `Btn`, styled as a logbook.
- **Query and Mutation for live data** ([src/desk/tools.ts](src/desk/tools.ts)): pages read `today_summary`, `list_late`, `list_riders`, `rider_cash`, `list_payouts` and act through `reassign`, `log_shortfall`, `pay_seller`.
- **The model never writes a number.** Every count and naira amount comes from a tool; components format them, and the `Note` component strips any digits the model writes.
- **Streaming** renders each page while it is written.

## Business model

Dropbook is sold to delivery companies per active rider per month. The value is the cash it stops from going missing between rider, company and seller, and the seller complaints it ends.

## Run it

Needs Node 22+.

```bash
npm install
npx @openuidev/cli@latest generate-api-key --file .env.local   # your own OpenUI key
npm run dev
```

Open http://localhost:3000/test for the current test page.

Check that every hand-written page parses against the library:

```bash
npx openui generate src/desk/library.tsx --spec --out src/generated/desk-spec.json
node scripts/check-fixtures.mts
```

## Honest notes

- **Demo data.** The company, riders, sellers and amounts are made up and labelled as demo data in the app.
- **Payments.** Paystack in test mode: real API calls and real split transactions, no real money. Paystack does not allow payouts from unregistered (Starter) businesses, so instead of paying sellers afterwards, the buyer pays one Paystack link at the door and Paystack splits it on the spot. First two split payments verified on 12 Dec 2026: ₦25,000 (₦23,000 to the seller, ₦2,000 delivery fee less Paystack's ₦475) and ₦18,500 (₦16,000 to the seller, ₦2,500 fee less ₦377.50).
- **Built at the event.** Scaffolded on 11 Dec 2026 from OpenUI's `vercel-ai-sdk` example; everything in `src/desk` and `src/app/test` was written during the buildathon.
- **AI usage.** Written with the help of an AI coding assistant.

## Design

See [DESIGN.md](DESIGN.md).
