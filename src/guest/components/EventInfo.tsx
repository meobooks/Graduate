import {
  buildIcs,
  formatDate,
  monthGrid,
  parseIsoDate,
  weekdayName,
} from '../../features/invitations/calendar.ts';
import type { Invitation } from '../../features/invitations/schema.ts';
import { Card } from '../../shared/components/Card.tsx';
import { Icon, IconBadge } from '../../shared/components/Icon.tsx';

const weekdayHeads = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const pill =
  'flex-1 rounded-full px-4 py-3 text-center font-bold border-(length:--border-width) border-accent';

function MonthCalendar({ year, month, day }: { year: number; month: number; day: number }) {
  return (
    <div className="mt-5 overflow-hidden rounded-token border-(length:--border-width) border-line bg-card">
      <p className="font-display border-b border-line py-3 text-center text-xl font-extrabold text-accent">
        Tháng {month} / {year}
      </p>
      <div className="grid grid-cols-7 px-2 pt-2 text-center text-xs font-extrabold text-muted">
        {weekdayHeads.map((head) => (
          <span key={head} className="h-7">
            {head}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 px-2 pb-3 text-center">
        {monthGrid(year, month).map((cell, index) =>
          cell === null ? (
            <span key={`blank-${index}`} className="h-10" />
          ) : (
            <span key={cell} className="relative flex h-10 items-center justify-center text-sm">
              {cell === day && (
                <span className="absolute text-accent">
                  <svg width="38" height="38" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      d="M12 21s-8-5.2-8-11a4.5 4.5 0 018-2.8A4.5 4.5 0 0120 10c0 5.8-8 11-8 11z"
                      fill="currentColor"
                    />
                  </svg>
                </span>
              )}
              <span className={cell === day ? 'relative font-extrabold text-white' : undefined}>
                {cell}
              </span>
            </span>
          ),
        )}
      </div>
    </div>
  );
}

export function EventInfo({ invitation }: { invitation: Invitation }) {
  const date = parseIsoDate(invitation.eventDate);
  const where = [invitation.venue, invitation.address].filter(Boolean).join(', ');

  const addToCalendar = () => {
    if (!date) return;
    const ics = buildIcs({
      title: invitation.title,
      date,
      time: invitation.eventTime,
      location: where || undefined,
    });
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'thiep-tot-nghiep.ics';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <Card className="reveal">
      <div className="grid grid-cols-2 gap-3 text-center">
        <div>
          <IconBadge name="calendar" />
          <p className="text-sm text-muted">Ngày tổ chức</p>
          <p className="font-display text-xl leading-tight font-extrabold">
            {date ? (
              <>
                {weekdayName(date)}
                <br />
                {formatDate(date)}
              </>
            ) : (
              'Chưa có ngày'
            )}
          </p>
        </div>
        <div>
          <IconBadge name="clock" />
          <p className="text-sm text-muted">Vào lúc</p>
          <p className="font-display text-xl leading-tight font-extrabold">
            {invitation.eventTime ?? '—'}
          </p>
        </div>
      </div>

      {date && <MonthCalendar {...date} />}

      {where && (
        <div className="mt-6 text-center">
          <IconBadge name="pin" />
          <p className="text-sm text-muted">Địa điểm</p>
          {invitation.venue && (
            <p className="font-display text-xl font-extrabold">{invitation.venue}</p>
          )}
          {invitation.address && <p className="text-muted">{invitation.address}</p>}
        </div>
      )}

      <div className="mt-4 flex gap-3">
        {where && (
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(where)}`}
            target="_blank"
            rel="noopener noreferrer"
            className={`${pill} bg-accent text-white`}
          >
            Chỉ đường
          </a>
        )}
        {date && (
          <button type="button" onClick={addToCalendar} className={`${pill} bg-accent-soft text-accent`}>
            Thêm vào lịch
          </button>
        )}
      </div>

      {invitation.dressCode && (
        <div className="mt-4 rounded-token border-2 border-dashed border-line px-4 py-3 text-center">
          <p className="flex items-center justify-center gap-2 text-sm font-extrabold text-accent">
            <Icon name="heart" size={16} />
            Gợi ý trang phục
          </p>
          <p className="text-muted">{invitation.dressCode}</p>
        </div>
      )}
    </Card>
  );
}
