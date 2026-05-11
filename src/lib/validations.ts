import { z } from "zod";
import { Category } from "@prisma/client";

const imagePathSchema = z
  .string()
  .refine((value) => value.startsWith("/") || /^https?:\/\//i.test(value), { message: "Cover image must be a relative path or full URL." });

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const deviceSchema = z.object({
  name: z.string().min(2),
  slug: z.string().min(2),
  brandId: z.string().min(1),
  category: z.nativeEnum(Category).default(Category.MOBILE_DEVICES),
  price: z.number().int().nonnegative().nullable().optional(),
  images: z.array(z.string()).default([]),
  mainImage: z.string().nullable().optional(),
  releaseDate: z.string().datetime().optional(),
  announcedDate: z.string().datetime().optional(),
  displaySpecs: z.record(z.string(), z.unknown()).optional(),
  performanceSpecs: z.record(z.string(), z.unknown()).optional(),
  cameraSpecs: z.record(z.string(), z.unknown()).optional(),
  batterySpecs: z.record(z.string(), z.unknown()).optional(),
  connectivitySpecs: z.record(z.string(), z.unknown()).optional(),
  designSpecs: z.record(z.string(), z.unknown()).optional(),
  softwareSpecs: z.record(z.string(), z.unknown()).optional(),
  fullSpecs: z.record(z.string(), z.record(z.string(), z.unknown())).optional(),
  specialFeatures: z.array(z.string()).default([]),
});

export const reviewSchema = z.object({
  deviceId: z.string(),
  overallRating: z.number().int().min(1).max(5),
  designRating: z.number().int().min(1).max(5).optional(),
  performanceRating: z.number().int().min(1).max(5).optional(),
  cameraRating: z.number().int().min(1).max(5).optional(),
  batteryRating: z.number().int().min(1).max(5).optional(),
  valueRating: z.number().int().min(1).max(5).optional(),
  title: z.string().min(3),
  content: z.string().min(20),
  pros: z.array(z.string()).default([]),
  cons: z.array(z.string()).default([]),
});

export const articleSchema = z.object({
  title: z.string().min(5),
  slug: z.string().min(3),
  content: z.string().min(20),
  excerpt: z.string().optional(),
  coverImage: imagePathSchema.optional().or(z.literal("")),
  category: z.enum(["NEWS", "REVIEW", "RUMOR", "GUIDE", "COMPARISON", "LAUNCH_EVENT"]),
  tags: z.array(z.string()).default([]),
  metaTitle: z.string().optional(),
  metaDescription: z.string().optional(),
  published: z.boolean().default(false),
});

export const brandSchema = z.object({
  name: z.string().min(2),
  slug: z.string().min(2),
  description: z.string().optional(),
  website: z.string().url().optional(),
  logo: z.string().optional(),
});

export const articleCommentSchema = z.object({
  content: z.string().trim().min(8).max(1500),
});

export const signUpSchema = z
  .object({
    name: z.string().trim().min(2).max(60),
    email: z.string().trim().email(),
    password: z.string().min(8).max(128),
    confirmPassword: z.string().min(8).max(128),
  })
  .superRefine((value, ctx) => {
    if (value.password !== value.confirmPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["confirmPassword"],
        message: "Passwords do not match.",
      });
    }
  });

