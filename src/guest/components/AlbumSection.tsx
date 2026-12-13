import { AlbumViewer } from '../../features/album/AlbumViewer.tsx';
import { useAlbum } from '../../features/album/queries.ts';
import { LoadError, Loading } from '../../shared/components/PageState.tsx';

/** Loads the Album for an invitation and shows it only when there is media to show. */
export function AlbumSection({ invitationId }: { invitationId: string }) {
  const query = useAlbum(invitationId);
  if (query.isPending) return <Loading />;
  if (query.isError) return <LoadError />;
  if (!query.data || query.data.media.length === 0) return null;
  return <AlbumViewer album={query.data} />;
}
