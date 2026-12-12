// What a sealed seller or order carries. The server writes these; the browser only holds them.
export type SellerTicket = { kind: "seller"; id: string; name: string; fee: number; subaccount: string; bankName: string; last4: string; accountName: string };
export type OrderTicket = {
  kind: "order"; id: string; customer: string; phone: string; address: string; item: string; amount: number;
  sellerId: string; sellerName: string; fee: number; subaccount?: string;
};
