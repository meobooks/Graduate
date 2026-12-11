import type { Invitation, InvitationStatus } from './schema.ts';

export const statusFilters = ['all', 'draft', 'published', 'keepsake', 'closed'] as const;
export type StatusFilter = (typeof statusFilters)[number];

export const isStatusFilter = (value: string | null): value is StatusFilter =>
  statusFilters.includes(value as StatusFilter);

/** Lowercase, without diacritics, so "tot nghiep" matches "Tốt nghiệp". */
export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

export function filterInvitations(
  invitations: readonly Invitation[],
  { query, status }: { query: string; status: StatusFilter },
): Invitation[] {
  const needle = normalizeText(query);
  return invitations.filter(
    (invitation) =>
      (status === 'all' || invitation.status === status) &&
      (needle === '' || normalizeText(invitation.title).includes(needle)),
  );
}

export function countByStatus(
  invitations: readonly Invitation[],
): Record<InvitationStatus | 'all', number> {
  const counts: Record<InvitationStatus | 'all', number> = {
    all: invitations.length,
    draft: 0,
    published: 0,
    keepsake: 0,
    closed: 0,
  };
  for (const invitation of invitations) counts[invitation.status] += 1;
  return counts;
}

/** Most recently updated first. Dates are ISO YYYY-MM-DD, so string order is date order. */
export function recentInvitations(invitations: readonly Invitation[], limit: number): Invitation[] {
  return [...invitations]
    .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0))
    .slice(0, limit);
}
