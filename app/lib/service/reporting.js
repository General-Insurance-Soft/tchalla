import { baseServerUrl } from "./setup";
import { getToken } from "../utils/util";

async function reportingRequest(url, options = {}) {
  const token = getToken("access");
  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(body || `Reporting request failed (${response.status})`);
  }

  return response.json();
}

export function fetchDashboardReport(from, to) {
  const params = new URLSearchParams();
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  const suffix = params.size ? `?${params.toString()}` : "";
  return reportingRequest(`${baseServerUrl}/api/v1/reporting/dashboard${suffix}`);
}

export function fetchStandardReport(report, from, to) {
  const params = new URLSearchParams({ report });
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  return reportingRequest(`${baseServerUrl}/api/v1/reporting/standard?${params.toString()}`);
}

export function fetchAdhocReport(definition) {
  return reportingRequest(`${baseServerUrl}/api/v1/reporting/adhoc`, {
    method: "POST",
    body: JSON.stringify(definition),
  });
}

export function exportRowsCsv(rows, filename) {
  if (!rows.length) return;

  const columns = Object.keys(rows[0]);
  const escape = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
  const csv = [
    columns.map(escape).join(","),
    ...rows.map((row) => columns.map((column) => escape(row[column])).join(",")),
  ].join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
