import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createGuest, fetchGuests } from './mockData.ts';

const guestsKey = (invitationId: string) => ['guests', invitationId] as const;

export const useGuests = (invitationId: string) =>
  useQuery({ queryKey: guestsKey(invitationId), queryFn: () => fetchGuests(invitationId) });

export const useCreateGuest = (invitationId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ name, password, fail }: { name: string; password: string; fail?: boolean }) =>
      createGuest(invitationId, name, password, { fail: fail ?? false }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: guestsKey(invitationId) }),
  });
};
