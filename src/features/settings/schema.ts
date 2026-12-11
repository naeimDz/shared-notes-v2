import { z } from 'zod';

export const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Display name must be at least 2 characters')
    .max(80, 'Display name must be 80 characters or fewer'),
  bio: z
    .string()
    .trim()
    .max(280, 'Bio must be 280 characters or fewer')
    .optional()
    .default(''),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
