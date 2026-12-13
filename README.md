# Dropbook

**A delivery company's logbook that writes itself: tap through the day, paste WhatsApp orders, and never hand over a parcel on a fake transfer alert.**

[![CI](https://github.com/imprint-hash/dropbook/actions/workflows/ci.yml/badge.svg)](https://github.com/imprint-hash/dropbook/actions/workflows/ci.yml)

**Try it: [dropbook-tau.vercel.app](https://dropbook-tau.vercel.app)** (made for a phone). Every page is written live by a model through OpenUI Gateway. Payments are real Paystack test-mode transactions; the company and its drops are demo data.

Built for [Burn The Chat](https://www.burnthechat.com), the OpenUI buildathon, Application track.

| Today | Paste a WhatsApp order | At the door | Sellers |
| --- | --- | --- | --- |
| ![Today: late, waiting to land, paid and split, on the road](docs/1-today.png) | ![A pasted WhatsApp message read into a waybill](docs/2-waybill.png) | ![Collect: Not landed, don't hand over](docs/3-not-landed.png) | ![Sellers, each with their own Paystack split account](docs/4-sellers.png) |


### Morning book: the pages you open every day, ready before you are

Tap **📌 Pin** on any page (Late, On the road, a seller's payouts…). Pinned pages wait in the **Morning book**, which is where Dropbook opens next time. A pin keeps the page's OpenUI program (its layout and `Query()` wiring), never its numbers, so each pinned page re-runs against today's data the moment the book opens. No model call, no waiting, and nothing stale. Pins live in the browser (localStorage, up to 6) and are covered by `test/pins.test.mts`.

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

## Tests

`npm test` runs 25 tests on Node's built-in runner, and [CI](.github/workflows/ci.yml) runs them with the type check, lint and a production build on every push. They pin down the rules that matter:

- a drop is only **paid** when Paystack confirms the transfer landed; until then the page says **Not landed · don't hand over** ([test/payment.test.mts](test/payment.test.mts));
- a seller or order ticket edited in the browser is rejected, so a pay link is only made from values the server checked ([test/seal.test.mts](test/seal.test.mts));
- a WhatsApp order whose message never states an amount is refused, not guessed, and a name or address the message doesn't contain is dropped ([test/order-check.test.mts](test/order-check.test.mts));
- every hand-written page parses against the component library, and one Collect layout is shared safely across drops ([test/fixtures.test.mts](test/fixtures.test.mts), [test/page-links.test.mts](test/page-links.test.mts)).

## Run it

Needs Node 22+ and your own keys (never commit them).

```bash
npm install
npx @openuidev/cli@latest generate-api-key --file .env.local   # OpenUI Gateway key
echo "PAYSTACK_SECRET_KEY=sk_test_..." >> .env.local           # a Paystack TEST key; live keys are refused
npm run dev
```

- http://localhost:3000 is the live app: every page written by the model.
- http://localhost:3000/test replays the hand-written pages with no model call.
- `?idle=10` closes the cover after 10 idle seconds instead of two minutes.
- `npm test` runs the tests.

## Honest notes

- **When the model can't write.** Pages use a free model with a daily limit. A layout the model has written is shared by every visitor for six hours (numbers still load fresh), and if the model is out of quota or down, the page opens its hand-written version and says so under the book, so nobody gets a blank page.
- **Demo data.** The company, riders, sellers and amounts are made up and labelled as demo data in the app.
- **Payments.** Paystack in test mode: real API calls and real split transactions, no real money. Paystack does not allow payouts from unregistered (Starter) businesses, so the buyer pays one Paystack link at the door (bank transfer first, card as backup) and Paystack splits it on the spot. First two split payments verified on 12 Dec 2026: ₦25,000 (₦23,000 to the seller, ₦2,000 delivery fee less Paystack's ₦475) and ₦18,500 (₦16,000 to the seller, ₦2,500 fee less ₦377.50).
- **Built at the event.** Scaffolded on 11 Dec 2026 from OpenUI's `vercel-ai-sdk` example; everything in `src/desk` and `src/app/test` was written during the buildathon.
- **AI usage.** Written with the help of an AI coding assistant.

## Design

See [DESIGN.md](DESIGN.md).
