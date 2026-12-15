// Phone + password login without paying for SMS.
// Each phone number maps to an internal email alias that Supabase Auth uses
// behind the scenes. Must match normalizePhone() in
// supabase/functions/admin-create-user/index.ts.

const ALIAS_DOMAIN = 'phone.skxpress.com.ng';

/** "0803 123 4567" | "+2348031234567" -> "2348031234567" */
export function normalizePhone(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (digits.startsWith('234')) return digits;
  if (digits.startsWith('0')) return `234${digits.slice(1)}`;
  return `234${digits}`;
}

export function isValidNigerianPhone(input: string): boolean {
  return /^234[789][01]\d{8}$/.test(normalizePhone(input));
}

export function phoneToEmail(input: string): string {
  return `${normalizePhone(input)}@${ALIAS_DOMAIN}`;
}

/** "2348031234567" -> "0803 123 4567" */
export function displayPhone(normalized: string | null | undefined): string {
  if (!normalized) return '';
  const local = normalized.startsWith('234') ? `0${normalized.slice(3)}` : normalized;
  return local.replace(/^(\d{4})(\d{3})(\d{4})$/, '$1 $2 $3');
}
