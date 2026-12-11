import { Link, useParams } from 'react-router';
import { AlbumViewer } from '../../features/album/AlbumViewer.tsx';
import { useAlbum } from '../../features/album/queries.ts';
import { useInvitation } from '../../features/invitations/queries.ts';
import { Card } from '../../shared/components/Card.tsx';
import { LoadError, Loading } from '../../shared/components/PageState.tsx';
import { guestViewFor } from '../access.ts';

export function GuestAlbumPage() {
  const { invitationRef } = useParams();
  const invitation = useInvitation(invitationRef);
  const album = useAlbum(invitationRef ?? '');

  if (invitation.isPending || album.isPending) return <Loading />;
  if (invitation.isError || album.isError) return <LoadError />;
  if (!invitation.data) {
    return (
      <h1 className="font-display text-center text-2xl font-bold">Không tìm thấy thiệp mời</h1>
    );
  }

  const view = guestViewFor(invitation.data.status);
  const back = (
    <p className="text-center">
      <Link to=".." relative="path" className="font-semibold text-accent underline">
        Quay lại thiệp mời
      </Link>
    </p>
  );

  if (!view.canAlbum) {
    return (
      <>
        <Card className="text-center text-muted">
          <p role="note">{view.albumNotice}</p>
        </Card>
        {back}
      </>
    );
  }

  if (!album.data) {
    return (
      <>
        <Card className="text-center text-muted">
          <p>Thiệp mời này chưa có Album.</p>
        </Card>
        {back}
      </>
    );
  }

  if (album.data.media.length === 0) {
    return (
      <>
        <Card className="text-center text-muted">
          <p>Album chưa có ảnh hoặc video.</p>
        </Card>
        {back}
      </>
    );
  }

  return (
    <>
      <AlbumViewer album={album.data} />
      {back}
    </>
  );
}
