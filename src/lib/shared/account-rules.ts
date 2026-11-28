import { z } from "zod";

export const profileSchema = z.object({
  full_name: z.string().trim().min(2, "Enter your full name.").max(100),
  professional_category: z.enum(["law_student", "lawyer"]),
  institution: z.string().trim().max(200),
  theme: z.enum(["light", "dark", "system"]),
});
export const passwordSchema = z.string().min(10, "Use at least 10 characters.").max(128).regex(/[A-Z]/, "Include an uppercase letter.").regex(/[a-z]/, "Include a lowercase letter.").regex(/[0-9]/, "Include a number.");
export const registrationSchema = profileSchema.omit({ theme: true }).extend({ email: z.string().trim().email().max(255), password: passwordSchema, confirmPassword: z.string() }).refine((v) => v.password === v.confirmPassword, { message: "Passwords do not match.", path: ["confirmPassword"] });
export function counselGreeting(name: string, category: string) {
  const firstName = name.trim().split(/\s+/)[0] || "";
  return `Welcome, ${category === "lawyer" ? "Learned" : "Learning"} Counsel${firstName ? ` ${firstName}` : ""}.`;
}
export function validateDocument(file: { size: number; name: string; type: string }) {
  if (file.size < 1 || file.size > 10 * 1024 * 1024) throw new Error("Choose a non-empty file smaller than 10 MB.");
  if (!/\.(pdf|txt|md)$/i.test(file.name) || !["application/pdf", "text/plain", "text/markdown", ""].includes(file.type)) throw new Error("Choose a PDF, TXT or Markdown document.");
}