import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { canSubmit, moveItem } from './rules.ts';

type Picked = { id: string; file: File; url: string };

type Props = {
  onSubmit: (fileCount: number) => Promise<void>;
};

const makeUrl = (file: File) =>
  typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : '';
const revoke = (url: string) => {
  if (url && typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(url);
};

const button =
  'rounded-full border-(length:--border-width) border-line px-3 py-1 text-sm font-semibold text-accent disabled:opacity-40';

export function SubmitForm({ onSubmit }: Props) {
  const [files, setFiles] = useState<Picked[]>([]);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [done, setDone] = useState(false);
  const counter = useRef(0);
  const live = useRef(files);

  useEffect(() => {
    live.current = files;
  });
  // Release preview URLs when the form goes away.
  useEffect(() => () => live.current.forEach((item) => revoke(item.url)), []);

  function pick(event: ChangeEvent<HTMLInputElement>) {
    const chosen = Array.from(event.target.files ?? []).map((file) => {
      counter.current += 1;
      return { id: `f${counter.current}`, file, url: makeUrl(file) };
    });
    event.target.value = '';
    setDone(false);
    setFiles((current) => [...current, ...chosen]);
  }

  function remove(id: string) {
    files.filter((item) => item.id === id).forEach((item) => revoke(item.url));
    setFiles(files.filter((item) => item.id !== id));
  }

  async function submit() {
    setBusy(true);
    setFailed(false);
    try {
      await onSubmit(files.length);
      files.forEach((item) => revoke(item.url));
      setFiles([]);
      setConsent(false);
      setDone(true);
    } catch {
      // Files and consent stay as they were, so the Guest can retry without starting over.
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      aria-label="Gửi ảnh kỷ niệm"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
      className="space-y-4"
    >
      <label className="block font-semibold">
        Chọn ảnh kỷ niệm
        <input
          type="file"
          accept="image/*"
          multiple
          onChange={pick}
          className="mt-1 block w-full text-sm"
        />
      </label>

      {files.length > 0 && (
        <ol aria-label="Ảnh đã chọn" className="space-y-2">
          {files.map((item, index) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center gap-3 rounded-token border-(length:--border-width) border-line bg-card p-2"
            >
              {item.url && (
                <img
                  src={item.url}
                  alt=""
                  draggable={false}
                  className="size-14 rounded object-cover"
                />
              )}
              <span className="min-w-0 flex-1 break-all text-sm">{item.file.name}</span>
              <span className="flex gap-1">
                <button
                  type="button"
                  className={button}
                  disabled={index === 0}
                  aria-label={`Đưa ${item.file.name} lên trước`}
                  onClick={() => setFiles((current) => moveItem(current, index, index - 1))}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className={button}
                  disabled={index === files.length - 1}
                  aria-label={`Đưa ${item.file.name} xuống sau`}
                  onClick={() => setFiles((current) => moveItem(current, index, index + 1))}
                >
                  ↓
                </button>
                <button
                  type="button"
                  className={button}
                  aria-label={`Bỏ ${item.file.name}`}
                  onClick={() => remove(item.id)}
                >
                  Bỏ
                </button>
              </span>
            </li>
          ))}
        </ol>
      )}

      {/* Consent wording is an OPEN QUESTION (PHASE_6 section 5); this is placeholder text. */}
      <label className="flex items-start gap-2">
        <input
          type="checkbox"
          checked={consent}
          onChange={(event) => setConsent(event.target.checked)}
          className="mt-1 size-5"
        />
        <span>Tôi đồng ý chia sẻ những ảnh này trong sổ kỷ niệm của thiệp mời.</span>
      </label>

      {failed && (
        <p role="alert" className="text-accent">
          Không gửi được ảnh. Ảnh của bạn vẫn được giữ lại, hãy thử lại.
        </p>
      )}
      {done && (
        <p role="status" className="font-semibold text-accent">
          Đã gửi! Ảnh của bạn đang chờ duyệt.
        </p>
      )}

      <button
        type="submit"
        disabled={busy || !canSubmit(files.length, consent)}
        className="w-full rounded-full bg-accent px-4 py-3 font-bold text-white disabled:opacity-50"
      >
        {busy ? 'Đang gửi…' : failed ? 'Thử lại' : 'Gửi ảnh'}
      </button>
    </form>
  );
}
