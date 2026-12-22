import "server-only";
import { addDays, format } from "date-fns";
import type { PayMethod } from "@/lib/types";
import { uid } from "@/lib/utils";
import { badRequest } from "../http";
import type { Mut } from "../mutation";
import { chargeWallet, earnAndRedeemPoints } from "./money";

/**
 * Sell a play package to a customer: the package's terms are copied onto the pass, it's valid from today for
 * the package's number of days, and the payment is play-area income (cash basis, like every other sale).
 */
export async function sellPass(m: Mut, customerId: string, packageId: string, method: PayMethod) {
  const cust = await m.get("customers", customerId, "Customer", { lock: true });
  const pkg = await m.get("playPackages", packageId, "Package");
  if (!pkg.active) throw badRequest(`The ${pkg.name} package is no longer on sale`);
  if (method === "wallet") await chargeWallet(m, cust, pkg.price);
  const now = new Date();
  const pass = await m.insert("passes", {
    id: uid("ps"),
    customerId: cust.id,
    packageId: pkg.id,
    name: pkg.name,
    sessions: pkg.sessions,
    used: 0,
    sessionMinutes: pkg.sessionMinutes,
    zoneIds: pkg.zoneIds,
    price: pkg.price,
    method,
    purchasedAt: now.toISOString(),
    // valid for validDays days including today
    expiresOn: format(addDays(now, pkg.validDays - 1), "yyyy-MM-dd"),
    soldBy: m.actor.id,
  });
  if (pkg.price > 0) {
    await m.addTx({ type: "play", method, amount: pkg.price, ref: pass.id, refLabel: `Package · ${pkg.name}`, customerId: cust.id, discount: 0 });
    await earnAndRedeemPoints(m, cust.id, 0, pkg.price, await m.settings());
  }
  await m.log("Packages", "Sold play package", `${cust.name} · ${pkg.name} (${pkg.sessions} × ${pkg.sessionMinutes} min, until ${pass.expiresOn}) · Rs. ${pkg.price.toLocaleString()}`);
  return pass;
}
