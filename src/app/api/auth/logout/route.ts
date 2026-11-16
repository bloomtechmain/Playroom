import { getActor } from "@/server/auth";
import { cookies } from "next/headers";
import { handler } from "@/server/http";
import { PRACTICE_COOKIE } from "@/server/practice";
import { logout } from "@/server/services/account";

export const POST = handler(async () => {
  await logout(await getActor());
  // practice mode ends with the session: the next person on this browser starts on the real data
  (await cookies()).delete(PRACTICE_COOKIE);
  return { ok: true };
});
