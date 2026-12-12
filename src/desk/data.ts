// Demo data for a made-up Lagos delivery company. Labelled as demo data in the UI.
// All money is in naira (whole numbers). Code computes every total; the model never writes amounts.

export type Rider = { id: string; name: string; area: string; status: "free" | "busy"; km: number };
export type Delivery = {
  id: string;
  seller: string;
  pickup: string;
  drop: string;
  customer: string;
  riderId: string | null;
  collect: number;
  status: "waiting" | "on_way" | "delivered" | "failed";
  lateMin: number;
  // Orders pasted in the app: the buyer's phone, the item, and the server's sealed ticket.
  phone?: string;
  item?: string;
  token?: string;
};
export type Seller = {
  id: string; name: string; feePerDrop: number; paidRef: string | null;
  // Sellers added in the app: bank shown as "Zenith Bank ••0001", and the server's sealed ticket.
  bank?: string; token?: string;
};
export type CashIn = { riderId: string; handedIn: number; note: string | null };

export const riders: Rider[] = [
  { id: "r1", name: "Tunde", area: "Lekki Phase 1", status: "busy", km: 0 },
  { id: "r2", name: "Chika", area: "Ajah", status: "busy", km: 0 },
  { id: "r3", name: "Musa", area: "Victoria Island", status: "busy", km: 0 },
  { id: "r4", name: "Bayo", area: "Ikoyi", status: "free", km: 1.2 },
  { id: "r5", name: "Kemi", area: "Obalende", status: "free", km: 2.8 },
];

export const sellers: Seller[] = [
  { id: "s1", name: "Ada Styles", feePerDrop: 2000, paidRef: null },
  { id: "s2", name: "Glow by Ife", feePerDrop: 2000, paidRef: null },
  { id: "s3", name: "Kicks NG", feePerDrop: 2500, paidRef: null },
];

export const deliveries: Delivery[] = [
  { id: "d1", seller: "s1", pickup: "Ada Styles, Lekki", drop: "Ikoyi", customer: "Funmi", riderId: "r1", collect: 25000, status: "on_way", lateMin: 52 },
  { id: "d2", seller: "s3", pickup: "Kicks NG, Ajah", drop: "Sangotedo", customer: "Emeka", riderId: "r2", collect: 18500, status: "on_way", lateMin: 35 },
  { id: "d3", seller: "s2", pickup: "Glow by Ife, Yaba", drop: "Surulere", customer: "Halima", riderId: "r3", collect: 12000, status: "on_way", lateMin: 18 },
  { id: "d4", seller: "s1", pickup: "Ada Styles, Lekki", drop: "Chevron", customer: "Tosin", riderId: "r1", collect: 17000, status: "delivered", lateMin: 0 },
  { id: "d5", seller: "s3", pickup: "Kicks NG, Ajah", drop: "VGC", customer: "Ngozi", riderId: "r1", collect: 21500, status: "delivered", lateMin: 0 },
  { id: "d6", seller: "s2", pickup: "Glow by Ife, Yaba", drop: "Ikeja GRA", customer: "Bisi", riderId: "r3", collect: 30000, status: "delivered", lateMin: 0 },
];

export const cashIn: CashIn[] = [
  { riderId: "r1", handedIn: 35000, note: null },
  { riderId: "r3", handedIn: 30000, note: null },
];
