import { albumSchema, type Album } from './schema.ts';

// PROTOTYPE PREVIEW ONLY. These are placeholder artworks, not photographs or videos. They are
// not connected to Supabase or any storage.
const demoAlbum: Album = {
  invitationId: 'demo',
  title: 'Album kỷ niệm (mẫu)',
  introduction: 'Những khoảnh khắc của một chặng đường mới. (mẫu)',
  media: [
    {
      id: 'm1',
      kind: 'image',
      title: 'Cổng trường',
      caption: 'Buổi sáng lễ khai giảng (mẫu)',
      sortOrder: 1,
      motif: 'gate',
    },
    {
      id: 'm2',
      kind: 'image',
      title: 'Sân trường',
      caption: 'Mùa hoa anh đào (mẫu)',
      sortOrder: 2,
      motif: 'sakura',
    },
    {
      id: 'm3',
      kind: 'video',
      title: 'Chụp ảnh chung',
      caption: 'Cả lớp cùng chụp (mẫu)',
      sortOrder: 3,
      durationSeconds: 9,
      motif: 'lantern',
    },
    {
      id: 'm4',
      kind: 'image',
      title: 'Đèn lồng',
      caption: 'Đêm hội trường (mẫu)',
      sortOrder: 4,
      motif: 'lantern',
    },
    {
      id: 'm5',
      kind: 'image',
      title: 'Núi xa',
      caption: 'Chuyến đi cuối năm (mẫu)',
      sortOrder: 5,
      motif: 'mountain',
    },
    {
      id: 'm6',
      kind: 'video',
      title: 'Lời chào',
      caption: 'Lời chào trước buổi lễ (mẫu)',
      sortOrder: 6,
      durationSeconds: 12,
      motif: 'sakura',
    },
    {
      id: 'm7',
      kind: 'image',
      title: 'Mũ tốt nghiệp',
      caption: 'Khoảnh khắc được chờ đợi (mẫu)',
      sortOrder: 7,
      motif: 'cap',
    },
  ],
};

/** Only the demo Invitation has an Album in the prototype. Others show the empty state. */
export async function fetchAlbum(invitationId: string): Promise<Album | null> {
  if (invitationId !== demoAlbum.invitationId) return null;
  return albumSchema.parse(demoAlbum);
}
