import { useState } from 'react';
import type { Invitation } from '../../features/invitations/schema.ts';
import { Card } from '../../shared/components/Card.tsx';
import { Icon, type IconName } from '../../shared/components/Icon.tsx';

type Contact = NonNullable<Invitation['contact']>;

const isHttps = (value: string) => value.startsWith('https://');

export function ContactCard({ contact }: { contact: Contact }) {
  const [open, setOpen] = useState(false);
  const rows: { icon: IconName; label: string; value: string; href: string }[] = [];
  if (contact.phone) {
    rows.push({
      icon: 'phone',
      label: 'Điện thoại',
      value: contact.phone,
      href: `tel:${contact.phone.replace(/[^\d+]/g, '')}`,
    });
  }
  if (contact.email) {
    rows.push({ icon: 'mail', label: 'Email', value: contact.email, href: `mailto:${contact.email}` });
  }
  if (contact.messenger && isHttps(contact.messenger)) {
    rows.push({ icon: 'chat', label: 'Messenger', value: 'Nhắn tin', href: contact.messenger });
  }
  if (rows.length === 0) return null;

  return (
    <Card className="reveal text-center">
      <h2 className="font-display mb-4 text-2xl font-extrabold text-accent">Thông tin liên hệ</h2>
      {open ? (
        <ul className="space-y-2.5">
          {rows.map((row) => (
            <li key={row.label}>
              <a
                href={row.href}
                {...(row.icon === 'chat' ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                className="flex items-center gap-3 rounded-full border-[3px] border-[var(--color-blush-pink)] px-5 py-3 font-bold"
              >
                <Icon name={row.icon} size={20} />
                {row.label}
                <span className="ml-auto font-normal break-all text-muted">{row.value}</span>
              </a>
            </li>
          ))}
          <li>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="px-4 py-3 text-sm font-extrabold text-accent"
            >
              Thu gọn
            </button>
          </li>
        </ul>
      ) : (
        <button
          type="button"
          aria-expanded="false"
          onClick={() => setOpen(true)}
          className="mx-auto block px-4 py-2 text-muted"
        >
          <span className="mx-auto mb-2 flex w-fit items-center gap-2">
            {rows.map((row) => (
              <span
                key={row.label}
                className="flex size-14 items-center justify-center rounded-full bg-[var(--color-blush-pink)] text-white"
              >
                <Icon name={row.icon} size={26} />
              </span>
            ))}
          </span>
          Nhấn để xem thông tin liên hệ
        </button>
      )}
    </Card>
  );
}
