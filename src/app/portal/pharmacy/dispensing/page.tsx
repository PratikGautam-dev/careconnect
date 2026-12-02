"use client";

import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  CheckCircle2, Clock, Eye, History, MoreHorizontal, Package, PackageCheck, Pill, Printer, StickyNote,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DataTable } from "@/components/ui/DataTable";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { PortalShell } from "@/components/portal/PortalShell";
import { QuickActions } from "@/components/portal/QuickActions";
import { StatTile } from "@/components/portal/StatTile";
import { StatTileGrid } from "@/components/portal/StatTileGrid";
import { usePortalGuard } from "@/components/portal/usePortalGuard";
import { cn } from "@/lib/cn";
import { formatShortDateTime } from "@/lib/formatDate";
import { usePermission } from "@/lib/staffAuth";
import { useStaffOptions } from "@/hooks/useStaff";
import { fetchMedicine } from "@/hooks/usePharmacyMedicines";
import {
  fetchPrescription, usePharmacyPrescriptions, type DispenseStage, type Prescription,
} from "@/hooks/usePharmacyPrescriptions";
import { usePharmacyDispensing } from "@/hooks/usePharmacyDispensing";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/lib/toast";

const STAGE_TABS: { key: DispenseStage; label: string }[] = [
  { key: "queued", label: "Queue" },
  { key: "in_progress", label: "In Progress" },
  { key: "ready_for_pickup", label: "Ready" },
  { key: "dispensed", label: "Dispensed" },
];
const STAGE_LABELS: Record<DispenseStage, string> = {
  queued: "Pending", in_progress: "In Progress", ready_for_pickup: "Ready", dispensed: "Dispensed",
};
const STAGE_TONES: Record<DispenseStage, "clay" | "brand" | "neutral" | "success"> = {
  queued: "clay", in_progress: "brand", ready_for_pickup: "neutral", dispensed: "success",
};
const WORKFLOW_STEPS: { key: DispenseStage; label: string }[] = [
  { key: "queued", label: "Queued" },
  { key: "in_progress", label: "Dispensing" },
  { key: "ready_for_pickup", label: "Ready for Pickup" },
  { key: "dispensed", label: "Dispensed" },
];

export default function DispensingPage() {
  return (
    <Suspense fallback={null}>
      <DispensingPageInner />
    </Suspense>
  );
}

// useSearchParams() requires the Suspense boundary above (Next.js bails out
// of static rendering otherwise) -- same pattern as /portal/settings' own
// page.tsx.
function DispensingPageInner() {
  const router = useRouter();
  const { hospital, ready } = usePortalGuard();
  const canWrite = usePermission("pharmacy", "write");
  const { prescriptions, dispense, dispensing } = usePharmacyPrescriptions(true);
  const { staffOptions } = useStaffOptions(ready);
  const {
    assignPharmacist, assigning, startDispensing, starting, markReadyForPickup, markingReady, markDispensed, markingDispensed,
  } = usePharmacyDispensing();
  const searchParams = useSearchParams();

  const [tab, setTab] = useState<DispenseStage>("queued");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [urlIdApplied, setUrlIdApplied] = useState(false);
  // Only the row that arrived via ?id= gets floated to the top of its list
  // (below) -- set once, alongside selectedId, never touched by a normal
  // row click, so clicking around the list afterwards doesn't keep
  // reshuffling rows out from under the user.
  const [pinnedId, setPinnedId] = useState<number | null>(null);
  // The actual stock-deducting dispense action (quantity per item) --
  // moved here from the separate prescription detail page, since that page
  // had no concept of dispense_stage at all: "Start Dispensing" used to
  // just flip the stage label with nowhere on this page to then actually
  // dispense anything, making this whole workflow panel decorative.
  const [dispenseQty, setDispenseQty] = useState<Record<number, string>>({});
  const [prefilledForId, setPrefilledForId] = useState<number | null>(null);

  // A draft/cancelled prescription never enters this pipeline.
  const dispensable = prescriptions.filter((p) => p.status !== "draft" && p.status !== "cancelled");

  // Arriving from the Prescriptions page's "Dispense"/"Continue" action
  // (?id=<prescription>) -- jump straight into that prescription's own
  // step in the 4-step workflow instead of landing on the generic Queue
  // tab. Adjusted during render (not an effect, same pattern useMessages.ts
  // already uses for its own "drop a stale selection" case) so it applies
  // the moment `dispensable` first has data; `urlIdApplied` makes it a
  // true one-shot so it never overrides a staff member's own later row
  // clicks once applied (or once confirmed there was nothing to apply).
  if (!urlIdApplied && dispensable.length > 0) {
    const idParam = searchParams.get("id");
    const match = idParam ? dispensable.find((p) => p.id === Number(idParam)) : undefined;
    if (match) {
      setSelectedId(match.id);
      setTab(match.dispense_stage);
      setPinnedId(match.id);
    }
    setUrlIdApplied(true);
  }
  const counts: Record<DispenseStage, number> = {
    queued: dispensable.filter((p) => p.dispense_stage === "queued").length,
    in_progress: dispensable.filter((p) => p.dispense_stage === "in_progress").length,
    ready_for_pickup: dispensable.filter((p) => p.dispense_stage === "ready_for_pickup").length,
    dispensed: dispensable.filter((p) => p.dispense_stage === "dispensed").length,
  };

  const filtered = useMemo(() => {
    let rows = dispensable.filter((p) => p.dispense_stage === tab);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      rows = rows.filter((p) => p.patient_name.toLowerCase().includes(q) || (p.doctor_name || "").toLowerCase().includes(q) || String(p.id).includes(q));
    }
    // Floats the ?id=-selected prescription to the very top of its own
    // list -- otherwise it's selected for the detail panel on the right
    // while staying wherever it already was on the left, which can be off
    // the table's first page entirely, making the selection invisible/
    // unhighlighted the moment you land here.
    if (pinnedId != null) {
      rows = [...rows].sort((a, b) => (a.id === pinnedId ? -1 : b.id === pinnedId ? 1 : 0));
    }
    return rows;
  }, [dispensable, tab, search, pinnedId]);

  const queryClient = useQueryClient();
  const detailQueryKey = ["portal-pharmacy-prescription", selectedId];
  const { data: selected } = useQuery({
    queryKey: detailQueryKey,
    enabled: selectedId != null,
    retry: false,
    queryFn: () => fetchPrescription(selectedId as number),
  });

  // Pre-fills each item's input with its own full remaining quantity the
  // moment a prescription is selected (same reasoning as the old
  // prescriptions/[id]/page.tsx's own prefill: without it, staff read "Up
  // to N" as already-entered and the dispense call found nothing to act
  // on). Re-keyed off the prescription id, not every render, so edits
  // mid-session survive a background refetch.
  if (selected && prefilledForId !== selected.id) {
    const defaults: Record<number, string> = {};
    for (const item of selected.items) {
      const remaining = item.quantity_prescribed - item.quantity_dispensed;
      if (remaining > 0) defaults[item.id] = String(remaining);
    }
    setDispenseQty(defaults);
    setPrefilledForId(selected.id);
  }

  async function handleDispenseMedicine() {
    if (!selected) return;
    const remainingById = new Map(
      selected.items.map((item) => [item.id, item.quantity_prescribed - item.quantity_dispensed]),
    );
    const touched = selected.items.filter((item) => (dispenseQty[item.id] || "").trim());
    const items = touched
      .map((item) => ({ prescription_item_id: item.id, quantity: Number(dispenseQty[item.id]) }))
      .filter((i) => Number.isInteger(i.quantity) && i.quantity > 0 && i.quantity <= (remainingById.get(i.prescription_item_id) ?? 0));
    if (items.length === 0) {
      toast.error("Enter at least one quantity to dispense", "Every item's quantity is empty or zero.");
      return;
    }
    if (items.length !== touched.length) {
      toast.error("Check the quantities entered", "Each one must be a whole number, greater than zero, and not more than what's remaining.");
      return;
    }
    try {
      await dispense(selected.id, items);
      setDispenseQty({});
      setPrefilledForId(null);
      // dispense()'s own invalidateAll() only refreshes the list query
      // (["portal-pharmacy-prescriptions"]), not this page's own per-
      // prescription detail query -- without this, the right panel keeps
      // showing the pre-dispense quantity_dispensed values.
      queryClient.invalidateQueries({ queryKey: detailQueryKey });
    } catch {
      // Error toast already shown by the mutation's onError.
    }
  }

  if (!hospital) return null;

  return (
    <PortalShell hospital={hospital} active="pharmacy-dispensing">
      <PageHeader title="Dispensing" description="Process prescriptions, check availability, dispense medicines and track workflow." />

      <StatTileGrid cols={4} className="mb-space-4">
        <StatTile label="To Dispense" value={counts.queued} icon={Pill} tint="clay" />
        <StatTile label="In Progress" value={counts.in_progress} icon={Clock} tint="brand" />
        <StatTile label="Ready for Pickup" value={counts.ready_for_pickup} icon={Package} tint="clay" />
        <StatTile label="Dispensed Today" value={counts.dispensed} icon={PackageCheck} tint="success" />
      </StatTileGrid>

      <div className="gap-space-4 grid grid-cols-1 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-space-3">
          <div className="gap-space-2 flex flex-wrap items-center justify-between">
            <div className="gap-space-2 flex flex-wrap">
              {STAGE_TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key)}
                  className={cn(
                    "px-space-3 py-space-1 rounded-full text-[12px] font-semibold transition-colors duration-150",
                    tab === t.key ? "bg-brand-600 text-white" : "bg-black/4 text-ink-600 hover:bg-black/6",
                  )}
                >
                  {t.label} ({counts[t.key]})
                </button>
              ))}
            </div>
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by prescription, patient, doctor…" className="w-64" />
          </div>

          <Card className="p-space-4">
            <DataTable
              columns={[
                { id: "id", header: "Prescription ID", cell: ({ row }: { row: { original: Prescription } }) => (
                  <span className="text-brand-700 font-mono text-[12px] font-semibold">RX{row.original.id}</span>
                ) },
                { id: "patient_name", header: "Patient", cell: ({ row }: { row: { original: Prescription } }) => (
                  <span className="text-ink-900 font-semibold">{row.original.patient_name}</span>
                ) },
                { id: "doctor_name", header: "Doctor", cell: ({ row }: { row: { original: Prescription } }) => (
                  <span className="text-ink-600">{row.original.doctor_name || "—"}</span>
                ) },
                { id: "created_at", header: "Date & Time", cell: ({ row }: { row: { original: Prescription } }) => (
                  <span className="text-ink-600">{formatShortDateTime(row.original.created_at)}</span>
                ) },
                { id: "status", header: "Status", cell: ({ row }: { row: { original: Prescription } }) => (
                  <Badge tone={STAGE_TONES[row.original.dispense_stage]}>{STAGE_LABELS[row.original.dispense_stage]}</Badge>
                ) },
                {
                  id: "actions",
                  header: "Actions",
                  enableHiding: false,
                  cell: ({ row }: { row: { original: Prescription } }) => {
                    const p = row.original;
                    return (
                      <div onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger className="text-ink-600 hover:text-ink-900 inline-flex h-8 w-8 items-center justify-center rounded-md hover:bg-black/4" aria-label={`More actions for RX${p.id}`}>
                            <MoreHorizontal size={16} />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent>
                            <DropdownMenuGroup>
                              <DropdownMenuLabel>Actions</DropdownMenuLabel>
                              <DropdownMenuItem onClick={() => setSelectedId(p.id)}>
                                <Eye size={14} /> View
                              </DropdownMenuItem>
                              {canWrite && p.dispense_stage === "queued" && (
                                <DropdownMenuItem onClick={() => startDispensing(p.id)}>
                                  <Pill size={14} /> Start Dispensing
                                </DropdownMenuItem>
                              )}
                              {canWrite && p.dispense_stage === "in_progress" && (
                                <DropdownMenuItem onClick={() => markReadyForPickup(p.id)}>
                                  <Package size={14} /> Dispense Remaining & Ready for Pickup
                                </DropdownMenuItem>
                              )}
                              {canWrite && p.dispense_stage === "ready_for_pickup" && (
                                <DropdownMenuItem onClick={() => markDispensed(p.id)}>
                                  <PackageCheck size={14} /> Mark Dispensed
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuItem onClick={() => router.push(`/portal/pharmacy/prescriptions/${p.id}`)}>
                                <History size={14} /> View Prescription
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => window.print()}>
                                <Printer size={14} /> Print
                              </DropdownMenuItem>
                            </DropdownMenuGroup>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    );
                  },
                },
              ]}
              data={filtered}
              getRowId={(p: Prescription) => String(p.id)}
              onRowClick={(p: Prescription) => setSelectedId(p.id)}
              rowClassName={(p: Prescription) => (p.id === selectedId ? "bg-brand-50" : "")}
              emptyMessage="Nothing in this column."
              pageSizeOptions={[10, 25, 50]}
              tableId="pharmacy-dispensing-queue"
            />
          </Card>
        </div>

        <div className="space-y-space-4">
          <Card className="p-space-4">
            <div className="mb-space-3 flex items-center justify-between">
              <p className="text-ink-900 text-[13.5px] font-bold">Prescription Details</p>
              {selected && <Badge tone={STAGE_TONES[selected.dispense_stage]}>{STAGE_LABELS[selected.dispense_stage]}</Badge>}
            </div>
            {!selected ? (
              <p className="text-hint py-space-6 text-center text-[12.5px]">Select a prescription to view its details.</p>
            ) : (
              <>
                <div className="space-y-space-1 text-[12.5px]">
                  <p><span className="text-ink-400">Prescription ID:</span> <span className="text-ink-900 font-mono font-medium">RX{selected.id}</span></p>
                  <p><span className="text-ink-400">Patient:</span> <span className="text-ink-900 font-medium">{selected.patient_name}</span></p>
                  {selected.doctor_name && <p><span className="text-ink-400">Doctor:</span> <span className="text-ink-900 font-medium">{selected.doctor_name}</span></p>}
                  <p><span className="text-ink-400">Date & Time:</span> <span className="text-ink-900 font-medium">{formatShortDateTime(selected.created_at)}</span></p>
                </div>

                <p className="text-ink-900 mt-space-4 mb-space-2 text-[12.5px] font-bold">Medicines ({selected.items.length})</p>
                <div className="space-y-space-2">
                  {selected.dispense_stage === "in_progress"
                    ? selected.items.map((item) => {
                        const remaining = item.quantity_prescribed - item.quantity_dispensed;
                        return (
                          <div key={item.id} className="border-line p-space-2 gap-space-2 flex items-center justify-between rounded-md border">
                            <div className="min-w-0">
                              <p className="text-ink-900 text-[12.5px] font-semibold">{item.medicine_name}</p>
                              <p className="text-hint text-[11px]">Prescribed {item.quantity_prescribed}, Dispensed {item.quantity_dispensed}</p>
                            </div>
                            {canWrite && remaining > 0 && (
                              <Input
                                type="number" min="1" max={remaining} step="1" placeholder={`Up to ${remaining}`}
                                value={dispenseQty[item.id] || ""}
                                onChange={(e) => setDispenseQty((q) => ({ ...q, [item.id]: e.target.value }))}
                                className="w-24 shrink-0"
                              />
                            )}
                          </div>
                        );
                      })
                    : selected.items.map((item) => (
                        <MedicineAvailabilityRow key={item.id} medicineId={item.medicine_id} name={item.medicine_name} qty={item.quantity_prescribed} />
                      ))}
                </div>

                <p className="text-ink-900 mt-space-4 mb-space-2 text-[12.5px] font-bold">Pharmacist Assignment</p>
                <select
                  value={selected.assigned_pharmacist_identity_id ?? ""}
                  disabled={!canWrite || assigning}
                  onChange={(e) => assignPharmacist(selected.id, e.target.value ? Number(e.target.value) : null)}
                  className="border-line bg-card px-space-3 text-ink-900 h-9 w-full rounded-md border text-[12.5px]"
                >
                  <option value="">Unassigned</option>
                  {staffOptions.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>

                <p className="text-ink-900 mt-space-4 mb-space-2 text-[12.5px] font-bold">Dispensing Workflow</p>
                <div className="gap-space-1 flex items-center">
                  {WORKFLOW_STEPS.map((step, i) => {
                    const stepIndex = WORKFLOW_STEPS.findIndex((s) => s.key === selected.dispense_stage);
                    const done = i < stepIndex;
                    const active = i === stepIndex;
                    return (
                      <div key={step.key} className="flex flex-1 flex-col items-center">
                        <span
                          className={cn(
                            "flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold",
                            done ? "bg-success text-white" : active ? "bg-brand-600 text-white" : "bg-black/10 text-ink-400",
                          )}
                        >
                          {done ? <CheckCircle2 size={14} /> : i + 1}
                        </span>
                        <span className="text-hint mt-1 text-center text-[9.5px] leading-tight">{step.label}</span>
                      </div>
                    );
                  })}
                </div>

                {selected.dispense_stage === "dispensed" ? (
                  <p className="text-success mt-space-4 gap-space-2 flex items-center text-[12.5px] font-semibold">
                    <CheckCircle2 size={15} /> Fully dispensed — nothing left to do here.
                  </p>
                ) : (
                  canWrite && (
                    <div className="mt-space-4 space-y-space-2">
                      {selected.dispense_stage === "queued" && (
                        <Button disabled={starting} onClick={() => startDispensing(selected.id)} className="w-full">
                          {starting ? "Starting…" : "Start Dispensing"}
                        </Button>
                      )}
                      {selected.dispense_stage === "in_progress" && (
                        <>
                          <Button disabled={dispensing} onClick={handleDispenseMedicine} className="w-full">
                            {dispensing ? "Dispensing…" : "Dispense Medicine"}
                          </Button>
                          <Button
                            variant="secondary"
                            disabled={markingReady}
                            onClick={() => markReadyForPickup(selected.id)}
                            className="w-full"
                          >
                            {markingReady ? "Marking ready…" : "Ready for Pickup"}
                          </Button>
                        </>
                      )}
                      {selected.dispense_stage === "ready_for_pickup" && (
                        <Button disabled={markingDispensed} onClick={() => markDispensed(selected.id)} className="w-full">
                          {markingDispensed ? "Marking dispensed…" : "Mark Dispensed"}
                        </Button>
                      )}
                    </div>
                  )
                )}
              </>
            )}
          </Card>

          <QuickActions
            title="Additional Actions"
            columns={2}
            actions={[
              { label: "Print Label", icon: Printer, disabled: true, title: "Coming soon" },
              { label: "Print Invoice", icon: Printer, href: selected?.id ? `/portal/pharmacy-billing` : undefined, disabled: !selected },
              { label: "Add Note", icon: StickyNote, disabled: true, title: "Coming soon" },
              { label: "View History", icon: History, href: "/portal/pharmacy/prescriptions" },
            ]}
          />
        </div>
      </div>
    </PortalShell>
  );
}

function MedicineAvailabilityRow({ medicineId, name, qty }: { medicineId: number; name: string; qty: number }) {
  const { data: medicine } = useQuery({
    queryKey: ["portal-pharmacy-medicine-availability", medicineId],
    queryFn: () => fetchMedicine(medicineId),
  });
  const inStock = medicine ? medicine.quantity_on_hand >= qty : null;
  return (
    <div className="border-line p-space-2 flex items-center justify-between rounded-md border">
      <div>
        <p className="text-ink-900 text-[12.5px] font-semibold">{name}</p>
        <p className="text-hint text-[11px]">Qty {qty}</p>
      </div>
      {inStock === null ? (
        <span className="text-hint text-[11px]">Checking…</span>
      ) : inStock ? (
        <Badge tone="success">In Stock ({medicine?.quantity_on_hand})</Badge>
      ) : (
        <Badge tone="clay">Low Stock ({medicine?.quantity_on_hand})</Badge>
      )}
    </div>
  );
}
