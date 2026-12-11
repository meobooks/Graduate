import { Link, useParams } from 'react-router';
import { Countdown } from '../../features/countdown/Countdown.tsx';
import { useInvitation } from '../../features/invitations/queries.ts';
import { showsCountdown } from '../../features/invitations/schema.ts';
import { Card } from '../../shared/components/Card.tsx';
import { LoadError, Loading } from '../../shared/components/PageState.tsx';

export function GuestInvitationPage() {
  const { invitationRef } = useParams();
  const { data, isPending, isError } = useInvitation(invitationRef);

  if (isPending) return <Loading />;
  if (isError) return <LoadError />;
  if (!data) {
    return (
      <h1 className="font-display text-center text-title font-bold">Không tìm thấy thiệp mời</h1>
    );
  }

  return (
    <>
      <Card className="taped text-center">
        <p aria-hidden="true" className="text-3xl">
          🌸
        </p>
        <p className="text-sm tracking-widest text-muted uppercase">Trân trọng kính mời</p>
        <h1 className="font-display mt-2 text-title font-bold text-accent">{data.title}</h1>
      </Card>

      {showsCountdown(data.status) && (
        <Card>
          <Countdown eventDate={data.eventDate} timeZone={data.eventTimezone} />
        </Card>
      )}

      <Card className="taped text-center text-muted">
        Album, lời chúc và xác nhận tham dự sẽ xuất hiện ở đây.
      </Card>

      {data.status === 'published' && (
        <p className="text-center">
          <Link to="memories" relative="path" className="font-semibold text-accent underline">
            Sổ kỷ niệm
          </Link>
        </p>
      )}

      <p className="text-center">
        <Link to="login" relative="path" className="font-semibold text-accent underline">
          Đăng nhập khách mời
        </Link>
      </p>
    </>
  );
}
