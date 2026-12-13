import { Link, useParams } from 'react-router';
import { Countdown } from '../../features/countdown/Countdown.tsx';
import { useInvitation } from '../../features/invitations/queries.ts';
import { showsCountdown } from '../../features/invitations/schema.ts';
import { Card } from '../../shared/components/Card.tsx';
import { LoadError, Loading } from '../../shared/components/PageState.tsx';
import { AlbumPreview } from '../components/AlbumPreview.tsx';
import { ContactCard } from '../components/ContactCard.tsx';
import { EventInfo } from '../components/EventInfo.tsx';
import { GuestBook } from '../components/GuestBook.tsx';
import { Hero } from '../components/Hero.tsx';
import { OpenGate } from '../components/OpenGate.tsx';
import { RsvpPreview } from '../components/RsvpPreview.tsx';
import { Schedule } from '../components/Schedule.tsx';
import { SparkleLayer } from '../components/SparkleLayer.tsx';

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

  const published = data.status === 'published';

  return (
    <>
      {published && <OpenGate invitation={data} />}
      <SparkleLayer />
      <Hero invitation={data} />

      {data.status === 'closed' && (
        <Card className="text-center text-muted">
          <p role="status">Thiệp mời này đã đóng.</p>
        </Card>
      )}

      {showsCountdown(data.status) && (
        <Card className="reveal">
          <Countdown eventDate={data.eventDate} timeZone={data.eventTimezone} />
        </Card>
      )}

      {published && (
        <>
          <EventInfo invitation={data} />
          {data.schedule && <Schedule items={data.schedule} />}
        </>
      )}

      {(published || data.status === 'keepsake') && <AlbumPreview />}

      {published && (
        <>
          <RsvpPreview />
          <GuestBook invitation={data} />
          {data.contact && <ContactCard contact={data.contact} />}
          <p className="font-display pt-4 text-center text-lg font-extrabold text-accent">
            Cảm ơn bạn đã là một phần thanh xuân của mình
          </p>
        </>
      )}

      <p className="text-center">
        <Link to="login" relative="path" className="font-semibold text-accent underline">
          Đăng nhập khách mời
        </Link>
      </p>
    </>
  );
}
