# Dropbook

**The dispatcher's logbook for small delivery companies, where every page is a screen OpenUI writes for you.**

Built for [Burn The Chat](https://www.burnthechat.com), the OpenUI buildathon, Application track.

> Status: in progress. Every page is written live by the model through OpenUI Gateway (`/`); `/test` replays hand-written pages with no model. Live at https://dropbook-tau.vercel.app. Paystack split payments at the door work end to end (test mode). The company and its drops are demo data.

## The problem

Lagos has many small delivery companies running 10 to 30 bike riders for Instagram and WhatsApp sellers. Most drops are pay-on-delivery, and the buyer pays by bank transfer at the door. That is where it goes wrong:

- **Fake transfer alerts.** The buyer shows a "transfer successful" screenshot or SMS, the rider hands over the parcel, and the money never arrives.
- **"Has it landed?"** The rider waits at the gate while someone in the office scrolls a bank app to find which ₦18,500 belongs to which drop.
- **Chasing fees.** The company's delivery fee has to be collected from sellers later, and often isn't.
- **Messy orders.** Orders arrive as WhatsApp messages someone copies out by hand.

## What Dropbook does

The dispatcher taps; they do not type. Each tap asks the model for the next page, and OpenUI streams it in as the old page flips up over the spiral.

| Tap | Page |
| --- | --- |
| Open the app | Today: late drops, transfers waiting to land, naira Paystack confirmed and split, drops on the road |
| Late | Late drops, worst first, with Move (Call coming) |
| Move | Nearest free riders; tap one to hand the drop over |
| On the road → Collect | At the door: make a Paystack pay link; the buyer transfers to a one-time account. "Has it landed?" asks Paystack: until it has, the page stamps **Not landed · don't hand over**; once it has, **Paid · split** (seller's share to the seller, delivery fee to the company, nothing to chase). After paying, Paystack brings the phone back to that drop and checks it |
| + Order | Pick the seller, paste their WhatsApp message: the model reads it into a waybill, code checks every field against the text (no amount in the message = no waybill), Save gives it to the nearest free rider |
| Sellers → + Add seller | Shop name, bank, account number: Paystack reads out the name on the account, Save opens the seller's split account |
| ✕ (or two idle minutes) | The cover closes over the page so nobody at the counter reads the money figures; tap to open |

## How OpenUI is used

- **Our own component library** ([src/desk/library.tsx](src/desk/library.tsx)): `Screen`, `Tiles`, `StatTile`, `Row`, `CollectCard`, `Waybill`, `Field`, `Picker`, `Note`, `BtnBar`, `Btn`, styled as a logbook.
- **Query and Mutation for live data** ([src/desk/tools.ts](src/desk/tools.ts)): pages read `today_summary`, `list_late`, `list_drops`, `drop_payment`, `list_sellers` and act through `collect_link`, `check_payment`, `reassign`, `add_seller`, `read_order`, `save_order`.
- **The model never writes a number.** Every count and naira amount comes from a tool; components format them, and the `Note` component strips any digits the model writes.
- **Streaming** renders each page while it is written.

## Business model

Dropbook is sold to delivery companies per active rider per month. The value is the parcels it stops leaving on fake transfer alerts, the time nobody spends matching transfers in a bank app, and the delivery fees it collects automatically instead of chasing sellers for them.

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
- **Payments.** Paystack in test mode: real API calls and real split transactions, no real money. Paystack does not allow payouts from unregistered (Starter) businesses, so the buyer pays one Paystack link at the door (bank transfer first, card as backup) and Paystack splits it on the spot. First two split payments verified on 12 Dec 2026: ₦25,000 (₦23,000 to the seller, ₦2,000 delivery fee less Paystack's ₦475) and ₦18,500 (₦16,000 to the seller, ₦2,500 fee less ₦377.50).
- **Built at the event.** Scaffolded on 11 Dec 2026 from OpenUI's `vercel-ai-sdk` example; everything in `src/desk` and `src/app/test` was written during the buildathon.
- **AI usage.** Written with the help of an AI coding assistant.

## Design

See [DESIGN.md](DESIGN.md).
