"use client";

import { Boxes, Pill, Tag } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { PortalShell } from "@/components/portal/PortalShell";
import { PharmacySettingsTileGrid } from "@/components/portal/PharmacySettingsTiles";
import { StatTile } from "@/components/portal/StatTile";
import { StatTileGrid } from "@/components/portal/StatTileGrid";
import { usePortalGuard } from "@/components/portal/usePortalGuard";
import { usePermission } from "@/lib/staffAuth";
import { useMedicines } from "@/hooks/usePharmacyMedicines";
import { usePharmacyCategories, usePharmacyUnits } from "@/hooks/usePharmacySettings";

// Integrations (EMR/Billing/Finance toggles) and Print Settings (logo/
// footer/format) used to be tiles here -- removed, not just hidden: both
// saved values that nothing in the backend ever read (confirmed by
// grepping for every field behind them). "Print Prescription"/"Print
// Invoice" just call the browser's native window.print(), which never
// looked at print_format/print_show_logo/print_footer_text at all.
//
// "Users & Roles" (a shortcut to the global /portal/settings/roles page)
// is also gone from this grid -- the same tile set now lives on
// /portal/settings' own "Pharmacy" tab too (PharmacySettingsTileGrid is
// shared between both).
export default function PharmacySettingsPage() {
  const { hospital, ready } = usePortalGuard();
  const canView = usePermission("pharmacy", "view");
  const { medicines } = useMedicines(ready);
  const { categories } = usePharmacyCategories(ready);
  const { units } = usePharmacyUnits(ready);

  if (!hospital) return null;
  if (!canView) {
    return (
      <PortalShell hospital={hospital} active="pharmacy-settings">
        <p className="text-hint text-[13px]">You don&apos;t have access to this page.</p>
      </PortalShell>
    );
  }

  return (
    <PortalShell hospital={hospital} active="pharmacy-settings">
      <PageHeader title="Settings" description="Configure pharmacy operations, masters, billing, and alerts." />

      <StatTileGrid cols={3} className="mb-space-5">
        <StatTile label="Medicines Configured" value={medicines.length} icon={Pill} tint="brand" />
        <StatTile label="Categories" value={categories.length} icon={Tag} tint="clay" />
        <StatTile label="Units & Dosage Forms" value={units.length} icon={Boxes} tint="success" />
      </StatTileGrid>

      <PharmacySettingsTileGrid />
    </PortalShell>
  );
}
