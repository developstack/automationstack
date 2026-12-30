import {
	MAX_PASSWORD_LENGTH,
	MIN_PASSWORD_LENGTH,
} from "@automationstack/db/password";
import { z } from "zod";

const MIN_USERNAME_LENGTH = 2;
const MAX_USERNAME_LENGTH = 32;
const USERNAME_PATTERN = /^\S+$/;
const MAX_EMAIL_LENGTH = 254;
const MAX_LINK_TOKEN_LENGTH = 128;

export const usernameSchema = z
	.string()
	.trim()
	.min(MIN_USERNAME_LENGTH)
	.max(MAX_USERNAME_LENGTH)
	.regex(USERNAME_PATTERN, "用户名不能包含空格");

export const passwordSchema = z
	.string()
	.min(MIN_PASSWORD_LENGTH)
	.max(MAX_PASSWORD_LENGTH);

/** 邮箱统一保存为小写，所以查找时不区分大小写。 */
export const emailSchema = z
	.string()
	.trim()
	.toLowerCase()
	.max(MAX_EMAIL_LENGTH)
	.pipe(z.email("邮箱格式不正确"));

/** 邮件链接中的 token。空字符串按无效的链接处理。 */
export const linkTokenSchema = z.string().max(MAX_LINK_TOKEN_LENGTH);
