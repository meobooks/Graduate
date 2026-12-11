import { Link } from 'react-router';
import { useInvitations } from '../../features/invitations/queries.ts';
import { statusLabels } from '../../features/invitations/schema.ts';
import { Card } from '../../shared/components/Card.tsx';
import { LoadError, Loading } from '../../shared/components/PageState.tsx';

export function InvitationsPage() {
  const { data, isPending, isError } = useInvitations();

  return (
    <>
      <h1 className="font-display text-title font-bold">Thiệp mời</h1>
      {isPending && <Loading />}
      {isError && <LoadError />}
      {data?.map((invitation) => (
        <Card key={invitation.id}>
          <Link to={`/owner/invitations/${invitation.id}`} className="block">
            <span className="font-display block text-lg font-bold">{invitation.title}</span>
            <span className="mt-2 inline-block rounded-full bg-accent-soft px-3 py-1 text-sm text-accent">
              {statusLabels[invitation.status]}
            </span>
          </Link>
        </Card>
      ))}
    </>
  );
}
