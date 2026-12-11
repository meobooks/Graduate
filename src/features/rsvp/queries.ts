import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchRsvp, submitRsvp } from './mockData.ts';
import type { RsvpChoice, RsvpResponse } from './schema.ts';

const rsvpKey = (invitationId: string) => ['rsvp', invitationId] as const;

export const useRsvp = (invitationId: string) =>
  useQuery({ queryKey: rsvpKey(invitationId), queryFn: () => fetchRsvp(invitationId) });

export const useSubmitRsvp = (invitationId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ choice, fail }: { choice: RsvpChoice; fail?: boolean }) =>
      submitRsvp(invitationId, choice, { fail }),
    onSuccess: (saved: RsvpResponse) => {
      queryClient.setQueryData(rsvpKey(invitationId), saved);
    },
  });
};
