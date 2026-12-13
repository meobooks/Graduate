import { useState } from 'react';
import { Link } from 'react-router';
import type { Invitation } from '../../features/invitations/schema.ts';
import { Icon } from '../../shared/components/Icon.tsx';
import { FlipBook } from './FlipBook.tsx';

const photoSlot = 'flex items-center justify-center bg-accent-soft text-xs text-muted';

function Cover({ name }: { name?: string }) {
  return (
    <div className="absolute inset-0 bg-[var(--color-deep-rose)]">
      <span className="absolute inset-y-0 left-0 w-[22px] bg-[#77394b]" />
      <div className="absolute top-10 right-6 left-11 rounded-2xl bg-[var(--color-cream)] px-4 pt-6 pb-5 text-center shadow-token outline outline-offset-[-8px] outline-[var(--color-dusty-rose)]">
        <p className="font-display text-4xl leading-tight font-extrabold tracking-wider text-[var(--color-deep-brown)]">
          LƯU BÚT
        </p>
        {name && <p className="font-hand mt-1 text-2xl font-semibold text-accent">{name}</p>}
        <p className="mt-1 text-sm text-muted">&amp; kỷ niệm tốt nghiệp</p>
      </div>
      <p className="font-hand absolute top-80 right-6 left-11 text-center text-xl leading-relaxed font-semibold text-[var(--color-cream)]">
        Gửi lại nhau vài dòng và vài tấm ảnh trước ngày ra trường
      </p>
      <p className="absolute right-6 bottom-5 left-11 text-center text-sm font-bold text-[var(--color-cream)]">
        Lật trang để mở sổ
      </p>
    </div>
  );
}

function Letter({ to }: { to: string }) {
  return (
    <div className="absolute inset-0 bg-card">
      <span className="book-margin" />
      <div className="book-lines absolute inset-x-0 top-[94px] bottom-[60px]" />
      <div className="font-hand absolute top-6 right-6 left-[62px] text-[var(--color-deep-brown)]">
        <p className="h-9 text-right text-sm leading-9 text-muted">[Tháng năm]</p>
        <p className="h-9 text-xl leading-9 font-semibold">{to}</p>
        <p className="mt-9 text-[17px] leading-9">
          [Lời chúc của bạn bè sẽ hiện ở đây sau khi bạn duyệt.]
        </p>
        <p className="mt-[108px] text-right leading-9 text-accent">— [Tên khách]</p>
      </div>
      <span className="absolute right-5 bottom-5 text-accent">
        <Icon name="heart" size={30} />
      </span>
    </div>
  );
}

function Photos({ layout }: { layout: 'one' | 'three' }) {
  const frame = 'absolute bg-card p-2.5 shadow-token';
  return (
    <div className="absolute inset-0 bg-[var(--color-cream)]">
      {layout === 'one' ? (
        <>
          <div className={`${frame} top-9 left-10 h-[300px] w-[250px] -rotate-2`}>
            <div className={`${photoSlot} h-[244px]`}>Ảnh kỷ niệm</div>
          </div>
          <div className={`${frame} top-[300px] left-28 h-[190px] w-[190px] rotate-3`}>
            <div className={`${photoSlot} h-[150px]`}>Ảnh kỷ niệm</div>
          </div>
        </>
      ) : (
        <>
          <div className={`${frame} top-10 left-8 h-[170px] w-[140px] -rotate-3`}>
            <div className={`${photoSlot} h-[122px]`}>Ảnh</div>
          </div>
          <div className={`${frame} top-[66px] left-44 h-[170px] w-[140px] rotate-[4deg]`}>
            <div className={`${photoSlot} h-[122px]`}>Ảnh</div>
          </div>
          <div className={`${frame} top-[252px] left-14 h-[230px] w-[230px] -rotate-[1.5deg]`}>
            <div className={`${photoSlot} h-[184px]`}>Ảnh kỷ niệm</div>
          </div>
        </>
      )}
    </div>
  );
}

function WritePage({ name }: { name?: string }) {
  const [text, setText] = useState('');
  return (
    <div className="absolute inset-0 bg-card">
      <span className="book-margin" />
      <div className="absolute top-6 right-6 left-[62px]">
        <p className="font-hand text-[22px] font-semibold text-accent">Viết vài dòng nhé</p>
        <label htmlFor="guestbook-message" className="mt-2 block text-sm font-bold text-muted">
          Lời chúc gửi {name ?? 'chủ thiệp'}
        </label>
        <textarea
          id="guestbook-message"
          maxLength={500}
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Chúc mừng bạn nhé..."
          className="book-lines font-hand mt-1 block h-[216px] w-full resize-none bg-transparent text-[17px] leading-9"
          style={{ backgroundAttachment: 'local' }}
        />
        <div className="mt-3 flex items-center justify-between">
          <span className="text-sm text-muted">{text.length}/500</span>
          <button
            type="button"
            disabled
            className="rounded-full bg-accent px-5 py-3 font-extrabold text-white disabled:opacity-50"
          >
            Gửi lời chúc
          </button>
        </div>
        <p className="mt-3 text-sm text-muted">
          Bản xem trước: lời chúc chưa gửi được vì chưa có đăng nhập và máy chủ.
        </p>
      </div>
    </div>
  );
}

function UploadPage() {
  return (
    <div className="absolute inset-0 bg-card p-8 text-center">
      <p className="font-hand text-[22px] font-semibold text-accent">Góp ảnh của bạn</p>
      <p className="mt-3 text-muted">
        Chọn ảnh, video, xem trước và xác nhận đồng ý trên trang gửi ảnh kỷ niệm.
      </p>
      <Link
        to="memories"
        relative="path"
        className="mt-6 inline-block rounded-full bg-accent px-6 py-3 font-extrabold text-white"
      >
        Gửi ảnh kỷ niệm
      </Link>
      <p className="mt-4 text-sm text-muted">Ảnh chỉ hiện cho mọi người sau khi chủ thiệp duyệt.</p>
    </div>
  );
}

/** Guestbook and Shared Memories in one flip-book. Prototype only: no real data. */
export function GuestBook({ invitation }: { invitation: Invitation }) {
  const to = `Gửi ${invitation.graduateName ?? 'chủ thiệp'},`;
  return (
    <section className="reveal text-center">
      <h2 className="font-display text-2xl font-extrabold text-accent">Lưu bút và kỷ niệm</h2>
      <p className="mt-1 mb-5 text-sm text-muted">
        Lật từng trang để đọc lời chúc và xem ảnh. Hai trang cuối để bạn viết và gửi ảnh.
      </p>
      <FlipBook
        label="Lưu bút và kỷ niệm"
        pages={[
          <Cover key="cover" name={invitation.graduateName} />,
          <Letter key="l1" to={to} />,
          <Photos key="p1" layout="one" />,
          <Letter key="l2" to={to} />,
          <Photos key="p2" layout="three" />,
          <WritePage key="write" name={invitation.graduateName} />,
          <UploadPage key="upload" />,
        ]}
      />
    </section>
  );
}
