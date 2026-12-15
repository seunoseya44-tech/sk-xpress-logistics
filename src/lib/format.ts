function group(n: number): string {
  return Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** 50000 -> "₦50,000" */
export function naira(amount: number | string | null | undefined): string {
  const n = Number(amount ?? 0);
  return `${n < 0 ? '-' : ''}₦${group(Math.abs(n))}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-12-15" -> "15 Dec 2026" */
export function shortDate(value: string | Date | null | undefined): string {
  if (!value) return '';
  const d = typeof value === 'string' ? new Date(value.length === 10 ? `${value}T00:00:00` : value) : value;
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** "15 Dec, 4:31 PM" */
export function dateTime(value: string | null | undefined): string {
  if (!value) return '';
  const d = new Date(value);
  const h = d.getHours();
  const m = d.getMinutes().toString().padStart(2, '0');
  return `${d.getDate()} ${MONTHS[d.getMonth()]}, ${h % 12 || 12}:${m} ${h < 12 ? 'AM' : 'PM'}`;
}

export function isOverdue(dueDate: string, status: string): boolean {
  if (status === 'paid' || status === 'waived') return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return new Date(`${dueDate}T00:00:00`) < today;
}
