-- ADR 0017：平台角色增加测试和开发，代替普通用户。
-- 改名后，现有的普通用户、没有接受的邀请和 users.role 的默认值都成为 tester。
ALTER TYPE "public"."user_role" RENAME VALUE 'member' TO 'tester';--> statement-breakpoint
ALTER TYPE "public"."user_role" ADD VALUE 'developer';
