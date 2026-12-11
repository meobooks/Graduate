import { invitationSchema, type Invitation } from './schema.ts';

const DAY_MS = 86_400_000;

// Relative to today, so the demo never depends on a fixed graduation date.
const daysFromNow = (days: number) =>
  new Date(Date.now() + days * DAY_MS).toISOString().slice(0, 10);

export async function fetchInvitations(): Promise<Invitation[]> {
  return invitationSchema.array().parse([
    {
      id: 'demo',
      title: 'Lễ tốt nghiệp (mẫu)',
      status: 'published',
      eventDate: daysFromNow(30),
      eventTimezone: 'Asia/Ho_Chi_Minh',
    },
    // Lifecycle variants so Guest pages can be checked in each state. Titles avoid the demo's name.
    {
      id: 'demo-keepsake',
      title: 'Thiệp lưu niệm (mẫu)',
      status: 'keepsake',
      eventDate: daysFromNow(-30),
      eventTimezone: 'Asia/Ho_Chi_Minh',
    },
    {
      id: 'demo-closed',
      title: 'Thiệp đã đóng (mẫu)',
      status: 'closed',
      eventDate: daysFromNow(-30),
      eventTimezone: 'Asia/Ho_Chi_Minh',
    },
  ]);
}
