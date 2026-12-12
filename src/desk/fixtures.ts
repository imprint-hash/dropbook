// Hand-written OpenUI Lang programs for the day-1 test (no model needed).
// The model will write programs of this shape once the API key is in.

export const programs: Record<string, string> = {
  today: `root = Screen("Today", [tiles, note])
sum = Query("today_summary", {}, { toDeliver: 0, late: 0, delivered: 0, total: 0, cashOut: 0, sellersToPay: 0 })
tiles = Tiles([lateT, cashT, payT, doneT])
lateT = StatTile("Late", sum.late, "count", "alert", @ToAssistant("Show late deliveries"))
cashT = StatTile("Cash out there", sum.cashOut, "naira", "plain", @ToAssistant("Show riders cash"))
payT = StatTile("Sellers to pay", sum.sellersToPay, "count", "money", @ToAssistant("Show seller payouts"))
doneT = StatTile("On the road", sum.toDeliver, "count", "done", @ToAssistant("Show open drops"))
note = Note("Tunde's cash looks short. Tap cash out there.")`,

  late: `root = Screen("Late", [list])
late = Query("list_late", {}, { rows: [] })
list = @Each(late.rows, "d", Row(d.title, d.rider + " · " + d.lateMin + " min late", "Late", "alert", [Btn("Collect", @ToAssistant("Collect drop " + d.id), "paper"), Btn("Move", @ToAssistant("Reassign delivery " + d.id), "ink")]))`,

  drops: `root = Screen("On the road", [note, list])
note = Note("Tap Collect at the door. The buyer pays, Paystack splits it.")
ds = Query("list_drops", {}, { rows: [] })
list = @Each(ds.rows, "d", Row(d.title, d.seller + " · " + d.rider, d.paid ? "Paid" : null, "done", d.paid ? [] : [Btn("Collect", @ToAssistant("Collect drop " + d.id), "ink")]))`,

  collect: `root = Screen("Collect", [card, btns, note])
pay = Query("drop_payment", { delivery: "{{id}}" }, { customer: "", seller: "", amount: 0, fee: 0, sellerShare: 0, status: "none", url: "", reference: "" })
card = CollectCard(pay.customer, pay.amount, pay.sellerShare, pay.fee, pay.seller, pay.status, pay.reference)
make = Mutation("collect_link", { delivery: "{{id}}" })
check = Mutation("check_payment", { delivery: "{{id}}" })
btns = BtnBar(pay.status == "none" ? [Btn("Make pay link", Action([@Run(make), @Run(pay)]), "ink")] : pay.status == "waiting" ? [Btn("Open pay link", @OpenUrl(pay.url), "paper"), Btn("Check payment", Action([@Run(check), @Run(pay)]), "ink")] : [Btn("Back to drops", @ToAssistant("Show open drops"), "paper")])
note = Note(pay.status == "paid" ? "Seller's share is already on its way. No cash to chase." : "Show the buyer the pay link on your phone.")`,

  reassign: `root = Screen("Who takes it?", [note, list])
note = Note("Nearest free rider first.")
free = Query("list_riders", { status: "free" }, { rows: [] })
move = Mutation("reassign", { delivery: "d1", rider: $pick })
list = @Each(free.rows, "r", Row(r.name, r.area + " · " + r.km + " km away", "Free", "done", [Btn("Give", Action([@Set($pick, r.id), @Run(move), @ToAssistant("Show late deliveries")]), "ink")]))`,

  riders: `root = Screen("Cash in", [list])
rs = Query("list_riders", {}, { rows: [] })
list = @Each(rs.rows, "r", Row(r.name, r.area, r.short > 0 ? "Short" : "OK", r.short > 0 ? "alert" : "done", [], @ToAssistant("Show cash sheet for " + r.name)))`,

  cash: `root = Screen("Tunde's cash", [sheet, note, why])
c = Query("rider_cash", { rider: "Tunde" }, { name: "", expected: 0, handedIn: 0, short: 0 })
sheet = CashSheet(c.name, c.expected, c.handedIn, c.short)
note = Note("What happened?")
logT = Mutation("log_shortfall", { rider: "Tunde", reason: "Buyer paid by transfer" })
logF = Mutation("log_shortfall", { rider: "Tunde", reason: "Take from tomorrow" })
why = BtnBar([Btn("Buyer transferred", @Run(logT), "paper"), Btn("From tomorrow", @Run(logF), "ink")])`,

  payouts: `root = Screen("Cash to settle", [note, list])
note = Note("Only cash drops land here. Link payments split by themselves.")
p = Query("list_payouts", {}, { rows: [] })
settle = Mutation("settle_seller", { seller: $seller })
list = @Each(p.rows, "s", MoneyRow(s.name, s.amount, s.drops + " cash drops, fees taken", [Btn("Settled", Action([@Set($seller, s.id), @Run(settle), @Run(p)]), "ink")], s.paidRef))`,
};

// Stand-in for the model during the day-1 test: which screen a tap asks for.
export function route(message: string): { key: string; id?: string } {
  const m = message.toLowerCase();
  const id = m.match(/\bd\d+\b/)?.[0];
  if (m.includes("collect")) return { key: "collect", id: id ?? "d1" };
  if (m.includes("open drops")) return { key: "drops" };
  if (m.includes("reassign")) return { key: "reassign" };
  if (m.includes("late")) return { key: "late" };
  if (m.includes("cash sheet")) return { key: "cash" };
  if (m.includes("cash")) return { key: "riders" };
  if (m.includes("payout") || m.includes("pay")) return { key: "payouts" };
  return { key: "today" };
}
