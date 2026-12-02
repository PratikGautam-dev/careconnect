"use client";

import { useParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, Pill } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { SkeletonCard } from "@/components/ui/Skeleton";
import { PortalShell } from "@/components/portal/PortalShell";
import { usePortalGuard } from "@/components/portal/usePortalGuard";
import { formatShortDateTime } from "@/lib/formatDate";
import { usePermission } from "@/lib/staffAuth";
import { fetchPrescription, usePharmacyPrescriptions } from "@/hooks/usePharmacyPrescriptions";
import { PRESCRIPTION_STATUS_LABELS, PRESCRIPTION_STATUS_TONES } from "../_components/prescriptions-columns";

export default function PrescriptionDetailPage() {
  const params = useParams<{ id: string }>();
  const { hospital, ready } = usePortalGuard();
  const canWrite = usePermission("pharmacy", "write");
  const { cancelPrescription, signPrescription, signing } = usePharmacyPrescriptions(false);
  const queryClient = useQueryClient();
  const queryKey = ["portal-pharmacy-prescription", params.id];
  const { data: prescription, isLoading: loading } = useQuery({
    queryKey,
    enabled: ready,
    retry: false,
    queryFn: () => fetchPrescription(Number(params.id)),
  });

  function load() {
    queryClient.invalidateQueries({ queryKey });
  }

  if (!hospital) return null;

  // Read-only history view -- the actual stock-deducting dispense action
  // (quantity per item) lives on /portal/pharmacy/dispensing now, the only
  // place that also tracks dispense_stage (Queued/Dispensing/Ready for
  // Pickup/Dispensed). This page used to duplicate that quantity-entry
  // form with no dispense_stage awareness at all, so "Start Dispensing"
  // landing here looked like the whole point of the Dispensing page's own
  // workflow panel, when dispensing from here never actually advanced it.
  const active = prescription && (prescription.status === "pending" || prescription.status === "in_progress");
  const cancellable = prescription && (prescription.status === "draft" || active);

  return (
    <PortalShell hospital={hospital} active="pharmacy-prescriptions">
      <PageHeader
        title={prescription ? `Prescription for ${prescription.patient_name}` : "Prescription"}
        actions={
          <Button href="/portal/pharmacy/prescriptions" variant="ghost">
            <ChevronLeft size={15} /> Back to Prescriptions
          </Button>
        }
      />
      {loading && (
        <div className="space-y-3">
          <SkeletonCard lines={4} />
          <SkeletonCard lines={3} />
        </div>
      )}
      {!loading && !prescription && <p className="text-hint text-[13px]">No such prescription.</p>}
      {prescription && (
        <div className="space-y-space-4">
          <Card className="p-space-5">
            <div className="gap-space-4 grid grid-cols-2 sm:grid-cols-4">
              <div>
                <p className="text-hint text-[11.5px]">Patient</p>
                <p className="text-ink-900 font-semibold">{prescription.patient_name}</p>
              </div>
              <div>
                <p className="text-hint text-[11.5px]">Ward/OPD</p>
                <p className="text-ink-900 font-semibold">{prescription.ward_or_opd || "—"}</p>
              </div>
              <div>
                <p className="text-hint text-[11.5px]">Created</p>
                <p className="text-ink-900 font-semibold">{formatShortDateTime(prescription.created_at)}</p>
              </div>
              <div>
                <p className="text-hint text-[11.5px]">Status</p>
                <Badge tone={PRESCRIPTION_STATUS_TONES[prescription.status]}>{PRESCRIPTION_STATUS_LABELS[prescription.status]}</Badge>
              </div>
            </div>
          </Card>

          <Card className="p-space-5">
            <p className="text-ink-900 mb-space-3 text-[15px] font-semibold">Items</p>
            <div className="space-y-space-3">
              {prescription.items.map((item) => (
                <div key={item.id} className="border-line p-space-3 gap-space-3 flex items-center justify-between rounded-md border">
                  <div>
                    <p className="text-ink-900 font-semibold">{item.medicine_name}</p>
                    <p className="text-hint text-[12px]">
                      {[item.dosage, item.frequency, item.duration].filter(Boolean).join(" · ") || "No dosage notes"}
                      {item.dosage_instructions ? ` · ${item.dosage_instructions}` : ""}
                      {` · Prescribed ${item.quantity_prescribed}, Dispensed ${item.quantity_dispensed}`}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            {prescription.general_advice && (
              <p className="text-hint mt-space-4 text-[12.5px]">
                <span className="text-ink-700 font-semibold">General advice:</span> {prescription.general_advice}
              </p>
            )}
            {prescription.follow_up_date && (
              <p className="text-hint mt-space-1 text-[12.5px]">
                <span className="text-ink-700 font-semibold">Follow-up:</span> {formatShortDateTime(prescription.follow_up_date)}
              </p>
            )}
            {canWrite && (prescription.status === "draft" || active || cancellable) && (
              <div className="gap-space-2 mt-space-4 flex">
                {prescription.status === "draft" && (
                  <Button
                    disabled={signing}
                    onClick={async () => {
                      await signPrescription(prescription.id);
                      load();
                    }}
                  >
                    {signing ? "Sending…" : "Sign & Send to Pharmacy"}
                  </Button>
                )}
                {active && (
                  <Button href={`/portal/pharmacy/dispensing?id=${prescription.id}`}>
                    <Pill size={14} /> Go to Dispensing
                  </Button>
                )}
                {cancellable && (
                  <Button
                    variant="secondary"
                    onClick={async () => {
                      try {
                        await cancelPrescription(prescription.id);
                        load();
                      } catch {
                        // Error toast already shown by the mutation's onError.
                      }
                    }}
                  >
                    Cancel Prescription
                  </Button>
                )}
              </div>
            )}
          </Card>
        </div>
      )}
    </PortalShell>
  );
}
