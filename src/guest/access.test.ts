import { describe, expect, it } from 'vitest';
import { guestViewFor } from './access.ts';

describe('guestViewFor', () => {
  it('published: full Guest experience with countdown and login', () => {
    expect(guestViewFor('published')).toEqual({
      showsTitle: true,
      showsCountdown: true,
      canLogin: true,
      canRsvp: true,
      canGuestbook: true,
      canAlbum: true,
      albumNotice: '',
      fallbackHeading: '',
      notice: null,
    });
  });

  it('keepsake: title and login stay, countdown and submissions are off', () => {
    const view = guestViewFor('keepsake');
    expect(view.showsTitle).toBe(true);
    expect(view.showsCountdown).toBe(false);
    expect(view.canLogin).toBe(true);
    expect(view.canRsvp).toBe(false);
    expect(view.canGuestbook).toBe(false);
    expect(view.canAlbum).toBe(false);
    expect(view.notice).toContain('lưu niệm');
  });

  it('closed: no title, no countdown, no login, only a closed notice', () => {
    const view = guestViewFor('closed');
    expect(view.showsTitle).toBe(false);
    expect(view.showsCountdown).toBe(false);
    expect(view.canLogin).toBe(false);
    expect(view.canRsvp).toBe(false);
    expect(view.canGuestbook).toBe(false);
    expect(view.canAlbum).toBe(false);
    expect(view.fallbackHeading).toBe('Thiệp mời đã đóng');
  });

  it('draft: Guests get no access, so no title, countdown or login', () => {
    const view = guestViewFor('draft');
    expect(view.showsTitle).toBe(false);
    expect(view.showsCountdown).toBe(false);
    expect(view.canLogin).toBe(false);
    expect(view.canRsvp).toBe(false);
    expect(view.canGuestbook).toBe(false);
    expect(view.canAlbum).toBe(false);
    expect(view.fallbackHeading).toBe('Thiệp mời chưa sẵn sàng');
  });
});
