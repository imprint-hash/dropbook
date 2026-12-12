// The banks a seller can pick, with Paystack's codes.
import { banks } from "@/server/paystack";

export async function GET() {
  try {
    return Response.json({ rows: await banks() });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
