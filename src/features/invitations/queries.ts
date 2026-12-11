import { useQuery } from '@tanstack/react-query';
import { fetchInvitations } from './mockData.ts';

export const useInvitations = () =>
  useQuery({ queryKey: ['invitations'], queryFn: fetchInvitations });

/** `data` is null when no invitation has this id. */
export const useInvitation = (id: string | undefined) =>
  useQuery({
    queryKey: ['invitations'],
    queryFn: fetchInvitations,
    select: (all) => all.find((invitation) => invitation.id === id) ?? null,
  });
