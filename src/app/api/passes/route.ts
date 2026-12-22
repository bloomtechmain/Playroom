import { requireActor } from "@/server/auth";
import { handler, readBody } from "@/server/http";
import { mutate } from "@/server/mutation";
import { sellPassBody } from "@/server/schemas";
import { sellPass } from "@/server/services/passes";

/** Sell a play package (prepaid play sessions) to a customer and take the payment. */
export const POST = handler(async (req) => {
  const actor = await requireActor("tickets.sell");
  const b = await readBody(req, sellPassBody);
  return mutate(actor, (m) => sellPass(m, b.customerId, b.packageId, b.method));
});
