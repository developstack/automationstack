import type { RouterClient } from "@orpc/server";

import { publicProcedure } from "../index";
import { apiTokensRouter } from "./api-tokens";
import { authRouter } from "./auth";
import { caseAttachmentsRouter } from "./case-attachments";
import { casesRouter } from "./cases";
import { mailSettingsRouter } from "./mail-settings";
import { mindmapRouter } from "./mindmap";
import { modulesRouter } from "./modules";
import { passwordResetRouter } from "./password-reset";
import { profileRouter } from "./profile";
import { projectMembersRouter } from "./project-members";
import { projectSettingsRouter } from "./project-settings";
import { projectStatsRouter } from "./project-stats";
import { projectsRouter } from "./projects";
import { storageSettingsRouter } from "./storage-settings";
import { testRunAttachmentsRouter } from "./test-run-attachments";
import { testRunsRouter } from "./test-runs";
import { userInvitationsRouter } from "./user-invitations";
import { usersRouter } from "./users";
import { vaultRouter } from "./vault";

export const appRouter = {
	apiTokens: apiTokensRouter,
	auth: authRouter,
	caseAttachments: caseAttachmentsRouter,
	cases: casesRouter,
	healthCheck: publicProcedure.handler(() => "OK"),
	mailSettings: mailSettingsRouter,
	mindmap: mindmapRouter,
	modules: modulesRouter,
	passwordReset: passwordResetRouter,
	profile: profileRouter,
	projectMembers: projectMembersRouter,
	projectSettings: projectSettingsRouter,
	projectStats: projectStatsRouter,
	projects: projectsRouter,
	storageSettings: storageSettingsRouter,
	testRunAttachments: testRunAttachmentsRouter,
	testRuns: testRunsRouter,
	userInvitations: userInvitationsRouter,
	users: usersRouter,
	vault: vaultRouter,
};
export type AppRouter = typeof appRouter;
export type AppRouterClient = RouterClient<typeof appRouter>;
