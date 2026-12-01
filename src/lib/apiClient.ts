// Shared axios plumbing for adminAuth.ts/staffAuth.ts -- both wrappers keep
// their original fetch-style `(path, init?: RequestInit)` signature (every
// existing caller across pages/components passes a RequestInit-shaped
// object), so this just repackages that into the axios request config
// shape rather than forcing every call site to be rewritten too.

// Most routes return {"error": "..."} on failure, but several
// validation-heavy ones (portal/routes/pharmacy.py's prescription create,
// portal/routes/doctors.py's _validate_doctor_fields(), others) return
// {"errors": [...]} instead -- a plain `data?.error` read misses that shape
// entirely and silently falls back to the generic "Something went wrong.",
// hiding the real, actionable validation message from the user (caught via
// a doctor-reassignment test: the backend's real response was "Doctor #1
// (Dr. Sanjay Gupta): phone is required." but the toast just said
// "Something went wrong."). Checked second, not first -- `error` is still
// the far more common shape. Lives here (not staffAuth.ts) so apiClient.ts
// itself (a lower-level module staffAuth.ts/adminAuth.ts both import from)
// can use it too without a circular import.
export function extractErrorMessage(data: unknown): string | undefined {
  if (!data || typeof data !== "object") return undefined;
  const d = data as { error?: unknown; errors?: unknown };
  if (typeof d.error === "string" && d.error) return d.error;
  if (Array.isArray(d.errors) && d.errors.length > 0) return d.errors.join(" ");
  return undefined;
}

/** A failed request made with `responseType: "blob"` (adminFetchBlob/
 * staffFetchBlob) still comes back as a Blob even when the body is really
 * JSON -- axios doesn't know to parse it differently just because the
 * status was an error. Reads it as text and parses out the backend's real
 * `{error}`/`{errors}` message instead of surfacing "[object Blob]" to the user. */
export async function blobErrorToMessage(blob: Blob): Promise<string> {
  try {
    const text = await blob.text();
    const data = JSON.parse(text);
    return extractErrorMessage(data) || "Something went wrong.";
  } catch {
    return "Something went wrong.";
  }
}

export function requestInitToAxiosConfig(init?: RequestInit): {
  method: string;
  headers: Record<string, string>;
  data: unknown;
} {
  return {
    method: (init?.method as string) || "GET",
    headers: (init?.headers as Record<string, string>) || {},
    // init.body is already a JSON string (every caller does
    // JSON.stringify(payload) + sets Content-Type itself) -- passed through
    // unchanged so axios sends the exact same bytes fetch() did, not
    // re-serialized.
    data: init?.body,
  };
}
