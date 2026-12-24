import { MAX_PASSWORD_LENGTH } from "@automationstack/db/password";
import {
	createVaultEntry,
	getVaultEntry,
	listVaultEntries,
	removeVaultEntry,
	type SaveVaultEntryResult,
	updateVaultEntry,
} from "@automationstack/db/repositories/vault-entries-repository";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import { verifyOwnPassword } from "../auth/verify-own-password";
import { protectedProcedure, requireProjectMember } from "../index";
import { TOO_MANY_LOGIN_ATTEMPTS_MESSAGE } from "../lib/login-rate-limit";
import {
	nextVaultValue,
	sealVaultValue,
	type VaultValueResult,
} from "../lib/vault-value";
import {
	createVaultEntrySchema,
	updateVaultEntrySchema,
	vaultEntryRefSchema,
} from "../schemas/vault";
import { openSecret } from "../settings/secrets";

const notFound = () =>
	new ORPCError("NOT_FOUND", { message: "条目不存在，可能已被删除" });

const badRequest = (message: string) =>
	new ORPCError("BAD_REQUEST", { message });

function unwrapValue(result: VaultValueResult) {
	if (result.kind === "master-key-missing") {
		throw new ORPCError("PRECONDITION_FAILED", {
			message:
				"不能保存隐藏的值：服务端没有配置 SECRET_ENCRYPTION_KEY，请联系管理员",
		});
	}
	if (result.kind === "value-required") {
		throw badRequest("把隐藏改为明文时，必须重新填写值");
	}
	return result.columns;
}

function unwrapSaved(result: SaveVaultEntryResult): { id: string } {
	if (result.kind === "not-found") {
		throw notFound();
	}
	if (result.kind === "name-taken") {
		throw new ORPCError("CONFLICT", { message: "这个项目中已有同名的条目" });
	}
	return { id: result.id };
}

/** 项目 Vault（ADR 0013）。项目成员可以查看和修改；隐藏的值只能通过 reveal 读取。 */
export const vaultRouter = {
	create: protectedProcedure
		.input(createVaultEntrySchema)
		.use(requireProjectMember)
		.handler(async ({ context, input: { type, value, ...fields } }) => {
			const columns = unwrapValue(await sealVaultValue(type, value));
			return unwrapSaved(
				await createVaultEntry({
					...fields,
					...columns,
					actorId: context.user.id,
				})
			);
		}),
	list: protectedProcedure
		.input(z.object({ projectId: z.uuid() }))
		.use(requireProjectMember)
		.handler(({ input }) => listVaultEntries(input.projectId)),
	remove: protectedProcedure
		.input(vaultEntryRefSchema)
		.use(requireProjectMember)
		.handler(async ({ input }) => {
			if (!(await removeVaultEntry(input))) {
				throw notFound();
			}
			return { id: input.id };
		}),
	/**
	 * 读取一个隐藏条目的值。每次都要输入当前用户的登录密码。
	 * 密码错误时返回 BAD_REQUEST，不返回 UNAUTHORIZED：前端把 UNAUTHORIZED 当作会话过期。
	 */
	reveal: protectedProcedure
		.input(
			vaultEntryRefSchema.extend({
				password: z.string().min(1).max(MAX_PASSWORD_LENGTH),
			})
		)
		.use(requireProjectMember)
		.handler(async ({ context, input }) => {
			const check = await verifyOwnPassword(context.user, input.password, null);
			if (check.kind === "rate-limited") {
				throw new ORPCError("TOO_MANY_REQUESTS", {
					message: TOO_MANY_LOGIN_ATTEMPTS_MESSAGE,
				});
			}
			if (check.kind !== "ok") {
				throw badRequest(
					check.kind === "wrong" ? "密码错误" : "该账号没有本地密码，不能查看"
				);
			}
			const entry = await getVaultEntry(input);
			if (entry === null) {
				throw notFound();
			}
			if (entry.value !== null) {
				return { value: entry.value };
			}
			const { secret } = await openSecret(entry.valueCipher);
			if (secret.value === null) {
				throw new ORPCError("PRECONDITION_FAILED", {
					message:
						"不能解密这个值：服务端的 SECRET_ENCRYPTION_KEY 缺失或已更换",
				});
			}
			return { value: secret.value };
		}),
	update: protectedProcedure
		.input(updateVaultEntrySchema)
		.use(requireProjectMember)
		.handler(async ({ context, input: { type, value, ...fields } }) => {
			const current = await getVaultEntry(fields);
			if (current === null) {
				throw notFound();
			}
			const columns = unwrapValue(await nextVaultValue(current, type, value));
			return unwrapSaved(
				await updateVaultEntry({
					...fields,
					...columns,
					actorId: context.user.id,
				})
			);
		}),
};
