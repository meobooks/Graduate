import { beforeEach, describe, expect, it } from 'vitest';
import { fetchMemories, mockControls, submitMemories, withdrawSubmission } from './mockApi.ts';

describe('mock memories API', () => {
  beforeEach(() => {
    mockControls.reset();
    mockControls.setLatency(0);
  });

  it('returns data that satisfies the Guest-facing schema', async () => {
    const data = await fetchMemories('demo');
    expect(data.approved.length).toBeGreaterThan(0);
    expect(data.submissionOpen).toBe(true);
  });

  it('adds a pending submission, and a failure changes nothing', async () => {
    const before = (await fetchMemories('demo')).mine.length;
    mockControls.failNext('submit');
    await expect(submitMemories('demo', 2)).rejects.toThrow();
    expect((await fetchMemories('demo')).mine).toHaveLength(before);

    await submitMemories('demo', 2);
    const mine = (await fetchMemories('demo')).mine;
    expect(mine).toHaveLength(before + 1);
    expect(mine.at(-1)).toMatchObject({ status: 'pending', imageCount: 2 });
  });

  it('withdraws only a pending submission', async () => {
    await withdrawSubmission('demo', 'm1');
    expect((await fetchMemories('demo')).mine.map((item) => item.id)).toEqual(['m2']);
    await expect(withdrawSubmission('demo', 'm2')).rejects.toThrow();
  });

  it('can fail the load once, then recover', async () => {
    mockControls.failNext('load');
    await expect(fetchMemories('demo')).rejects.toThrow();
    await expect(fetchMemories('demo')).resolves.toBeDefined();
  });
});
