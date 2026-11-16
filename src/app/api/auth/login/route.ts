import { cookies } from "next/headers";
import { handler, readBody } from "@/server/http";
import { PRACTICE_COOKIE } from "@/server/practice";
import { clientIp } from "@/server/rateLimit";
import { loginBody } from "@/server/schemas";
import { login } from "@/server/services/account";

export const POST = handler(async (req) => {
  const { username, password } = await readBody(req, loginBody);
  await login(username, password, clientIp(req));
  // whoever signs in starts on the real data, even if the last person on this browser left practice mode on
  (await cookies()).delete(PRACTICE_COOKIE);
  return { ok: true };
});
