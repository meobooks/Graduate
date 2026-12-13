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
      graduateName: 'Tên bạn (mẫu)',
      quote: 'Câu nói của bạn (mẫu)',
      eventTime: '10:00',
      venue: 'Hội trường (mẫu)',
      address: 'Địa chỉ (mẫu)',
      dressCode: 'Gợi ý trang phục (mẫu)',
      schedule: [
        { time: '08:30', title: 'Đón khách' },
        { time: '10:00', title: 'Lễ tốt nghiệp' },
        { time: '11:30', title: 'Chụp ảnh kỷ niệm' },
        { time: '12:00', title: 'Tiệc nhỏ cùng nhau' },
      ],
      contact: {
        phone: '0900 000 000',
        email: 'ban@example.com',
        messenger: 'https://m.me/example',
      },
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
      id: 'demo-guest-own',
      title: 'Thiệp có lời chúc của tôi (mẫu)',
      status: 'published',
      eventDate: daysFromNow(14),
      eventTimezone: 'Asia/Ho_Chi_Minh',
    },
    {
      id: 'demo-draft',
      title: 'Thiệp nháp (mẫu)',
      status: 'draft',
      eventDate: daysFromNow(60),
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
