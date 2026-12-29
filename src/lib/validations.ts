import { z } from "zod";

export const signupSchema = z.object({
  fullName: z.string().min(2).max(80),
  email: z.string().email().max(160),
  phone: z
    .string()
    .regex(/^(\+27|0)[6-8][0-9]{8}$/, "Enter a valid South African mobile number")
    .optional()
    .or(z.literal("")),
  role: z.enum(["BUYER", "WORKER"]),
  password: z.string().min(8).max(128),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const gigCreateSchema = z.object({
  title: z.string().min(4).max(90),
  category: z.string().min(2).max(60),
  description: z.string().min(10).max(2000),
  suburb: z.string().min(2).max(80),
  address: z.string().min(4).max(200),
  scheduledAt: z.string().min(4).max(40),
  durationHours: z.coerce.number().int().min(1).max(120),
  budgetCents: z.number().int().min(1000).max(100_000_000),
});

export const applicationSchema = z.object({
  gigId: z.string().min(1),
  note: z.string().max(200).optional().or(z.literal("")),
});

export const pinSchema = z.object({
  gigId: z.string().min(1),
  pin: z.string().regex(/^\d{4}$/, "Enter the 4-digit completion PIN"),
});

export const reviewSchema = z.object({
  gigId: z.string().min(1),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().max(500).optional().or(z.literal("")),
});

export const workerProfileSchema = z.object({
  fullName: z.string().min(2).max(80),
  phone: z
    .string()
    .regex(/^(\+27|0)[6-8][0-9]{8}$/, "Enter a valid South African mobile number")
    .optional()
    .or(z.literal("")),
  suburb: z.string().min(2).max(80),
  city: z.string().min(2).max(80),
  bio: z.string().max(600).optional().or(z.literal("")),
  categories: z.array(z.string().min(1)).min(1).max(8),
  idNumber: z
    .string()
    .regex(/^\d{13}$/, "Enter the 13 digits of your SA ID number"),
  bankName: z.string().min(2).max(60),
  bankAccountNumber: z.string().regex(/^\d{5,12}$/, "Enter a valid account number"),
  bankBranchCode: z.string().regex(/^\d{6}$/, "Enter the 6-digit branch code"),
});

export const payoutSchema = z.object({
  amountCents: z.number().int().min(1000).max(100_000_000),
});

export const adminVerificationSchema = z.object({
  userId: z.string().min(1),
  action: z.enum(["APPROVE", "REJECT"]),
  notes: z.string().max(500).optional().or(z.literal("")),
});

export const adminDisputeSchema = z.object({
  gigId: z.string().min(1),
  action: z.enum(["REFUND_BUYER", "RELEASE_TO_WORKER"]),
  notes: z.string().max(500).optional().or(z.literal("")),
});

export const adminPayoutSchema = z.object({
  payoutId: z.string().min(1),
  action: z.enum(["MARK_PAID", "REJECT"]),
  eftReference: z
    .string()
    .min(3)
    .max(80)
    .optional()
    .or(z.literal("")),
});
