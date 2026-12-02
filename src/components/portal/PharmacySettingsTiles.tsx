"use client";

import { Bell, Boxes, ChevronRight, Pill, Store, Tag } from "lucide-react";
import Link from "next/link";
import { Card } from "@/components/ui/Card";

export type PharmacySettingsTile = { href: string; icon: typeof Store; title: string; description: string };

// Shared between /portal/pharmacy/settings (its own standalone hub, reached
// from the Pharmacy sidebar) and /portal/settings' own "Pharmacy" tab (same
// content, reached from the main Settings page instead) -- kept in one
// place so the two never drift apart. "Users & Roles" (a shortcut to the
// global /portal/settings/roles page, not pharmacy-specific at all) is
// deliberately NOT here -- it's redundant once you're already inside
// Settings somewhere.
export const PHARMACY_SETTINGS_TILES: PharmacySettingsTile[] = [
  { href: "/portal/pharmacy/inventory", icon: Pill, title: "Medicine Master", description: "Add, update, and manage medicines, brands, compositions, and related details." },
  { href: "/portal/pharmacy/settings/profile", icon: Store, title: "Pharmacy Profile", description: "Manage pharmacy details, branch info, contact, and operational timings." },
  { href: "/portal/pharmacy/settings/categories", icon: Tag, title: "Categories", description: "Create and manage medicine categories (e.g., Tablets, Capsules, Injections, etc.)." },
  { href: "/portal/pharmacy/settings/units", icon: Boxes, title: "Units & Dosage", description: "Configure units, dosage forms, strengths, and pack sizes (e.g., mg, ml, strip, vial)." },
  { href: "/portal/pharmacy/settings/alerts", icon: Bell, title: "Alerts & Thresholds", description: "Set low-stock alerts, expiry thresholds, and other critical notifications." },
];

export function PharmacySettingsTileGrid({ tiles = PHARMACY_SETTINGS_TILES }: { tiles?: PharmacySettingsTile[] }) {
  return (
    <div className="gap-space-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
      {tiles.map((tile) => (
        <Link key={tile.href} href={tile.href}>
          <Card className="p-space-4 hover:border-brand-300 h-full transition-colors duration-150">
            <div className="mb-space-3 flex items-start justify-between">
              <span className="bg-brand-50 text-brand-600 flex h-10 w-10 items-center justify-center rounded-lg">
                <tile.icon size={20} />
              </span>
              <ChevronRight size={16} className="text-ink-400 mt-space-2" />
            </div>
            <p className="text-ink-900 mb-space-1 text-[14px] font-bold">{tile.title}</p>
            <p className="text-hint text-[12px]">{tile.description}</p>
          </Card>
        </Link>
      ))}
    </div>
  );
}
