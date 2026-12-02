"use client";

import { PharmacySettingsTileGrid } from "@/components/portal/PharmacySettingsTiles";

/** /portal/settings' own "Pharmacy" tab -- the same tile grid
 * /portal/pharmacy/settings (reached from the Pharmacy sidebar) shows, so
 * pharmacy configuration is reachable from either place without the two
 * drifting apart (PharmacySettingsTileGrid is the single shared source). */
export function PharmacySettingsTab() {
  return <PharmacySettingsTileGrid />;
}
