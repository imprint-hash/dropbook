"use client";
// The desk's own component library. The model picks and wires these; code formats every number.
import { action, createLibrary, defineComponent, reactive, useIsStreaming, useStateField, useTriggerAction } from "@openuidev/react-lang";
import { z } from "zod";

const naira = (n: unknown) => "₦" + Math.round(Number(n) || 0).toLocaleString("en-NG");
const tones = ["alert", "plain", "money", "done", "mark"] as const;

const Btn = defineComponent({
  name: "Btn",
  description:
    'A chunky tap button. style "ink" for the main action on a row or screen, "paper" for secondary. action is an Action, @Run(mutation) or @ToAssistant(...).',
  props: z.object({
    label: z.string(),
    action: action(),
    style: z.enum(["ink", "paper"]).optional(),
  }),
  component: function BtnView({ props }) {
    const trigger = useTriggerAction();
    const streaming = useIsStreaming();
    return (
      <button
        className={`d-btn ${props.style === "paper" ? "d-btn-paper" : ""}`}
        disabled={streaming}
        onClick={() => trigger(props.label, undefined, props.action)}
      >
        {props.label}
      </button>
    );
  },
});

const StatTile = defineComponent({
  name: "StatTile",
  description:
    'A big tappable number box. value must come from a Query field (never a literal number). kind "count" shows a plain number, "naira" shows money. tone colours it: "alert" for problems (late, short), "money" for money to send out, "done" for finished work, "mark" to highlight, "plain" neutral. action usually @ToAssistant to open the screen behind the number.',
  props: z.object({
    label: z.string(),
    value: z.number(),
    kind: z.enum(["count", "naira"]),
    tone: z.enum(tones).optional(),
    action: action().optional(),
  }),
  component: function StatTileView({ props }) {
    const trigger = useTriggerAction();
    return (
      <button
        className={`d-tile d-${props.tone ?? "plain"}`}
        onClick={() => props.action && trigger(props.label, undefined, props.action)}
      >
        <span className="d-tile-label">{props.label}</span>
        <span className={`d-display ${props.kind === "naira" ? "d-tile-money" : "d-tile-count"}`}>
          {props.kind === "naira" ? naira(props.value) : Math.round(Number(props.value) || 0)}
        </span>
      </button>
    );
  },
});

const Tiles = defineComponent({
  name: "Tiles",
  description: "A two-column grid of StatTiles. Use at the top of overview screens.",
  props: z.object({ tiles: z.array(StatTile.ref) }),
  component: ({ props, renderNode }) => <div className="d-tiles">{renderNode(props.tiles)}</div>,
});

const Row = defineComponent({
  name: "Row",
  description:
    'One line in a list (a delivery, rider or seller). sub is a short second line. tag is a short stamp word like "Late", "Short", "Free", "Paid"; tagTone colours it. buttons are Btn components on the right. action makes the whole row tappable.',
  props: z.object({
    title: z.string(),
    sub: z.string().optional(),
    tag: z.string().optional(),
    tagTone: z.enum(tones).optional(),
    buttons: z.array(Btn.ref).optional(),
    action: action().optional(),
  }),
  component: function RowView({ props, renderNode }) {
    const trigger = useTriggerAction();
    return (
      <div
        className={`d-row ${props.action ? "d-tap" : ""}`}
        onClick={() => props.action && trigger(props.title, undefined, props.action)}
      >
        <div className="d-row-text">
          <div className="d-row-title">{props.title}</div>
          {props.sub ? <div className="d-row-sub">{props.sub}</div> : null}
        </div>
        {props.tag ? <span className={`d-tag d-${props.tagTone ?? "alert"}`}>{props.tag}</span> : null}
        {props.buttons?.length ? (
          <div className="d-row-btns" onClick={(e) => e.stopPropagation()}>
            {renderNode(props.buttons)}
          </div>
        ) : null}
      </div>
    );
  },
});

const MoneyRow = defineComponent({
  name: "MoneyRow",
  description: "A row whose right side is a naira amount from a Query field. Use for payouts and cash lists.",
  props: z.object({
    title: z.string(),
    amount: z.number(),
    sub: z.string().optional(),
    buttons: z.array(Btn.ref).optional(),
    paidRef: z.string().optional(),
  }),
  component: ({ props, renderNode }) => (
    <div className="d-row d-money-row">
      <div className="d-row-text">
        <div className="d-row-title">{props.title}</div>
        <div className="d-row-sub">{props.paidRef ? props.paidRef : props.sub ?? ""}</div>
      </div>
      <span className="d-amount">{naira(props.amount)}</span>
      {props.paidRef ? (
        <span className="d-stamp">Settled</span>
      ) : props.buttons?.length ? (
        <div className="d-row-btns">{renderNode(props.buttons)}</div>
      ) : null}
    </div>
  ),
});

const CashSheet = defineComponent({
  name: "CashSheet",
  description:
    "A rider's end-of-day cash sheet: what they should have collected, what they handed in, and the gap. All three values come from the rider_cash Query.",
  props: z.object({ rider: z.string(), expected: z.number(), handedIn: z.number(), short: z.number() }),
  component: ({ props }) => (
    <div className="d-card d-sheet">
      <div className="d-sheet-line"><span>Should collect</span><b>{naira(props.expected)}</b></div>
      <div className="d-sheet-line"><span>Handed in</span><b>{naira(props.handedIn)}</b></div>
      <div className="d-sheet-total">
        <span className="d-display">{props.short > 0 ? "Short" : "All good"}</span>
        <span className={`d-display ${props.short > 0 ? "d-red" : "d-greentext"}`}>{naira(props.short)}</span>
      </div>
    </div>
  ),
});

const CollectCard = defineComponent({
  name: "CollectCard",
  description:
    'Pay-at-the-door card for one drop: what the buyer pays and how Paystack splits it (seller share, delivery fee). All values come from the drop_payment Query. status is "none" (no link yet), "waiting" (link made, buyer has not paid) or "paid".',
  props: z.object({
    customer: z.string(),
    amount: z.number(),
    sellerShare: z.number(),
    fee: z.number(),
    seller: z.string(),
    status: z.enum(["none", "waiting", "paid"]),
    reference: z.string().optional(),
  }),
  component: ({ props }) => (
    <div className="d-card d-collect">
      <div className="d-collect-head">
        <span>{props.customer} pays</span>
        <span className="d-display d-collect-amount">{naira(props.amount)}</span>
      </div>
      <div className="d-sheet-line"><span>To {props.seller}</span><b>{naira(props.sellerShare)}</b></div>
      <div className="d-sheet-line"><span>Delivery fee</span><b>{naira(props.fee)}</b></div>
      <div className="d-collect-foot">
        {props.status === "paid" ? (
          <span className="d-stamp d-stamp-static">Paid · split</span>
        ) : (
          <span className="d-hand">{props.status === "waiting" ? "Waiting for the buyer to pay…" : "No pay link yet"}</span>
        )}
        {props.reference ? <span className="d-ref">{props.reference}</span> : null}
      </div>
    </div>
  ),
});

const Field = defineComponent({
  name: "Field",
  description:
    'A box the dispatcher types or pastes into. Bind it to a $variable (last arg). kind "text" one line, "number" digits (account numbers, fees), "long" a big box for pasting a WhatsApp message.',
  props: z.object({
    name: z.string(),
    label: z.string(),
    placeholder: z.string().optional(),
    kind: z.enum(["text", "number", "long"]).optional(),
    value: reactive(z.string().optional()),
  }),
  component: function FieldView({ props }) {
    const field = useStateField(props.name, props.value);
    const streaming = useIsStreaming();
    const common = {
      id: `f-${field.name}`,
      className: "d-input",
      placeholder: props.placeholder ?? "",
      value: (field.value as string | undefined) ?? "",
      disabled: streaming,
    };
    return (
      <label className="d-field">
        <span className="d-field-label">{props.label}</span>
        {props.kind === "long" ? (
          <textarea {...common} rows={5} onChange={(e) => field.setValue(e.target.value)} />
        ) : (
          <input
            {...common}
            inputMode={props.kind === "number" ? "numeric" : undefined}
            onChange={(e) => field.setValue(props.kind === "number" ? e.target.value.replace(/\D/g, "") : e.target.value)}
          />
        )}
      </label>
    );
  },
});

const Picker = defineComponent({
  name: "Picker",
  description:
    "Tap-to-pick list (a bank, a seller). options come from a Query's rows of {value, label}. Bind it to a $variable (last arg).",
  props: z.object({
    name: z.string(),
    label: z.string(),
    options: z.array(z.object({ value: z.string(), label: z.string() })),
    value: reactive(z.string().optional()),
  }),
  component: function PickerView({ props }) {
    const field = useStateField(props.name, props.value);
    return (
      <label className="d-field">
        <span className="d-field-label">{props.label}</span>
        <select className="d-input" value={(field.value as string | undefined) ?? ""} onChange={(e) => field.setValue(e.target.value)}>
          <option value="" disabled>Tap to pick…</option>
          {(props.options ?? []).map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </label>
    );
  },
});

const Waybill = defineComponent({
  name: "Waybill",
  description:
    "The waybill read from a pasted order: buyer, phone, address, item, what the buyer pays at the door, and the seller. All values come from the read_order Mutation's data.",
  props: z.object({
    customer: z.string(),
    phone: z.string(),
    address: z.string(),
    item: z.string(),
    amount: z.number(),
    seller: z.string(),
  }),
  component: ({ props }) => (
    <div className="d-card d-waybill">
      <div className="d-waybill-head">
        <span className="d-display">Waybill</span>
        <span className="d-tag d-mark">From {props.seller}</span>
      </div>
      <div className="d-sheet-line"><span>Buyer</span><b>{props.customer}</b></div>
      <div className="d-sheet-line"><span>Phone</span><b>{props.phone}</b></div>
      <div className="d-sheet-line"><span>Drop at</span><b>{props.address}</b></div>
      <div className="d-sheet-line"><span>Item</span><b>{props.item}</b></div>
      <div className="d-sheet-total"><span>Collect</span><span className="d-display d-greentext">{naira(props.amount)}</span></div>
    </div>
  ),
});

const Note = defineComponent({
  name: "Note",
  description:
    "A short handwritten dispatcher note (one sentence) pointing at what to tap next. Never put numbers or amounts in it.",
  props: z.object({ text: z.string() }),
  component: ({ props }) => <p className="d-note">{props.text.replace(/[₦\d][\d,.]*/g, "").replace(/\s{2,}/g, " ")}</p>,
});

const BtnBar = defineComponent({
  name: "BtnBar",
  description: "A row of Btn choices, e.g. reasons for a shortfall or riders to pick.",
  props: z.object({ buttons: z.array(Btn.ref) }),
  component: ({ props, renderNode }) => <div className="d-btnbar">{renderNode(props.buttons)}</div>,
});

const Screen = defineComponent({
  name: "Screen",
  description:
    "The root of every answer: one phone screen. title is 1-3 words (shown in big capitals). children are the blocks top to bottom.",
  props: z.object({
    title: z.string(),
    children: z.array(z.union([Tiles.ref, Row.ref, MoneyRow.ref, CashSheet.ref, CollectCard.ref, Waybill.ref, Field.ref, Picker.ref, Note.ref, BtnBar.ref, Btn.ref])),
  }),
  component: ({ props, renderNode }) => (
    <section className="d-screen">
      <h1 className="d-display d-title">{props.title}</h1>
      <div className="d-stack">{renderNode(props.children)}</div>
    </section>
  ),
});

export const library = createLibrary({
  id: "dispatch-desk",
  root: "Screen",
  components: [Screen, Tiles, StatTile, Row, MoneyRow, CashSheet, CollectCard, Waybill, Field, Picker, Note, BtnBar, Btn],
});
