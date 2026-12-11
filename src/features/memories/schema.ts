import { z } from 'zod';

// Guest-facing view models. They are strict on purpose: PRODUCT_SPEC section 10 says senders
// and send dates are never shown, so a field such as guest_id or created_at must fail parsing.
const imageSchema = z.strictObject({
  id: z.string().min(1),
  src: z.string().min(1),
  alt: z.string(),
});

/** An Approved submission as every permitted Guest sees it. Order of the list is sort order. */
export const approvedMemorySchema = z.strictObject({
  id: z.string().min(1),
  images: z.array(imageSchema).min(1),
});

// Only the statuses CONFIRMED in PRODUCT_SPEC section 10. `withdrawn` and `deleted` are
// PROPOSED names, so a withdrawn submission is simply absent from the Guest's own list.
export const submissionStatusSchema = z.enum(['pending', 'approved', 'rejected']);

/** A submission as its own sender sees it. No rejection reason: showing it is not confirmed. */
export const mySubmissionSchema = z.strictObject({
  id: z.string().min(1),
  status: submissionStatusSchema,
  imageCount: z.number().int().nonnegative(),
});

export const memoriesSchema = z.strictObject({
  approved: z.array(approvedMemorySchema),
  mine: z.array(mySubmissionSchema),
  /** The Owner's on/off switch for submissions (memories_submission_open). */
  submissionOpen: z.boolean(),
});

export type ApprovedMemory = z.infer<typeof approvedMemorySchema>;
export type MySubmission = z.infer<typeof mySubmissionSchema>;
export type SubmissionStatus = z.infer<typeof submissionStatusSchema>;
export type Memories = z.infer<typeof memoriesSchema>;

export const submissionStatusLabels: Record<SubmissionStatus, string> = {
  pending: 'Chờ duyệt',
  approved: 'Đã duyệt',
  rejected: 'Không được duyệt',
};
