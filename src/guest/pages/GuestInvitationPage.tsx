import { Link, useParams, useSearchParams } from 'react-router';
import { Countdown } from '../../features/countdown/Countdown.tsx';
import { GuestbookSection } from '../../features/guestbook/GuestbookSection.tsx';
import { RsvpForm } from '../../features/rsvp/RsvpForm.tsx';
import { useInvitation } from '../../features/invitations/queries.ts';
import { Card } from '../../shared/components/Card.tsx';
import { LoadError, Loading } from '../../shared/components/PageState.tsx';
import { guestViewFor } from '../access.ts';
import { AlbumSection } from '../components/AlbumSection.tsx';
import { ContactCard } from '../components/ContactCard.tsx';
import { EventInfo } from '../components/EventInfo.tsx';
import { Hero } from '../components/Hero.tsx';
import { OpenGate } from '../components/OpenGate.tsx';
import { Schedule } from '../components/Schedule.tsx';
import { SparkleLayer } from '../components/SparkleLayer.tsx';

export function GuestInvitationPage() {
  const { invitationRef } = useParams();
  const [params] = useSearchParams();
  // Prototype only: ?mock=… makes the mock save fail so the error state can be previewed.
  const simulateRsvpError = params.get('mock') === 'rsvp-error';
  const simulateGuestbookError = params.get('mock') === 'guestbook-error';
  const { data, isPending, isError } = useInvitation(invitationRef);

  if (isPending) return <Loading />;
  if (isError) return <LoadError />;
  if (!data) {
    return (
      <h1 className="font-display text-center text-title font-bold">Không tìm thấy thiệp mời</h1>
    );
  }

  const view = guestViewFor(data.status);
  const published = data.status === 'published';

  return (
    <>
      {published && <OpenGate invitation={data} />}
      <SparkleLayer />
      {view.showsTitle ? (
        <Hero invitation={data} />
      ) : (
        <h1 className="font-display text-center text-title font-bold">{view.fallbackHeading}</h1>
      )}

      {view.notice && (
        <Card className="text-center text-muted">
          <p role="note">{view.notice}</p>
        </Card>
      )}

      {view.showsCountdown && (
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

      {view.canAlbum && <AlbumSection invitationId={data.id} />}

      {view.canRsvp && <RsvpForm invitationId={data.id} simulateError={simulateRsvpError} />}
      {view.canGuestbook && (
        <GuestbookSection invitationId={data.id} simulateError={simulateGuestbookError} />
      )}

      {published && data.contact && <ContactCard contact={data.contact} />}
      {published && (
        <p className="font-display pt-4 text-center text-lg font-extrabold text-accent">
          Cảm ơn bạn đã là một phần thanh xuân của mình
        </p>
      )}

      {published && (
        <p className="text-center">
          <Link to="memories" relative="path" className="font-semibold text-accent underline">
            Sổ kỷ niệm
          </Link>
        </p>
      )}

      {view.canLogin && (
        <p className="text-center">
          <Link to="login" relative="path" className="font-semibold text-accent underline">
            Đăng nhập khách mời
          </Link>
        </p>
      )}
    </>
  );
}
