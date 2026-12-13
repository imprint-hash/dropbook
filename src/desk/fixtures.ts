// Hand-written OpenUI Lang programs for the day-1 test (no model needed).
// The model will write programs of this shape once the API key is in.

export const programs: Record<string, string> = {
  today: `root = Screen("Today", [tiles, more, note])
sum = Query("today_summary", {}, { late: 0, onRoad: 0, waiting: 0, paidCount: 0, paidTotal: 0, feesEarned: 0 })
tiles = Tiles([lateT, waitT, paidT, roadT])
lateT = StatTile("Late", sum.late, "count", "alert", @ToAssistant("Show late deliveries"))
waitT = StatTile("Waiting to land", sum.waiting, "count", "mark", @ToAssistant("Show open drops"))
paidT = StatTile("Paid & split", sum.paidTotal, "naira", "money", @ToAssistant("Show open drops"))
roadT = StatTile("On the road", sum.onRoad, "count", "plain", @ToAssistant("Show open drops"))
more = BtnBar([Btn("+ Paste order", @ToAssistant("New order"), "ink"), Btn("Sellers", @ToAssistant("Show sellers"), "paper")])
note = Note("Never hand over on a screenshot. Wait for the paid stamp.")`,

  late: `root = Screen("Late", [list])
late = Query("list_late", {}, { rows: [] })
list = @Each(late.rows, "d", Row(d.title, d.rider + " · " + d.lateMin + " min late", "Late", "alert", [Btn("Collect", @ToAssistant("Collect drop " + d.id), "paper"), Btn("Move", @ToAssistant("Reassign delivery " + d.id), "ink")]))`,

  drops: `root = Screen("On the road", [note, list])
note = Note("Tap Collect at the door. The buyer transfers, Paystack confirms and splits it.")
ds = Query("list_drops", {}, { rows: [] })
list = @Each(ds.rows, "d", Row(d.title, d.seller + " · " + d.rider, d.pay == "paid" ? "Paid" : d.pay == "waiting" ? "Waiting" : null, d.pay == "paid" ? "done" : "mark", d.pay == "paid" ? [] : [Btn("Collect", @ToAssistant("Collect drop " + d.id), "ink")]))`,

  collect: `root = Screen("Collect", [card, btns, note])
pay = Query("drop_payment", { delivery: "{{id}}" }, { customer: "", seller: "", amount: 0, fee: 0, sellerShare: 0, status: "none", url: "", reference: "" })
card = CollectCard(pay.customer, pay.amount, pay.sellerShare, pay.fee, pay.seller, pay.status, pay.reference)
make = Mutation("collect_link", { delivery: "{{id}}" })
check = Mutation("check_payment", { delivery: "{{id}}" })
btns = BtnBar(pay.status == "none" ? [Btn("Make pay link", Action([@Run(make), @Run(pay)]), "ink")] : pay.status == "paid" ? [Btn("Back to drops", @ToAssistant("Show open drops"), "paper")] : [Btn("Open pay link", @OpenUrl(pay.url), "paper"), Btn("Has it landed?", Action([@Run(check), @Run(pay)]), "ink")])
note = Note(pay.status == "paid" ? "Landed and split. Hand over the parcel." : pay.status == "notyet" ? "A screenshot or SMS alert is not money. Wait, then check again." : "The buyer transfers to a one-time account. Paystack tells us when it lands.")`,

  reassign: `root = Screen("Who takes it?", [note, list])
note = Note("Nearest free rider first.")
free = Query("list_riders", { status: "free" }, { rows: [] })
move = Mutation("reassign", { delivery: "d1", rider: $pick })
list = @Each(free.rows, "r", Row(r.name, r.area + " · " + r.km + " km away", "Free", "done", [Btn("Give", Action([@Set($pick, r.id), @Run(move), @ToAssistant("Show late deliveries")]), "ink")]))`,

  sellers: `root = Screen("Sellers", [list, btns, note])
s = Query("list_sellers", {}, { rows: [] })
list = @Each(s.rows, "x", Row(x.name, x.sub, x.tag, "done"))
btns = BtnBar([Btn("+ Add seller", @ToAssistant("Add a seller"), "ink")])
note = Note("Each seller's share goes straight to their own bank.")`,

  addseller: `root = Screen("New seller", [name, bank, acct, fee, checked, btns])
$fee = "2000"
banks = Query("bank_options", {}, { rows: [] })
name = Field("name", "Shop name", "e.g. Bisi's Bakes", "text", $name)
bank = Picker("bank", "Their bank", banks.rows, $bank)
acct = Field("account", "Account number", "Ten digits", "number", $account)
fee = Field("fee", "Your delivery fee per drop (naira)", "", "number", $fee)
look = Mutation("check_account", { bank: $bank, account: $account })
add = Mutation("add_seller", { name: $name, bank: $bank, account: $account, fee: $fee })
checked = add.status == "success" ? Row(add.data.name, "Saved. Pay links now split to " + add.data.accountName, "Added", "done") : look.status == "success" ? Row(look.data.accountName, look.data.bankName + " " + look.data.masked, "Checked", "done") : look.status == "error" ? Note(look.error) : add.status == "error" ? Note(add.error) : Note("Check the account so the money lands with the right person.")
btns = BtnBar(add.status == "success" ? [Btn("See sellers", @ToAssistant("Show sellers"), "ink")] : look.status == "success" ? [Btn("Save seller", Action([@Run(add)]), "ink"), Btn("Check again", Action([@Run(look)]), "paper")] : [Btn("Check account", Action([@Run(look)]), "ink")])`,

  order: `root = Screen("New order", [seller, box, bill, saved, btns])
opts = Query("seller_options", {}, { rows: [] })
seller = Picker("seller", "Which seller sent it?", opts.rows, $seller)
box = Field("text", "Paste their WhatsApp message", "Buyer, phone, address, item, amount", "long", $text)
read = Mutation("read_order", { text: $text, seller: $seller })
save = Mutation("save_order", {})
bill = read.status == "success" ? Waybill(read.data.customer, read.data.phone, read.data.address, read.data.item, read.data.amount, read.data.seller) : read.status == "loading" ? Note("Reading the message…") : read.status == "error" ? Note(read.error) : null
saved = save.status == "success" ? Note("Saved and given to " + save.data.rider + ".") : null
btns = BtnBar(save.status == "success" ? [Btn("Collect at the door", @ToAssistant("Collect drop " + save.data.id), "ink"), Btn("On the road", @ToAssistant("Show open drops"), "paper")] : read.status == "success" ? [Btn("Save waybill", Action([@Run(save)]), "ink"), Btn("Read again", Action([@Run(read)]), "paper")] : [Btn("Read order", Action([@Run(read)]), "ink")])`,
};

// Stand-in for the model during the day-1 test: which screen a tap asks for.
export function route(message: string): { key: string; id?: string } {
  const m = message.toLowerCase();
  const id = m.match(/\bd\d+\b/)?.[0];
  if (m.includes("collect")) return { key: "collect", id: id ?? "d1" };
  if (m.includes("open drops")) return { key: "drops" };
  if (m.includes("reassign")) return { key: "reassign" };
  if (m.includes("late")) return { key: "late" };
  if (m.includes("add a seller") || m.includes("new seller")) return { key: "addseller" };
  if (m.includes("seller")) return { key: "sellers" };
  if (m.includes("order") || m.includes("paste")) return { key: "order" };
  return { key: "today" };
}
