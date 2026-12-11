import { useState, type FormEvent } from 'react';
import { Card } from '../../shared/components/Card.tsx';
import { LoadError, Loading } from '../../shared/components/PageState.tsx';
import { useRsvp, useSubmitRsvp } from './queries.ts';
import { rsvpChoices, rsvpLabels, type RsvpChoice } from './schema.ts';

const submitButton =
  'w-full rounded-full bg-accent px-5 py-3 font-semibold text-white disabled:opacity-60';

const timeFormat = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  dateStyle: 'short',
  timeStyle: 'short',
});

interface RsvpFormProps {
  invitationId: string;
  /** Prototype only: makes the mock submission fail so the error state can be previewed. */
  simulateError?: boolean;
}

export function RsvpForm({ invitationId, simulateError = false }: RsvpFormProps) {
  const saved = useRsvp(invitationId);
  const submit = useSubmitRsvp(invitationId);
  // The choice picked in the form but not yet sent. Null means "same as the saved response".
  const [picked, setPicked] = useState<RsvpChoice | null>(null);

  if (saved.isPending) return <Loading />;
  if (saved.isError) return <LoadError />;

  const current = saved.data?.choice ?? null;
  const choice = picked ?? current;
  const canSubmit = choice !== null && choice !== current && !submit.isPending;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!choice || choice === current) return;
    try {
      await submit.mutateAsync({ choice, fail: simulateError });
      setPicked(null);
    } catch {
      // The error is shown from submit.isError. The picked choice stays, so the Guest can retry.
    }
  }

  return (
    <Card className="space-y-4">
      <div className="space-y-1 text-center">
        <h2 className="font-display text-xl font-bold text-accent">Xác nhận tham dự</h2>
        {current ? (
          <p className="text-sm text-muted">
            Lựa chọn hiện tại: <strong className="text-ink">{rsvpLabels[current]}</strong>. Bạn có
            thể đổi lựa chọn trong lúc phản hồi còn mở.
          </p>
        ) : (
          <p className="text-sm text-muted">
            Bạn chưa phản hồi. Vui lòng chọn một lựa chọn bên dưới.
          </p>
        )}
      </div>

      <form onSubmit={handleSubmit} noValidate aria-busy={submit.isPending}>
        <fieldset disabled={submit.isPending} className="space-y-2">
          <legend className="sr-only">Lựa chọn của bạn</legend>
          {rsvpChoices.map((value) => (
            <label
              key={value}
              className="flex cursor-pointer items-center gap-3 rounded-token border border-line bg-white px-4 py-3 has-checked:border-accent has-checked:bg-accent-soft has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
            >
              <input
                type="radio"
                name="rsvp-choice"
                value={value}
                checked={choice === value}
                onChange={() => setPicked(value)}
                className="size-4 accent-accent"
              />
              <span className="font-semibold">{rsvpLabels[value]}</span>
              {current === value && <span className="ml-auto text-sm text-muted">Đã lưu</span>}
            </label>
          ))}
        </fieldset>

        <div className="mt-4 space-y-3">
          <button type="submit" disabled={!canSubmit} className={submitButton}>
            {submit.isPending ? 'Đang gửi…' : current ? 'Cập nhật phản hồi' : 'Gửi phản hồi'}
          </button>

          {submit.isPending && (
            <p role="status" className="text-center text-sm text-muted">
              Đang gửi phản hồi…
            </p>
          )}
          {submit.isError && (
            <p role="alert" className="text-center text-sm text-accent">
              Chưa gửi được phản hồi. Vui lòng thử lại.
            </p>
          )}
          {submit.isSuccess && !submit.isPending && saved.data && (
            <p role="status" className="text-center text-sm text-muted">
              Đã lưu phản hồi: {rsvpLabels[saved.data.choice]} (mẫu), lúc{' '}
              {timeFormat.format(new Date(saved.data.updatedAt))}.
            </p>
          )}
        </div>
      </form>
    </Card>
  );
}
