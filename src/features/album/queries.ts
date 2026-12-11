import { useQuery } from '@tanstack/react-query';
import { fetchAlbum } from './mockData.ts';

export const useAlbum = (invitationId: string) =>
  useQuery({ queryKey: ['album', invitationId], queryFn: () => fetchAlbum(invitationId) });
