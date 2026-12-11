import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  deleteGuestbookMessage,
  fetchGuestbook,
  fetchOwnerGuestbook,
  moderateGuestbookMessage,
  submitGuestbookMessage,
  updateGuestbookMessage,
} from './mockData.ts';

const guestbookKey = (invitationId: string) => ['guestbook', invitationId] as const;
const ownerGuestbookKey = (invitationId: string) => ['guestbook-owner', invitationId] as const;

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

export const useOwnerGuestbook = (invitationId: string) =>
  useQuery({
    queryKey: ownerGuestbookKey(invitationId),
    queryFn: () => fetchOwnerGuestbook(invitationId),
  });

export type ModerationAction = 'approve' | 'hide';

/**
 * Owner moderation. A change is refreshed in both the Owner list and the Guest view, so the Guest
 * sees the result of approving or hiding a message.
 */
export const useModerateGuestbook = (invitationId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, action, fail }: { id: string; action: ModerationAction; fail?: boolean }) =>
      moderateGuestbookMessage(invitationId, id, action, { fail: fail ?? false }),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ownerGuestbookKey(invitationId) }),
        queryClient.invalidateQueries({ queryKey: guestbookKey(invitationId) }),
      ]),
  });
};
