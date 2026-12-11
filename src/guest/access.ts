import { showsCountdown, type InvitationStatus } from '../features/invitations/schema.ts';

// What a Guest may see for each invitation status. Rules follow PRODUCT_SPEC section 4 (CONFIRMED).
// Anything still marked OPEN QUESTION is deliberately not decided here, for example the public
// Album content and whether Shared Memories are shown in Keepsake.
export interface GuestView {
  /** Show the invitation title. Hidden when the Guest must not see the event content. */
  showsTitle: boolean;
  showsCountdown: boolean;
  /** Whether the Guest login form is offered. */
  canLogin: boolean;
  /** Whether the Guest may send an RSVP. PRODUCT_SPEC section 7: disabled in Keepsake. */
  canRsvp: boolean;
  /** Whether the Guest may read approved messages and write one. PRODUCT_SPEC lifecycle table. */
  canGuestbook: boolean;
  /** Whether the Guest may open the Graduate Album. Keepsake: OPEN QUESTION (which Album media stay public). */
  canAlbum: boolean;
  /** Why the Album is not shown, when it is not shown. */
  albumNotice: string;
  /** Heading used instead of the title when the title is hidden. */
  fallbackHeading: string;
  /** Plain notice shown to the Guest, or null when there is nothing to say. */
  notice: string | null;
}

export function guestViewFor(status: InvitationStatus): GuestView {
  switch (status) {
    case 'published':
      return {
        showsTitle: true,
        showsCountdown: showsCountdown(status),
        canLogin: true,
        canRsvp: true,
        canGuestbook: true,
        canAlbum: true,
        albumNotice: '',
        fallbackHeading: '',
        notice: null,
      };
    case 'keepsake':
      return {
        showsTitle: true,
        showsCountdown: false,
        canLogin: true,
        canRsvp: false,
        canGuestbook: false,
        canAlbum: false,
        albumNotice: 'Album chưa hiển thị ở trạng thái lưu niệm.',
        fallbackHeading: '',
        notice:
          'Thiệp mời đang ở trạng thái lưu niệm. Xác nhận tham dự, lời chúc và tải lên đã tắt.',
      };
    case 'closed':
      return {
        showsTitle: false,
        showsCountdown: false,
        canLogin: false,
        canRsvp: false,
        canGuestbook: false,
        canAlbum: false,
        albumNotice: 'Thiệp mời này đã đóng nên Album không hiển thị.',
        fallbackHeading: 'Thiệp mời đã đóng',
        notice:
          'Thiệp mời này đã đóng. Vui lòng liên hệ người gửi thiệp nếu bạn cần thêm thông tin.',
      };
    case 'draft':
      return {
        showsTitle: false,
        showsCountdown: false,
        canLogin: false,
        canRsvp: false,
        canGuestbook: false,
        canAlbum: false,
        albumNotice: 'Thiệp mời này chưa mở cho khách mời nên Album chưa hiển thị.',
        fallbackHeading: 'Thiệp mời chưa sẵn sàng',
        notice: 'Thiệp mời này hiện chưa mở cho khách mời.',
      };
  }
}
