import { z } from 'zod';

// Category enum matching database
export const categories = [
  'Produce',
  'Meat',
  'Canned/Jarred',
  'Pasta/Sauce',
  'International',
  'Dry Goods',
  'Snacks',
  'Frozen',
  'Dairy/Eggs',
  'Bakery',
  'Cleaning',
  'Other',
] as const;

export type ItemCategory = (typeof categories)[number];

// Validation schemas
export const itemNameSchema = z
  .string()
  .trim()
  .min(1, 'Item name is required')
  .max(100, 'Item name must be less than 100 characters')
  .regex(/^[a-zA-Z0-9\s\-\_\,\.]+$/, 'Only alphanumeric characters, spaces, hyphens, underscores, commas, and periods allowed');

export const amountSchema = z
  .string()
  .trim()
  .min(1, 'Amount is required')
  .max(50, 'Amount must be less than 50 characters')
  .regex(/^[a-zA-Z0-9\s\-\_\/\.]+$/, 'Only alphanumeric characters, spaces, hyphens, underscores, slashes, and periods allowed');

export const locationSchema = z
  .string()
  .trim()
  .min(1, 'Location is required')
  .max(100, 'Location must be less than 100 characters')
  .regex(/^[a-zA-Z0-9\s\-\_]+$/, 'Only alphanumeric characters, spaces, hyphens, and underscores allowed');

export const categorySchema = z.enum(categories);

export const emailSchema = z
  .string()
  .trim()
  .email('Invalid email address')
  .max(255, 'Email must be less than 255 characters');

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be less than 128 characters')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

// Form schemas
export const captureItemSchema = z.object({
  itemName: itemNameSchema,
  amount: amountSchema,
  category: categorySchema,
});

export const storingUpdateSchema = z.object({
  location: locationSchema,
  hasExpiration: z.boolean(),
  expiryDate: z.date().optional(),
  stockLevel: z.enum(['0', '1']).transform(val => parseInt(val)),
});

export const authSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
});

export type CaptureItemFormData = z.infer<typeof captureItemSchema>;
export type StoringUpdateFormData = z.infer<typeof storingUpdateSchema>;
export type AuthFormData = z.infer<typeof authSchema>;
