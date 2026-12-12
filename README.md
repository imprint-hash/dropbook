# Dropbook

**The dispatcher's logbook for small delivery companies, where every page is a screen OpenUI writes for you.**

Built for [Burn The Chat](https://www.burnthechat.com), the OpenUI buildathon, Application track.

> Status: in progress (day 1 of the build). The screens currently run on hand-written OpenUI Lang and demo data; the live model and the real Paystack payout are being wired next. This README is updated as each piece lands.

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
| Pay sellers | Payout per seller (collected minus fees); tap Pay and the money moves |
| Paste order (coming) | The only typing: a seller's WhatsApp message becomes a waybill card to assign |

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
- **Payments.** Payouts will use Paystack in test mode: real API calls, no real money.
- **Built at the event.** Scaffolded on 11 Dec 2026 from OpenUI's `vercel-ai-sdk` example; everything in `src/desk` and `src/app/test` was written during the buildathon.
- **AI usage.** Written with the help of an AI coding assistant.

## Design

See [DESIGN.md](DESIGN.md).
