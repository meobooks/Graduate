import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AlbumViewer } from './AlbumViewer.tsx';
import { loadProgress } from './progress.ts';
import type { Album } from './schema.ts';

const album = (invitationId: string): Album => ({
  invitationId,
  title: 'Album thử nghiệm',
  introduction: 'Giới thiệu',
  media: [
    { id: 'a', kind: 'image', title: 'Ảnh một', caption: 'c1', sortOrder: 1, motif: 'gate' },
    {
      id: 'b',
      kind: 'video',
      title: 'Video hai',
      caption: 'c2',
      sortOrder: 2,
      durationSeconds: 1,
      motif: 'sakura',
    },
    { id: 'c', kind: 'image', title: 'Ảnh ba', caption: 'c3', sortOrder: 3, motif: 'mountain' },
  ],
});

const counter = (text: string) => expect(screen.getByText(text)).toBeTruthy();

describe('AlbumViewer', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('shows the first media and a counter', () => {
    render(<AlbumViewer album={album('av-first')} />);
    counter('1 / 3');
    expect(screen.getByRole('button', { name: 'Mở toàn màn hình: Ảnh một' })).toBeTruthy();
  });

  it('moves forward and backward with the buttons, looping at the edges', () => {
    render(<AlbumViewer album={album('av-buttons')} />);
    fireEvent.click(screen.getByRole('button', { name: 'Ảnh trước' }));
    counter('3 / 3');
    fireEvent.click(screen.getByRole('button', { name: 'Ảnh sau' }));
    counter('1 / 3');
  });

  it('moves with the arrow keys on the carousel', () => {
    render(<AlbumViewer album={album('av-keys')} />);
    const stage = screen.getByRole('region', { name: 'Album kỷ niệm' });
    fireEvent.keyDown(stage, { key: 'ArrowRight' });
    counter('2 / 3');
    fireEvent.keyDown(stage, { key: 'ArrowLeft' });
    counter('1 / 3');
  });

  it('jumps to a side card when it is tapped', () => {
    render(<AlbumViewer album={album('av-side')} />);
    fireEvent.click(screen.getByRole('button', { name: 'Chuyển đến: Ảnh ba' }));
    counter('3 / 3');
  });

  it('shows the video progress and the play control on a centre video', () => {
    render(<AlbumViewer album={album('av-video')} />);
    fireEvent.click(screen.getByRole('button', { name: 'Ảnh sau' }));
    expect(screen.getByRole('progressbar', { name: 'Tiến độ video (mẫu)' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tạm dừng' })).toBeTruthy();
    expect(screen.getByText('Video · tắt tiếng')).toBeTruthy();
  });

  it('opens fullscreen from the centre item and closes it with the button', () => {
    render(<AlbumViewer album={album('av-full')} />);
    fireEvent.click(screen.getByRole('button', { name: 'Mở toàn màn hình: Ảnh một' }));
    expect(screen.getByRole('dialog', { name: 'Xem toàn màn hình: Ảnh một' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Đóng' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('closes fullscreen with Escape', () => {
    render(<AlbumViewer album={album('av-esc')} />);
    fireEvent.click(screen.getByRole('button', { name: 'Mở toàn màn hình: Ảnh một' }));
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('auto-advance is off by default and can be switched on', () => {
    render(<AlbumViewer album={album('av-switch')} />);
    const toggle = screen.getByRole('switch');
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-checked')).toBe('true');
  });

  it('advances an image after 7 seconds when auto-advance is on', () => {
    vi.useFakeTimers();
    render(<AlbumViewer album={album('av-timer')} />);
    fireEvent.click(screen.getByRole('switch'));
    counter('1 / 3');
    act(() => {
      vi.advanceTimersByTime(7000);
    });
    counter('2 / 3');
  });

  it('saves the current media and auto-advance preference per invitation', () => {
    render(<AlbumViewer album={album('av-save')} />);
    fireEvent.click(screen.getByRole('button', { name: 'Ảnh sau' }));
    fireEvent.click(screen.getByRole('switch'));
    expect(loadProgress('av-save')).toMatchObject({ currentId: 'b', autoAdvance: true });
  });

  it('resumes where the Guest left off', () => {
    const first = render(<AlbumViewer album={album('av-resume')} />);
    fireEvent.click(screen.getByRole('button', { name: 'Ảnh sau' }));
    first.unmount();
    render(<AlbumViewer album={album('av-resume')} />);
    counter('2 / 3');
  });
});
