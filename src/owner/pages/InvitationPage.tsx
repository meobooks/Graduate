import { Tabs } from 'radix-ui';
import { Link, useParams, useSearchParams } from 'react-router';
import { useInvitation } from '../../features/invitations/queries.ts';
import { statusLabels } from '../../features/invitations/schema.ts';
import { Card } from '../../shared/components/Card.tsx';
import { LoadError, Loading } from '../../shared/components/PageState.tsx';
import { GuestbookModeration } from '../components/GuestbookModeration.tsx';
import { GuestsManager } from '../components/GuestsManager.tsx';

const sections = [
  { value: 'overview', label: 'Tổng quan' },
  { value: 'content', label: 'Nội dung' },
  { value: 'guests', label: 'Khách mời' },
  { value: 'guestbook', label: 'Lời chúc' },
];

export function InvitationPage() {
  const { invitationId } = useParams();
  const [params] = useSearchParams();
  const { data, isPending, isError } = useInvitation(invitationId);
  // Prototype only: ?mock=moderation-error makes the mock moderation fail.
  const simulateModerationError = params.get('mock') === 'moderation-error';
  const simulateGuestError = params.get('mock') === 'guest-error';

  if (isPending) return <Loading />;
  if (isError) return <LoadError />;
  if (!data) return <h1 className="font-display text-title font-bold">Không tìm thấy thiệp mời</h1>;

  return (
    <>
      <h1 className="font-display text-title font-bold">{data.title}</h1>
      <Link to={`/i/${data.id}`} className="font-semibold text-accent underline">
        Xem trước ở góc nhìn khách mời
      </Link>
      <Tabs.Root defaultValue="overview">
        <Tabs.List aria-label="Quản lý thiệp mời" className="mb-4 flex gap-1">
          {sections.map((section) => (
            <Tabs.Trigger
              key={section.value}
              value={section.value}
              className="rounded-full px-4 py-2 text-sm font-semibold text-muted data-[state=active]:bg-accent-soft data-[state=active]:text-accent"
            >
              {section.label}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        <Tabs.Content value="overview">
          <Card>
            <dl className="grid grid-cols-2 gap-y-2">
              <dt className="text-muted">Trạng thái</dt>
              <dd>{statusLabels[data.status]}</dd>
              <dt className="text-muted">Ngày tổ chức</dt>
              <dd>{data.eventDate}</dd>
              <dt className="text-muted">Múi giờ</dt>
              <dd className="break-all">{data.eventTimezone}</dd>
            </dl>
          </Card>
        </Tabs.Content>
        <Tabs.Content value="content">
          <Card>
            <p>Trình chỉnh sửa nội dung đầy đủ sẽ được xây dựng ở giai đoạn sau.</p>
            <Link
              to="edit"
              relative="path"
              className="mt-3 inline-block font-semibold text-accent underline"
            >
              Xem bản xem trước trang soạn nội dung
            </Link>
          </Card>
        </Tabs.Content>
        <Tabs.Content value="guests">
          <GuestsManager invitationId={data.id} simulateError={simulateGuestError} />
        </Tabs.Content>
        <Tabs.Content value="guestbook">
          <GuestbookModeration invitationId={data.id} simulateError={simulateModerationError} />
        </Tabs.Content>
      </Tabs.Root>
    </>
  );
}
