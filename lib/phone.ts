/** Show Indian numbers as "+91 98765 43210" instead of "919876543210". */
export function fmtPhone(phone?: string | null): string {
  if (!phone) return '';
  const d = String(phone).replace(/\D/g, '');
  const local = d.length === 12 && d.startsWith('91') ? d.slice(2) : d.length === 11 && d.startsWith('0') ? d.slice(1) : d;
  return local.length === 10 ? `+91 ${local.slice(0, 5)} ${local.slice(5)}` : String(phone);
}
