import { memoriesSchema, type ApprovedMemory, type Memories, type MySubmission } from './schema.ts';

// In-memory stand-in for the future Edge Function. It is the only place that fakes data, so it
// can be replaced without touching the UI. No Supabase, no Storage, no real media handling.

const svg = (fill: string, accent: string, label: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="${fill}"/><circle cx="320" cy="70" r="36" fill="${accent}" opacity=".6"/><text x="24" y="270" font-family="sans-serif" font-size="22" fill="#432c26">${label}</text></svg>`,
  )}`;

const image = (n: number, fill: string, accent: string) => ({
  id: `img-${n}`,
  src: svg(fill, accent, `Ảnh mẫu ${n}`),
  alt: `Ảnh kỷ niệm mẫu ${n}`,
});

const seedApproved = (): ApprovedMemory[] => [
  { id: 'a1', images: [image(1, '#fde4eb', '#f5bccb'), image(2, '#fff6ec', '#b87485')] },
  { id: 'a2', images: [image(3, '#f5bccb', '#fff6ec')] },
  { id: 'a3', images: [image(4, '#fff6ec', '#f5bccb'), image(5, '#fde4eb', '#99495f')] },
];

const seedMine = (): MySubmission[] => [
  { id: 'm1', status: 'pending', imageCount: 2 },
  { id: 'm2', status: 'rejected', imageCount: 1 },
];

let state = { approved: seedApproved(), mine: seedMine(), submissionOpen: true };
let latencyMs = 250;
const failures = { load: 0, submit: 0, withdraw: 0 };
let counter = 0;

export type MockFailure = keyof typeof failures;

/** Test and demo controls. `?mock=load-error-once` etc. in the URL fails the first call. */
export const mockControls = {
  reset() {
    state = { approved: seedApproved(), mine: seedMine(), submissionOpen: true };
    failures.load = failures.submit = failures.withdraw = 0;
    counter = 0;
  },
  setLatency: (ms: number) => void (latencyMs = ms),
  failNext: (kind: MockFailure, times = 1) => void (failures[kind] = times),
  setSubmissionOpen: (open: boolean) => void (state.submissionOpen = open),
  setApproved(list: ApprovedMemory[]) {
    state.approved = list;
  },
  setMine(list: MySubmission[]) {
    state.mine = list;
  },
};

if (typeof location !== 'undefined') {
  const flag = new URLSearchParams(location.search).get('mock');
  if (flag === 'load-error-once') failures.load = 1;
  if (flag === 'submit-error-once') failures.submit = 1;
  if (flag === 'empty') {
    state.approved = [];
    state.mine = [];
  }
  if (flag === 'submissions-off') state.submissionOpen = false;
}

const wait = () => new Promise<void>((resolve) => setTimeout(resolve, latencyMs));

async function step(kind: MockFailure) {
  await wait();
  if (failures[kind] > 0) {
    failures[kind] -= 1;
    throw new Error(`mock ${kind} failure`);
  }
}

export async function fetchMemories(_invitationId: string): Promise<Memories> {
  await step('load');
  return memoriesSchema.parse(structuredClone(state));
}

/** Only the file count crosses the boundary; the mock stores no file content. */
export async function submitMemories(_invitationId: string, fileCount: number): Promise<void> {
  await step('submit');
  counter += 1;
  state.mine = [...state.mine, { id: `new-${counter}`, status: 'pending', imageCount: fileCount }];
}

export async function withdrawSubmission(_invitationId: string, id: string): Promise<void> {
  await step('withdraw');
  const target = state.mine.find((item) => item.id === id);
  if (target?.status !== 'pending') throw new Error('only a pending submission can be withdrawn');
  // A withdrawn submission leaves the Guest's list; the status name is still PROPOSED.
  state.mine = state.mine.filter((item) => item.id !== id);
}
