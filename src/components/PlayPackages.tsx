"use client";

import { useState } from "react";
import { addDays, parseISO } from "date-fns";
import { Package, Pencil, Plus } from "lucide-react";
import { useStore, useCan } from "@/lib/store";
import { BLOCK_MINUTES, graceMinutes, passProblem } from "@/lib/pricing";
import type { PackagePass, PayMethod, PlayPackage } from "@/lib/types";
import { fmtDate, minsToLabel, money, today, uid } from "@/lib/utils";
import { Badge, Button, Card, Field, Input, Modal, Select, Table, Textarea, Toggle, toast } from "@/components/ui";
import { PaymentPicker } from "@/components/Payment";

const SESSION_LENGTHS = [30, 60, 90, 120, 180, 240];

export const packageTerms = (p: Pick<PlayPackage, "sessions" | "sessionMinutes" | "validDays">) =>
  `${p.sessions} × ${minsToLabel(p.sessionMinutes)} · valid ${p.validDays} day${p.validDays === 1 ? "" : "s"}`;

/** Sessions left, or why the pass can't be used any more. */
export function passStatus(p: PackagePass, day = today()) {
  const left = p.sessions - p.used;
  if (left <= 0) return { usable: false, label: "Used up" };
  if (day > p.expiresOn) return { usable: false, label: `Expired ${fmtDate(p.expiresOn, "d MMM")}` };
  return { usable: true, label: `${left} of ${p.sessions} left` };
}

/** Pricing → Play packages: the packages on offer. */
export function PlayPackagesAdmin() {
  const packages = useStore((s) => s.playPackages);
  const passes = useStore((s) => s.passes);
  const zones = useStore((s) => s.zones);
  const grace = useStore((s) => graceMinutes(s.settings));
  const save = useStore((s) => s.save);
  const [edit, setEdit] = useState<PlayPackage | null>(null);
  const playZones = zones.filter((z) => z.kind === "play");
  const sold = (id: string) => passes.filter((p) => p.packageId === id);
  const blank: PlayPackage = { id: "", name: "", sessions: 10, sessionMinutes: 60, price: 0, validDays: 30, zoneIds: [], description: "", active: true };

  const submit = async () => {
    if (!edit) return;
    if (!edit.name.trim()) return toast("Give the package a name", "err");
    if (!(edit.sessions > 0) || !(edit.validDays > 0)) return toast("Sessions and valid days must be more than 0", "err");
    const item = { ...edit, name: edit.name.trim(), description: edit.description.trim(), id: edit.id || uid("pp") };
    if (await save("playPackages", item, "Packages", `${edit.id ? "Updated" : "Created"} play package “${item.name}” (${packageTerms(item)}, ${money(item.price)})`)) {
      toast("Package saved");
      setEdit(null);
    }
  };

  return (
    <>
      <p className="mb-4 rounded-xl bg-sky-soft px-4 py-2.5 text-sm text-[#3570ad]">
        A play package is a set of prepaid play sessions a family buys at the desk (from the customer&apos;s profile). At check-out the play time is taken from the package
        instead of being charged: each child uses one session for every session length started, after the {grace} grace minutes — with 1-hour sessions,{" "}
        {minsToLabel(60 + grace)} uses 1 session and {minsToLabel(61 + grace)} uses 2. Only time the package has no sessions left for is charged (at the normal rate,
        per {BLOCK_MINUTES} minutes). Changing a package doesn&apos;t change packages already sold.
      </p>
      <Card pad={false} title="Play packages" action={<Button size="sm" variant="soft" icon={<Plus size={14} />} onClick={() => setEdit(blank)}>New package</Button>}>
        <Table head={["Package", "Sessions", "Valid for", "Price", "Play areas", "Sold", "Active", ""]}>
          {packages.map((p) => {
            const s = sold(p.id);
            return (
              <tr key={p.id}>
                <td>
                  <div className="font-bold">{p.name}</div>
                  {p.description && <div className="text-xs text-muted">{p.description}</div>}
                </td>
                <td className="tabular">{p.sessions} × {minsToLabel(p.sessionMinutes)}</td>
                <td className="tabular">{p.validDays} days</td>
                <td className="tabular font-bold">{money(p.price)}</td>
                <td className="text-muted">{p.zoneIds.length ? playZones.filter((z) => p.zoneIds.includes(z.id)).map((z) => z.name).join(", ") : "All"}</td>
                <td className="tabular">{s.length}{s.length > 0 && <span className="text-xs text-muted"> · {s.filter((x) => passStatus(x).usable).length} in use</span>}</td>
                <td><Badge tone={p.active ? "mint" : "gray"}>{p.active ? "On sale" : "Off"}</Badge></td>
                <td className="text-right"><Button size="sm" variant="secondary" icon={<Pencil size={13} />} onClick={() => setEdit(p)}>Edit</Button></td>
              </tr>
            );
          })}
        </Table>
        {packages.length === 0 && <p className="p-5 text-sm text-muted">No packages yet. Create one, e.g. “Basic — 10 × 1 hour, valid 30 days”.</p>}
      </Card>

      {edit && (
        <Modal
          open
          onClose={() => setEdit(null)}
          title={edit.id ? `Edit ${edit.name}` : "New play package"}
          width="max-w-xl"
          footer={<><Button variant="secondary" onClick={() => setEdit(null)}>Cancel</Button><Button onClick={submit}>Save</Button></>}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" className="sm:col-span-2"><Input autoFocus value={edit.name} placeholder="e.g. Basic" onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label="Number of sessions"><Input type="number" min={1} value={edit.sessions || ""} onChange={(e) => setEdit({ ...edit, sessions: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} /></Field>
            <Field label="Length of one session">
              <Select value={edit.sessionMinutes} onChange={(e) => setEdit({ ...edit, sessionMinutes: Number(e.target.value) })}>
                {SESSION_LENGTHS.map((m) => <option key={m} value={m}>{minsToLabel(m)}</option>)}
              </Select>
            </Field>
            <Field label="Price (Rs.)"><Input type="number" min={0} value={edit.price || ""} onChange={(e) => setEdit({ ...edit, price: Math.max(0, Number(e.target.value) || 0) })} /></Field>
            <Field label="Valid for (days from purchase)" hint="30 = a monthly package"><Input type="number" min={1} value={edit.validDays || ""} onChange={(e) => setEdit({ ...edit, validDays: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} /></Field>
            <Field label="Description (shown when selling)" className="sm:col-span-2"><Textarea value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></Field>
            {playZones.length > 1 && (
              <div className="space-y-2 sm:col-span-2">
                <div className="text-sm font-bold">Play areas</div>
                <p className="text-xs text-muted">Leave all off to allow every play area.</p>
                {playZones.map((z) => (
                  <Toggle key={z.id} checked={edit.zoneIds.includes(z.id)} onChange={(v) => setEdit({ ...edit, zoneIds: v ? [...edit.zoneIds, z.id] : edit.zoneIds.filter((x) => x !== z.id) })} label={z.name} />
                ))}
              </div>
            )}
            <div className="sm:col-span-2"><Toggle checked={edit.active} onChange={(v) => setEdit({ ...edit, active: v })} label="On sale" /></div>
          </div>
          {edit.sessions > 0 && edit.price > 0 && <p className="mt-4 text-xs text-muted">{money(Math.round(edit.price / edit.sessions))} per session of {minsToLabel(edit.sessionMinutes)}.</p>}
        </Modal>
      )}
    </>
  );
}

/** Customer profile: the family's packages, and selling a new one. */
export function CustomerPasses({ customerId, wallet }: { customerId: string; wallet: number }) {
  const can = useCan();
  const passes = useStore((s) => s.passes);
  const packages = useStore((s) => s.playPackages);
  const users = useStore((s) => s.users);
  const sell = useStore((s) => s.sellPass);
  const [open, setOpen] = useState(false);
  const [pkgId, setPkgId] = useState("");
  const [method, setMethod] = useState<PayMethod>("cash");
  const [busy, setBusy] = useState(false);
  const mine = passes.filter((p) => p.customerId === customerId).sort((a, b) => b.purchasedAt.localeCompare(a.purchasedAt));
  const onSale = packages.filter((p) => p.active);
  const pkg = onSale.find((p) => p.id === pkgId);

  const submit = async () => {
    if (!pkg || busy) return;
    setBusy(true);
    const out = await sell(customerId, pkg.id, method);
    setBusy(false);
    if (!out) return;
    toast(`${pkg.name} package sold — ${pkg.sessions} sessions until ${fmtDate(out.expiresOn)}`);
    setOpen(false);
  };

  return (
    <Card
      title={<span className="flex items-center gap-2"><Package size={17} /> Play packages</span>}
      action={can("tickets.sell") && <Button size="sm" variant="soft" icon={<Plus size={14} />} onClick={() => { setPkgId(onSale[0]?.id ?? ""); setMethod("cash"); setOpen(true); }}>Sell package</Button>}
      pad={false}
    >
      {mine.map((p) => {
        const st = passStatus(p);
        return (
          <div key={p.id} className="border-b border-[#f2eee6] px-5 py-3.5 last:border-0">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-bold">{p.name}</div>
                <div className="text-xs text-muted">
                  {p.sessions} × {minsToLabel(p.sessionMinutes)} · bought {fmtDate(p.purchasedAt, "d MMM yyyy")} · {money(p.price)}
                  {users.find((u) => u.id === p.soldBy) ? ` · by ${users.find((u) => u.id === p.soldBy)!.name}` : ""}
                </div>
              </div>
              <Badge tone={st.usable ? "mint" : "gray"}>{st.label}</Badge>
            </div>
            {st.usable && <div className="mt-1.5 text-xs text-muted">Valid until {fmtDate(p.expiresOn)}</div>}
          </div>
        );
      })}
      {mine.length === 0 && <p className="p-5 text-sm text-muted">No packages bought yet.</p>}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Sell a play package"
        footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={!pkg || busy} onClick={submit}>{pkg ? `Collect ${money(pkg.price)} & sell` : "Sell"}</Button></>}
      >
        {onSale.length === 0 ? (
          <p className="text-sm text-muted">No packages are on sale. Create them in Pricing → Play packages.</p>
        ) : (
          <>
            <div className="space-y-2">
              {onSale.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setPkgId(p.id)}
                  className={`w-full rounded-xl border-2 px-4 py-3 text-left ${p.id === pkgId ? "border-navy bg-[#f4f1ea]" : "border-line"}`}
                >
                  <div className="flex justify-between gap-2 font-bold"><span>{p.name}</span><span className="tabular">{money(p.price)}</span></div>
                  <div className="text-xs text-muted">{packageTerms(p)}{p.description ? ` — ${p.description}` : ""}</div>
                </button>
              ))}
            </div>
            {pkg && <div className="mt-4"><PaymentPicker method={method} onMethod={setMethod} total={pkg.price} walletBalance={wallet} /></div>}
            {pkg && <p className="mt-3 text-xs text-muted">Valid from today until {fmtDate(addDays(parseISO(today()), pkg.validDays - 1))}. The payment is recorded as play-area income.</p>}
          </>
        )}
      </Modal>
    </Card>
  );
}

/** Small badge line for the front desk: the family's usable packages for this play zone. */
export function PassHint({ customerId, zoneId }: { customerId: string; zoneId?: string }) {
  const passes = useStore((s) => s.passes);
  if (!zoneId) return null;
  const day = today();
  const usable = passes.filter((p) => p.customerId === customerId && !passProblem(p, zoneId, day));
  if (!usable.length) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
      <Package size={15} className="text-[#6b4fa3]" />
      {usable.map((p) => (
        <Badge key={p.id} tone="lilac">{p.name}: {p.sessions - p.used} session(s) left · until {fmtDate(p.expiresOn, "d MMM")}</Badge>
      ))}
      <span className="text-xs text-muted">used automatically at check-out</span>
    </div>
  );
}
