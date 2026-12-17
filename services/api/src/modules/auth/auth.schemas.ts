import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email('E-mail inválido.').max(254),
  password: z.string().min(8, 'A senha precisa ter no mínimo 8 caracteres.').max(200),
  displayName: z.string().trim().min(1, 'Informe seu nome.').max(60),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('E-mail inválido.').max(254),
  password: z.string().min(1).max(200),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(20).max(500),
});

export const logoutSchema = z.object({
  refreshToken: z.string().min(20).max(500),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RefreshInput = z.infer<typeof refreshSchema>;
export type LogoutInput = z.infer<typeof logoutSchema>;
