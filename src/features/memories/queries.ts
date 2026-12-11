import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchMemories, submitMemories, withdrawSubmission } from './mockApi.ts';

const key = (invitationId: string) => ['memories', invitationId];

export const useMemories = (invitationId: string, enabled: boolean) =>
  useQuery({
    queryKey: key(invitationId),
    queryFn: () => fetchMemories(invitationId),
    enabled,
    retry: false,
  });

export function useSubmitMemories(invitationId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (fileCount: number) => submitMemories(invitationId, fileCount),
    onSuccess: () => client.invalidateQueries({ queryKey: key(invitationId) }),
  });
}

export function useWithdrawSubmission(invitationId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => withdrawSubmission(invitationId, id),
    onSuccess: () => client.invalidateQueries({ queryKey: key(invitationId) }),
  });
}
