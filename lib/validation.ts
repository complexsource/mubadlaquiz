import { z } from "zod";

export const userDetailsSchema = z.object({
  firstName: z.string().trim().min(2, "First name is required").max(80),
  lastName: z.string().trim().min(2, "Last name is required").max(80),
  email: z.string().trim().email("Enter a valid email address").max(180)
});

export const consentSchema = z.object({
  sessionId: z.string().min(1),
  userId: z.string().min(1),
  accepted: z.literal(true)
});

export const answerSchema = z.object({
  sessionId: z.string().min(1),
  userId: z.string().min(1),
  questionId: z.string().min(1),
  optionId: z.string().min(1)
});

export const finishSchema = z.object({
  sessionId: z.string().min(1),
  userId: z.string().min(1)
});

export const surveySchema = z.object({
  sessionId: z.string().min(1),
  userId: z.string().min(1),
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1),
        value: z.string().trim().min(1, "Please answer this question").max(500)
      })
    )
    .min(1)
});

export const couponCopiedSchema = z.object({
  sessionId: z.string().min(1),
  userId: z.string().min(1)
});
