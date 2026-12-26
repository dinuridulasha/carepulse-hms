/**
 * Formats a doctor record or name string for display without duplicating "Dr.".
 */
export function formatDoctorName(doctorOrName) {
  if (!doctorOrName) return 'Unknown Doctor';
  const raw =
    typeof doctorOrName === 'string'
      ? doctorOrName
      : doctorOrName.full_name ||
        doctorOrName.display_name ||
        doctorOrName.doctor_name ||
        doctorOrName.username ||
        '';

  const trimmed = String(raw).trim();
  if (!trimmed) return 'Unknown Doctor';
  return /^dr\.?\s/i.test(trimmed) ? trimmed : `Dr. ${trimmed}`;
}

/**
 * Formats a numeric amount in Sri Lankan Rupees (e.g. "Rs. 2,500.00").
 */
export function formatCurrency(amount) {
  const numeric = Number(amount || 0);
  const formatted = Number.isFinite(numeric)
    ? numeric.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    : '0.00';
  return `Rs. ${formatted}`;
}
