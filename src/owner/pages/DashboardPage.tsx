import { Link } from 'react-router';
import { useInvitations } from '../../features/invitations/queries.ts';
import { Card } from '../../shared/components/Card.tsx';
import { LoadError, Loading } from '../../shared/components/PageState.tsx';

export function DashboardPage() {
  const { data, isPending, isError } = useInvitations();

  return (
    <>
      <h1 className="font-display text-title font-bold">Tổng quan</h1>
      {isPending && <Loading />}
      {isError && <LoadError />}
      {data && (
        <Card>
          <h2 className="font-semibold text-muted">Số thiệp mời (dữ liệu mẫu)</h2>
          <p className="font-display text-4xl font-bold text-accent">{data.length}</p>
          <Link to="/owner/invitations" className="mt-3 inline-block font-semibold underline">
            Quản lý thiệp mời
          </Link>
        </Card>
      )}
    </>
  );
}
