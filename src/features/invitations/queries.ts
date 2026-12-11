import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addDraftInvitation, fetchInvitations, fetchNotifications } from './mockData.ts';

// One shared cache key for the mock list, so a created Draft appears everywhere.
const INVITATIONS_KEY = ['invitations'] as const;

export const useInvitations = () =>
  useQuery({ queryKey: INVITATIONS_KEY, queryFn: fetchInvitations });

/** `data` is null when no invitation has this id. */
export const useInvitation = (id: string | undefined) =>
  useQuery({
    queryKey: INVITATIONS_KEY,
    queryFn: fetchInvitations,
    select: (all) => all.find((invitation) => invitation.id === id) ?? null,
  });

export const useNotifications = () =>
  useQuery({ queryKey: ['notifications'], queryFn: fetchNotifications });

/** Adds a mock Draft to the in-memory list. Nothing is sent to a server. */
export const useCreateInvitation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => addDraftInvitation(),
    // Refetch from the store so every view shows the created draft.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: INVITATIONS_KEY }),
  });
};
