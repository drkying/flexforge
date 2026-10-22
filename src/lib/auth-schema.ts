import { z } from "zod";

export const CredentialsSchema = z.object({
  email: z.string().trim().toLowerCase().email("邮箱格式不正确").max(200),
  password: z.string().min(8, "密码至少 8 位").max(200),
});
