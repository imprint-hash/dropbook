// Hand-written OpenUI Lang programs for the day-1 test (no model needed).
// The model will write programs of this shape once the API key is in.

export const programs: Record<string, string> = {
  today: `root = Screen("Today", [tiles, note])
sum = Query("today_summary", {}, { toDeliver: 0, late: 0, delivered: 0, total: 0, cashOut: 0, sellersToPay: 0 })
tiles = Tiles([lateT, cashT, payT, doneT])
lateT = StatTile("Late", sum.late, "count", "flame", @ToAssistant("Show late deliveries"))
cashT = StatTile("Cash out there", sum.cashOut, "naira", "paper", @ToAssistant("Show riders cash"))
payT = StatTile("Sellers to pay", sum.sellersToPay, "count", "blue", @ToAssistant("Show seller payouts"))
doneT = StatTile("Delivered", sum.delivered, "count", "green")
note = Note("Tunde's cash looks short. Tap cash out there.")`,

  late: `root = Screen("Late", [list])
late = Query("list_late", {}, { rows: [] })
list = @Each(late.rows, "d", Row(d.title, d.rider + " · " + d.lateMin + " min late", "Late", "flame", [Btn("Move", @ToAssistant("Reassign delivery " + d.id), "ink")]))`,

  reassign: `root = Screen("Who takes it?", [note, list])
note = Note("Nearest free rider first.")
free = Query("list_riders", { status: "free" }, { rows: [] })
move = Mutation("reassign", { delivery: "d1", rider: $pick })
list = @Each(free.rows, "r", Row(r.name, r.area + " · " + r.km + " km away", "Free", "green", [Btn("Give", Action([@Set($pick, r.id), @Run(move), @ToAssistant("Show late deliveries")]), "ink")]))`,

  riders: `root = Screen("Cash in", [list])
rs = Query("list_riders", {}, { rows: [] })
list = @Each(rs.rows, "r", Row(r.name, r.area, r.short > 0 ? "Short" : "OK", r.short > 0 ? "flame" : "green", [], @ToAssistant("Show cash sheet for " + r.name)))`,

  cash: `root = Screen("Tunde's cash", [sheet, note, why])
c = Query("rider_cash", { rider: "Tunde" }, { name: "", expected: 0, handedIn: 0, short: 0 })
sheet = CashSheet(c.name, c.expected, c.handedIn, c.short)
note = Note("What happened?")
logT = Mutation("log_shortfall", { rider: "Tunde", reason: "Buyer paid by transfer" })
logF = Mutation("log_shortfall", { rider: "Tunde", reason: "Take from tomorrow" })
why = BtnBar([Btn("Buyer transferred", @Run(logT), "paper"), Btn("From tomorrow", @Run(logF), "ink")])`,

  payouts: `root = Screen("Pay sellers", [note, list])
note = Note("Tap once, the money moves.")
p = Query("list_payouts", {}, { rows: [] })
pay = Mutation("pay_seller", { seller: $seller })
list = @Each(p.rows, "s", MoneyRow(s.name, s.amount, s.drops + " drops, fees taken", [Btn("Pay", Action([@Set($seller, s.id), @Run(pay), @Run(p)]), "ink")], s.paidRef))`,
};

// Stand-in for the model during the day-1 test: which screen a tap asks for.
export function route(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("reassign")) return "reassign";
  if (m.includes("late")) return "late";
  if (m.includes("cash sheet")) return "cash";
  if (m.includes("cash")) return "riders";
  if (m.includes("payout") || m.includes("pay")) return "payouts";
  return "today";
}
