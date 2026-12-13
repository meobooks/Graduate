import { useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { Card } from '../../shared/components/Card.tsx';

const input =
  'mt-1 block w-full rounded-token border-(length:--border-width) border-line bg-white px-4 py-3';

type FieldProps = { id: string; label: string; placeholder?: string; type?: string; rows?: number };

function Field({ id, label, placeholder, type = 'text', rows }: FieldProps) {
  return (
    <div>
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      {rows ? (
        <textarea id={id} rows={rows} placeholder={placeholder} className={input} />
      ) : (
        <input id={id} type={type} placeholder={placeholder} className={input} />
      )}
    </div>
  );
}

function Switch({ label, hint, initial = true }: { label: string; hint?: string; initial?: boolean }) {
  const [on, setOn] = useState(initial);
  return (
    <div className="rounded-token border-(length:--border-width) border-line p-4">
      <div className="flex items-center justify-between gap-3">
        <span className="font-semibold">{label}</span>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label={label}
          onClick={() => setOn(!on)}
          className={`relative h-8 w-14 shrink-0 rounded-full ${on ? 'bg-accent' : 'bg-[#8f7a7f]'}`}
        >
          <span
            className={`absolute top-1 left-1 size-6 rounded-full bg-white transition-transform ${on ? 'translate-x-6' : ''}`}
          />
        </button>
      </div>
      {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <h2 className="font-display mb-4 inline-block rounded-full bg-accent-soft px-5 py-2 text-lg font-bold">
        {title}
      </h2>
      <div className="space-y-4">{children}</div>
    </Card>
  );
}

const scheduleRows = [1, 2, 3, 4];

/**
 * Preview of the Owner's content editor. Nothing is saved: the fields are not connected to
 * data, and uploads, Save and Publish are disabled until the backend exists.
 */
export function InvitationEditPage() {
  const { invitationId } = useParams();
  const [volume, setVolume] = useState(20);

  return (
    <form onSubmit={(event) => event.preventDefault()} className="max-w-3xl space-y-5">
      <p>
        <Link to=".." relative="path" className="font-semibold text-accent underline">
          Quay lại thiệp mời
        </Link>
      </p>
      <h1 className="font-display text-title font-bold">Soạn nội dung thiệp</h1>
      <p role="note" className="text-sm text-muted">
        Bản xem trước ({invitationId}): chưa lưu được dữ liệu và chưa tải được tệp.
      </p>

      <Section title="Trang đầu thiệp">
        <Field id="e-name" label="Tên bạn" placeholder="VD: THANH TRÚC" rows={2} />
        <Field id="e-quote" label="Câu nói dưới ảnh" placeholder="VD: the best is yet to come" />
        <button type="button" disabled className="rounded-token border-2 border-dashed border-line px-4 py-8 text-muted opacity-60">
          Tải ảnh đầu thiệp (chưa hoạt động)
        </button>
      </Section>

      <Section title="Thông tin buổi lễ">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="e-date" label="Ngày tổ chức" type="date" />
          <Field id="e-time" label="Vào lúc" type="time" />
        </div>
        <Field id="e-venue" label="Địa điểm" placeholder="VD: Hội trường Đại học Bách Khoa" />
        <Field id="e-address" label="Địa chỉ" placeholder="VD: 268 Lý Thường Kiệt, Quận 10, TP.HCM" />
        <Switch
          label="Hiện nút chỉ đường Google Maps"
          hint="Nút chỉ đường dùng địa điểm và địa chỉ ở trên."
        />
        <Field id="e-dress" label="Gợi ý trang phục" placeholder="VD: Áo dài hoặc tông hồng nhạt" />
      </Section>

      <Section title="Lịch trình ngày lễ">
        {scheduleRows.map((row) => (
          <div key={row} className="grid grid-cols-[7rem_1fr] gap-3">
            <Field id={`e-s-time-${row}`} label="Giờ" type="time" />
            <Field id={`e-s-title-${row}`} label="Hoạt động" placeholder="VD: Đón khách" />
          </div>
        ))}
      </Section>

      <Section title="Nhạc nền">
        <Switch label="Bật nhạc nền" hint="Tải lên một tệp âm thanh. Nhạc chỉ phát sau khi khách bấm Mở thiệp." />
        <button type="button" disabled className="rounded-token border-2 border-dashed border-line px-4 py-6 text-muted opacity-60">
          Tải tệp nhạc lên (chưa hoạt động)
        </button>
        <div>
          <label htmlFor="e-volume" className="flex justify-between font-semibold">
            Âm lượng nhạc nền <span className="text-accent">{volume}%</span>
          </label>
          <input
            id="e-volume"
            type="range"
            min={0}
            max={100}
            value={volume}
            onChange={(event) => setVolume(Number(event.target.value))}
            className="mt-2 w-full accent-[var(--color-deep-rose)]"
          />
          <p className="text-sm text-muted">Nên để nhỏ để khách nghe rõ lời nhắn của bạn.</p>
        </div>
        <Switch
          label="Tự giảm nhạc khi khách nghe lời nhắn"
          hint="Nhạc hạ nhỏ khi lời nhắn phát, tăng lại khi kết thúc."
        />
      </Section>

      <Section title="Thông tin liên hệ">
        <Field id="e-phone" label="Số điện thoại" type="tel" placeholder="VD: 0912 345 678" />
        <Field id="e-email" label="Email" type="email" placeholder="VD: ban@email.com" />
        <Field id="e-messenger" label="Liên kết Messenger" placeholder="VD: https://m.me/tenban" />
      </Section>

      <Section title="Tương tác của khách">
        <Switch label="Nhận xác nhận tham dự" />
        <Switch label="Mở lưu bút" hint="Mỗi khách một lời chúc, tối đa 500 ký tự. Lời chúc hiện sau khi duyệt." />
        <Switch label="Cho khách gửi ảnh vào sổ kỷ niệm" hint="Ảnh chỉ hiện sau khi bạn duyệt." />
      </Section>

      <div className="flex flex-wrap justify-end gap-3">
        <button type="button" disabled className="rounded-full border-2 border-accent px-6 py-3 font-bold text-accent opacity-50">
          Lưu nháp
        </button>
        <button type="button" disabled className="rounded-full bg-accent px-6 py-3 font-bold text-white opacity-50">
          Xuất bản
        </button>
      </div>
    </form>
  );
}
