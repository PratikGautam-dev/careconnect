"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Trash2, Users, UserPlus, UserRound, UserRoundCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DataTable } from "@/components/ui/DataTable";
import { FilterSelect } from "@/components/ui/FilterSelect";
import { PageHeader } from "@/components/ui/PageHeader";
import { PermissionGate } from "@/components/portal/PermissionGate";
import { PortalShell } from "@/components/portal/PortalShell";
import { StatTile } from "@/components/portal/StatTile";
import { StatTileGrid } from "@/components/portal/StatTileGrid";
import { CursorPaginationControls } from "@/components/portal/CursorPaginationControls";
import { usePortalGuard } from "@/components/portal/usePortalGuard";
import { NewBookingDialog } from "@/components/portal/NewBookingDialog";
import { formatHeaderDate } from "@/lib/formatDate";
import { useDepartments } from "@/hooks/useDepartments";
import { EMPTY_PATIENTS_FILTERS, usePatients, type Patient } from "@/hooks/usePatients";
import { GENDER_LABELS, STATUS_LABELS, createPatientColumns } from "./_components/patients-columns";

const PATIENT_STATUS_OPTIONS = Object.entries(STATUS_LABELS).map(([value, label]) => ({
  value,
  label,
}));
const GENDER_OPTIONS = Object.entries(GENDER_LABELS).map(([value, label]) => ({ value, label }));

export default function PortalPatientsPage() {
  const router = useRouter();
  const { hospital, ready } = usePortalGuard();
  const departments = useDepartments(ready);
  const [patientsFilters, setPatientsFilters] = useState(EMPTY_PATIENTS_FILTERS);
  const [patientsPageSize, setPatientsPageSize] = useState(25);
  const {
    patients,
    error,
    load,
    hasNext,
    hasPrev,
    pageNumber,
    goNext,
    goPrev,
    selected,
    toggleSelected,
    toggleSelectAll,
    selectedPatients,
    allSelected,
    pendingDelete,
    setPendingDelete,
    deleting,
    runDelete,
    stats,
  } = usePatients(ready, patientsFilters, patientsPageSize);

  const [bookingOpen, setBookingOpen] = useState(false);

  // Rows navigate straight to the patient's own detail page now (below) --
  // nothing selects a row in place anymore, so this just prefills a New
  // Booking dialog with whichever patient happens to be first on the
  // current page (same fallback this already had before row-click
  // navigation existed).
  const selectedPatient: Patient | null = (patients ?? [])[0] || null;

  const columns = useMemo(
    () =>
      createPatientColumns({
        selected,
        toggleSelected,
        toggleSelectAll,
        allSelected,
        onDelete: (p: Patient) => setPendingDelete([p]),
      }),
    [selected, toggleSelected, toggleSelectAll, allSelected, setPendingDelete],
  );

  const today = new Date();

  return (
    <PortalShell hospital={hospital} active="patients">
      <PageHeader title="Patients" description={formatHeaderDate(today)} />
      {error && <p className="mb-space-4 text-error text-[13px]">{error}</p>}

      <StatTileGrid cols={4} className="mb-space-4">
        <StatTile label="Total Patients" value={stats.total} icon={Users} />
        <StatTile label="New Registrations" value={stats.newRegistrations} icon={UserPlus} />
        <StatTile label="Active Patients" value={stats.active} icon={UserRoundCheck} />
        <StatTile label="Follow-up Due" value={null} icon={UserRound} tint="clay" />
      </StatTileGrid>

      <Card className="p-space-4">
        <div className="mb-space-3 gap-space-3 flex flex-wrap items-center justify-between">
          <div>
            <h3 className="text-label text-ink-900 font-bold">Patient Management</h3>
            <p className="text-ink-400 text-[12px]">View and manage all patients</p>
          </div>
          <div className="gap-space-2 flex items-center">
            {selectedPatients.length > 0 && (
              <PermissionGate page="patients" action="delete">
                <Button
                  variant="secondary"
                  size="md"
                  className="border-error/30 text-error hover:border-error hover:bg-error/10"
                  onClick={() => setPendingDelete(selectedPatients)}
                >
                  <Trash2 size={15} />
                  Delete selected ({selectedPatients.length})
                </Button>
              </PermissionGate>
            )}
          </div>
        </div>

        <div className="mb-space-3 gap-space-2 flex w-full flex-wrap items-center">
          <div className="relative min-w-50 flex-1">
            <Search
              size={14}
              className="left-space-2 text-ink-400 absolute top-1/2 -translate-y-1/2"
            />
            <input
              type="text"
              placeholder="Search by name, patient ID, phone or email…"
              value={patientsFilters.search}
              onChange={(e) => setPatientsFilters((f) => ({ ...f, search: e.target.value }))}
              className="border-line bg-card pr-space-2 pl-space-7 text-ink-900 focus:border-brand-400 h-9 w-full rounded-md border text-[12.5px] outline-none"
            />
          </div>
          <FilterSelect
            value={patientsFilters.department_name || "all"}
            onChange={(v) =>
              setPatientsFilters((f) => ({ ...f, department_name: v === "all" ? "" : v }))
            }
            allLabel="All Departments"
            options={(departments ?? []).map((d) => ({ value: d.name, label: d.name }))}
          />
          <FilterSelect
            value={patientsFilters.status || "all"}
            onChange={(v) => setPatientsFilters((f) => ({ ...f, status: v === "all" ? "" : v }))}
            allLabel="All Status"
            options={PATIENT_STATUS_OPTIONS}
          />
          <FilterSelect
            value={patientsFilters.gender || "all"}
            onChange={(v) => setPatientsFilters((f) => ({ ...f, gender: v === "all" ? "" : v }))}
            allLabel="All Genders"
            options={GENDER_OPTIONS}
          />
        </div>

        <div className="gap-space-4 grid grid-cols-1 items-start xl:grid-cols-1">
          <div className="xl:col-span-2">
            <DataTable
              columns={columns}
              data={patients ?? []}
              getRowId={(p) => String(p.id)}
              onRowClick={(p) => router.push(`/portal/patients/${p.id}`)}
              // rowClassName={(p) => (p.id === selectedPatient?.id ? "bg-brand-50" : "")}
              // enableColumnVisibility
              tableId="patients"
              pageSize={patientsPageSize}
              loading={!patients}
              emptyMessage={
                patients && patients.length > 0 ? (
                  "No patients match your filters."
                ) : (
                  <div className="py-space-2 text-center">
                    <UserRound size={28} className="mb-space-2 text-ink-300 mx-auto" />
                    <p className="text-ink-400 text-[13px]">
                      {patientsFilters.search
                        ? "No patients match that search."
                        : "No patients yet — they appear here after a first booking."}
                    </p>
                  </div>
                )
              }
            />
            <CursorPaginationControls
              pageNumber={pageNumber}
              hasNext={hasNext}
              hasPrev={hasPrev}
              goNext={goNext}
              goPrev={goPrev}
              pageSize={patientsPageSize}
              onPageSizeChange={setPatientsPageSize}
            />
          </div>
          {/* <div>
              <PatientDetailPanel
                patient={selectedPatient}
                index={Math.max(selectedIndex, 0)}
                onBookAppointment={() => setBookingOpen(true)}
              />
            </div> */}
        </div>
      </Card>

      <ConfirmDialog
        open={pendingDelete !== null}
        title={
          pendingDelete && pendingDelete.length > 1
            ? `Delete ${pendingDelete.length} patients?`
            : "Delete patient?"
        }
        message={
          pendingDelete
            ? `This will permanently delete ${
                pendingDelete.length > 1
                  ? `${pendingDelete.length} patient records`
                  : pendingDelete[0].name || pendingDelete[0].phone
              }. They will no longer appear anywhere or be able to book, and upcoming appointments are cancelled (refunded if paid). Past appointments, billing and medical records are kept. This action is irreversible.`
            : ""
        }
        confirmLabel="Delete"
        destructive
        busy={deleting}
        onConfirm={() => pendingDelete && runDelete(pendingDelete)}
        onCancel={() => setPendingDelete(null)}
      />

      <NewBookingDialog
        open={bookingOpen}
        onOpenChange={setBookingOpen}
        onBooked={() => load()}
        initialPatientName={selectedPatient?.name ?? undefined}
        initialPatientPhone={selectedPatient?.phone ?? undefined}
      />
    </PortalShell>
  );
}
