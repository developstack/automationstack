ALTER TABLE "projects" ADD COLUMN "created_by" uuid;--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- 以前的项目：创建人的成员记录与项目在同一个事务中写入，两个 created_at 完全相同。
UPDATE "projects" SET "created_by" = "project_members"."user_id" FROM "project_members" WHERE "project_members"."project_id" = "projects"."id" AND "project_members"."created_at" = "projects"."created_at";
