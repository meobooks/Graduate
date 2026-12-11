import { Link, useParams } from 'react-router';
import { useInvitation } from '../../features/invitations/queries.ts';
import { MemoryBook } from '../../features/memories/MemoryBook.tsx';
import { MySubmissions } from '../../features/memories/MySubmissions.tsx';
import {
  useMemories,
  useSubmitMemories,
  useWithdrawSubmission,
} from '../../features/memories/queries.ts';
import { memoriesAccess } from '../../features/memories/rules.ts';
import { SubmitForm } from '../../features/memories/SubmitForm.tsx';
import { Card } from '../../shared/components/Card.tsx';
import { LoadError, Loading } from '../../shared/components/PageState.tsx';

const notices = {
  keepsake: 'Thiệp đang ở chế độ lưu niệm nên sổ kỷ niệm không hiển thị.',
  closed: 'Thiệp mời này đã đóng.',
  unavailable: 'Trang này chưa mở.',
} as const;

export function GuestMemoriesPage() {
  const { invitationRef = '' } = useParams();
  const invitation = useInvitation(invitationRef);
  const access = invitation.data ? memoriesAccess(invitation.data.status, true) : null;
  // Nothing is requested unless the state allows viewing, so no content is fetched in keepsake.
  const memories = useMemories(invitationRef, access?.view === true);
  const submit = useSubmitMemories(invitationRef);
  const withdraw = useWithdrawSubmission(invitationRef);

  const back = (
    <p className="text-center">
      <Link to=".." relative="path" className="font-semibold text-accent underline">
        Quay lại thiệp mời
      </Link>
    </p>
  );

  if (invitation.isPending) return <Loading />;
  if (invitation.isError) return <LoadError onRetry={() => void invitation.refetch()} />;
  if (!invitation.data) {
    return (
      <h1 className="font-display text-center text-title font-bold">Không tìm thấy thiệp mời</h1>
    );
  }

  const refined = memoriesAccess(invitation.data.status, memories.data?.submissionOpen ?? true);

  if (!refined.view) {
    return (
      <>
        <h1 className="font-display text-center text-title font-bold text-accent">Sổ kỷ niệm</h1>
        <Card className="text-center text-muted">{notices[refined.reason]}</Card>
        {back}
      </>
    );
  }

  return (
    <>
      <Card className="taped text-center">
        <h1 className="font-display text-title font-bold text-accent">Sổ kỷ niệm</h1>
        <p className="mt-1 text-sm text-muted">Những khoảnh khắc được bạn bè chia sẻ.</p>
      </Card>

      {memories.isPending && <Loading />}
      {memories.isError && <LoadError onRetry={() => void memories.refetch()} />}
      {memories.data && (
        <>
          <MemoryBook items={memories.data.approved} />

          <Card>
            <h2 className="font-display mb-3 text-xl font-bold">Gửi ảnh kỷ niệm</h2>
            {refined.submit ? (
              <SubmitForm onSubmit={(count) => submit.mutateAsync(count)} />
            ) : (
              <p role="status" className="text-muted">
                Chủ thiệp đang tắt việc gửi ảnh.
              </p>
            )}
          </Card>

          <Card>
            <h2 className="font-display mb-3 text-xl font-bold">Ảnh bạn đã gửi</h2>
            <MySubmissions
              items={memories.data.mine}
              withdrawing={withdraw.isPending}
              error={withdraw.isError}
              onWithdraw={(id) => withdraw.mutate(id)}
            />
          </Card>
        </>
      )}
      {back}
    </>
  );
}
