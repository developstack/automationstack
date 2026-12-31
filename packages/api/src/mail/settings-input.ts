import { z } from "zod";

import { optionalText, secretUpdateSchema } from "../settings/input";

const MAX_HOST_LENGTH = 253;
const MAX_PORT = 65_535;
const MAX_USERNAME_LENGTH = 256;
const MAX_PASSWORD_LENGTH = 512;
const MAX_FROM_NAME_LENGTH = 64;
const MAX_ADDRESS_LENGTH = 254;
/** 主机名或 IP 地址，不带协议和端口。 */
export const MAIL_HOST_PATTERN = /^[A-Za-z0-9._-]+$/;

export const saveMailSettingsSchema = z.object({
	fromAddress: z
		.string()
		.trim()
		.max(MAX_ADDRESS_LENGTH)
		.pipe(z.email("发件邮箱格式不正确")),
	fromName: optionalText(MAX_FROM_NAME_LENGTH),
	host: z
		.string()
		.trim()
		.min(1)
		.max(MAX_HOST_LENGTH)
		.regex(MAIL_HOST_PATTERN, "SMTP 服务器只填写主机名，例如 smtp.example.com"),
	password: secretUpdateSchema(z.string().min(1).max(MAX_PASSWORD_LENGTH)),
	port: z.int().min(1).max(MAX_PORT),
	security: z.enum(["tls", "starttls", "none"]),
	username: optionalText(MAX_USERNAME_LENGTH),
});

export type SaveMailSettingsInput = z.output<typeof saveMailSettingsSchema>;
