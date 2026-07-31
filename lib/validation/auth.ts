import { z } from "zod";

/**
 * Credentials are untrusted input from a public form, so every field is
 * validated before it reaches the database or bcrypt.
 */

/**
 * Trim and lowercase before the format check, not after. Zod applies format
 * validation in declaration order, so a pasted " Ada@Example.test " would
 * otherwise be rejected as malformed before it was ever cleaned up.
 */
const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address."));

export const signInSchema = z.object({
  email: emailField,
  password: z.string().min(1, "Enter your password."),
});

export const signUpSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter your name.")
    .max(120, "Name must be 120 characters or fewer."),
  email: emailField,
  password: z
    .string()
    .min(12, "Use at least 12 characters.")
    .max(200, "Password must be 200 characters or fewer."),
});

export type SignInInput = z.infer<typeof signInSchema>;
export type SignUpInput = z.infer<typeof signUpSchema>;
