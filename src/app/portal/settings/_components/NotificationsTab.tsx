"use client";

import { useState } from "react";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Input";
import { usePortalSettings } from "@/hooks/usePortalSettings";
import { validateReminderOffsetsHours } from "@/lib/validation/reminderOffsets";
import { ReminderOffsetsField } from "./ReminderOffsetsField";
import { SectionHeader, ToggleRow } from "./settings-ui";

/** Notifications tab -- one card, "Notification Preferences". Appointment
 * Reminders and Lab Report Notifications are both real, wired to
 * usePortalSettings' reminders_enabled/reminder_offsets_hours/
 * reminder_message_template and lab_report_notifications_enabled/
 * lab_report_message_template respectively -- same on/off-switch +
 * editable-{{placeholder}}-message shape for both. System Announcements/
 * Marketing Communications below are commented out (not deleted) -- both
 * were frontend-only mock toggles with no real backend wiring, and the
 * mock state that used to back them (along with this card's own "Reset to
 * Default" button) was removed once Lab Report Notifications became real,
 * since nothing live referenced it anymore.
 *
 * There used to be a second card here, "Message Templates & Content"
 * (the Welcome message field) -- moved to General Settings' "Hospital
 * Information" card instead, since it's hospital-identity content, not a
 * notification setting (confirmed with the user). "Closing / thank-you
 * message" moved to General Settings' "Allow Online Appointments" toggle
 * even earlier, since closing_message_text is now the "online booking
 * closed" notice rather than a generic post-booking append -- so this tab
 * no longer owns any message-content fields at all. */
export function NotificationsTab() {
  // `true` here (not a `ready` prop) is safe: this tab only ever mounts once
  // PortalSettingsPage's own usePortalGuard is already ready.
  const { settings, setSettings, saving, saved, error, handleSave } = usePortalSettings(true);
  const [offsetsError, setOffsetsError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    const invalid = settings?.reminders_enabled
      ? validateReminderOffsetsHours(settings.reminder_offsets_hours)
      : null;
    if (invalid) {
      e.preventDefault();
      setOffsetsError(invalid);
      return;
    }
    setOffsetsError(null);
    handleSave(e);
  }

  return (
    <form onSubmit={handleSubmit} className="gap-space-4 flex flex-col">
      <Card className="p-space-4">
        <SectionHeader
          icon={Bell}
          tint="clay"
          title="Notification Preferences"
          subtitle="Choose how and when to send notifications"
        />
        <div className="divide-line divide-y">
          {settings && (
            <>
              <ToggleRow
                label="Appointment Reminders"
                subtitle="WhatsApp reminder before both new and follow-up appointments"
                checked={settings.reminders_enabled}
                onChange={() =>
                  setSettings({ ...settings, reminders_enabled: !settings.reminders_enabled })
                }
              />
              {settings.reminders_enabled && (
                <div className="py-space-3 gap-space-3 grid grid-cols-1 sm:grid-cols-2">
                  <ReminderOffsetsField
                    value={settings.reminder_offsets_hours}
                    error={offsetsError}
                    onChange={(next) => {
                      setOffsetsError(null);
                      setSettings({ ...settings, reminder_offsets_hours: next });
                    }}
                  />
                  <Field
                    label="Reminder message"
                    htmlFor="reminder_message_template"
                    hint="Leave blank to use the default wording"
                    className="sm:col-span-2"
                  >
                    <Textarea
                      id="reminder_message_template"
                      rows={3}
                      placeholder="Reminder: you have an appointment with {{doctor_name}}{{department}} on {{date}} at {{time}}. Message us here if you need to reschedule or cancel.{{video_link}}"
                      value={settings.reminder_message_template}
                      onChange={(e) =>
                        setSettings({ ...settings, reminder_message_template: e.target.value })
                      }
                    />
                    <p className="text-hint mt-space-1">
                      Placeholders:{" "}
                      {[
                        "{{patient_name}}",
                        "{{doctor_name}}",
                        "{{department}}",
                        "{{date}}",
                        "{{time}}",
                        "{{video_link}}",
                      ].map((token) => (
                        <code
                          key={token}
                          className="bg-black/4 text-ink-700 mr-space-1 rounded px-1 py-0.5 font-mono text-[11px]"
                        >
                          {token}
                        </code>
                      ))}
                    </p>
                  </Field>
                </div>
              )}
              <ToggleRow
                label="Lab Report Notifications"
                subtitle="WhatsApp message when a lab report is uploaded as ready"
                checked={settings.lab_report_notifications_enabled}
                onChange={() =>
                  setSettings({
                    ...settings,
                    lab_report_notifications_enabled: !settings.lab_report_notifications_enabled,
                  })
                }
              />
              {settings.lab_report_notifications_enabled && (
                <div className="py-space-3">
                  <Field
                    label="Lab report message"
                    htmlFor="lab_report_message_template"
                    hint="Leave blank to use the default wording"
                  >
                    <Textarea
                      id="lab_report_message_template"
                      rows={3}
                      placeholder="✅ Hi {{patient_name}}, your lab report{{test_name}} is ready. View it anytime under Reports & Prescriptions > View Lab Reports."
                      value={settings.lab_report_message_template}
                      onChange={(e) =>
                        setSettings({ ...settings, lab_report_message_template: e.target.value })
                      }
                    />
                    <p className="text-hint mt-space-1">
                      Placeholders:{" "}
                      {["{{patient_name}}", "{{test_name}}"].map((token) => (
                        <code
                          key={token}
                          className="bg-black/4 text-ink-700 mr-space-1 rounded px-1 py-0.5 font-mono text-[11px]"
                        >
                          {token}
                        </code>
                      ))}
                    </p>
                  </Field>
                </div>
              )}
            </>
          )}
          {/* System Announcements / Marketing Communications -- commented
          out (not deleted) at the user's request; both were purely
          frontend-only mock toggles with no real backend wiring. If
          re-enabled, they'll need their own real backend field (same shape
          as lab_report_notifications_enabled above) -- the mock state that
          used to back them was removed as dead code once nothing live
          referenced it anymore. */}
          {/* <ToggleRow
            label="System Announcements"
            subtitle="Important updates and maintenance"
            checked={...}
            onChange={() => ...}
          />
          <ToggleRow
            label="Marketing Communications"
            subtitle="Send health tips and newsletters"
            checked={false}
            onChange={() => {}}
            disabled
          /> */}
        </div>
      </Card>

      <div className="gap-space-2 flex flex-wrap items-center justify-end">
        {error && <p className="text-error mr-auto text-[12.5px] font-medium">{error}</p>}
        {saved && !error && (
          <p className="text-success mr-auto text-[12.5px] font-medium">Saved.</p>
        )}
        <Button type="submit" disabled={saving || !settings}>
          {saving ? "Saving…" : "Save Changes"}
        </Button>
      </div>
    </form>
  );
}
