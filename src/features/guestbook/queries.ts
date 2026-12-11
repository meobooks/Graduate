import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  deleteGuestbookMessage,
  fetchGuestbook,
  submitGuestbookMessage,
  updateGuestbookMessage,
} from './mockData.ts';

const guestbookKey = (invitationId: string) => ['guestbook', invitationId] as const;

export const useGuestbook = (invitationId: string) =>
  useQuery({ queryKey: guestbookKey(invitationId), queryFn: () => fetchGuestbook(invitationId) });

export type GuestbookAction =
  | { type: 'create'; body: string }
  | { type: 'update'; id: string; body: string }
  | { type: 'delete'; id: string };

/** One mutation for all three actions, so its error state always belongs to the latest action. */
export const useSaveGuestbook = (invitationId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (action: GuestbookAction & { fail?: boolean }) => {
      const fail = action.fail ?? false;
      if (action.type === 'create')
        return submitGuestbookMessage(invitationId, action.body, { fail });
      if (action.type === 'update') {
        return updateGuestbookMessage(invitationId, action.id, action.body, { fail });
      }
      return deleteGuestbookMessage(invitationId, action.id, { fail });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: guestbookKey(invitationId) }),
  });
};
