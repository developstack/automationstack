import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import { flattenWithCoverage } from "./module-coverage";
import {
	type ApiClient,
	jsonResult,
	safeToolCall,
	type ToolResult,
} from "./tool-helpers";

const DELETE_MODULE_DESCRIPTION =
	"Permanently delete one module (用例模块) of a project. All its submodules, " +
	"all cases in them and the version history of these cases are deleted too. " +
	"This is a hard delete: there is no trash and no restore. Call it only when " +
	"the user explicitly asks to delete this module. Do not delete modules as " +
	"cleanup that you decide on. Get the moduleId from get_module_tree. " +
	"If the module contains submodules or cases, the first call deletes nothing " +
	"and returns an error with the counts. Tell the user the module name and " +
	"the counts, and ask for confirmation. After the user confirms, call the " +
	"tool again with deleteContents: true. To keep the cases, move them first " +
	"with move_cases. " +
	"If a test run uses a case in the module and the case is not 'deprecated', " +
	"nothing is deleted. Then offer to set these cases to 'deprecated' with " +
	"change_case_status, and call the tool again. Test runs that used these " +
	"cases still show them. Any member of the project can call it. " +
	"Returns {deleted: {id, name}, deletedCaseCount, deletedSubmoduleCount}.";

const deleteModuleInput = {
	deleteContents: z
		.boolean()
		.optional()
		.describe(
			"Set to true only after the user confirms that the submodules and cases in the module are deleted too."
		),
	moduleId: z.uuid().describe("Id of the module to delete."),
	projectId: z.uuid().describe("Id of the project that contains the module."),
};

interface DeleteModuleInput {
	deleteContents?: boolean;
	moduleId: string;
	projectId: string;
}

interface ModuleRef {
	id: string;
	parentId: string | null;
}

/** 一个模块下所有层级的子模块数，不包括它自己。 */
function countSubmodules(modules: readonly ModuleRef[], id: string): number {
	const children = modules.filter((module) => module.parentId === id);
	return children.reduce(
		(total, child) => total + 1 + countSubmodules(modules, child.id),
		0
	);
}

async function deleteModule(
	client: ApiClient,
	{ deleteContents, moduleId, projectId }: DeleteModuleInput
): Promise<ToolResult> {
	const [tree, coverage] = await Promise.all([
		client.modules.tree({ projectId }),
		client.projectStats.coverage({ projectId }),
	]);
	const modules = flattenWithCoverage(tree, coverage.modules);
	const target = modules.find((module) => module.id === moduleId);
	if (target === undefined) {
		throw new Error("模块不存在或不属于该项目");
	}
	const { caseCount, id, name } = target;
	const submoduleCount = countSubmodules(modules, id);
	if (caseCount + submoduleCount > 0 && deleteContents !== true) {
		throw new Error(
			`没有删除：模块「${name}」中有 ${submoduleCount} 个子模块和 ${caseCount} 条用例，它们会一起永久删除，不能恢复。请先让用户确认，然后用 deleteContents: true 再调用一次`
		);
	}
	await client.modules.remove({ id });
	return jsonResult({
		deleted: { id, name },
		deletedCaseCount: caseCount,
		deletedSubmoduleCount: submoduleCount,
	});
}

export function registerDeleteModuleTool(
	server: McpServer,
	client: ApiClient
): void {
	server.registerTool(
		"delete_module",
		{ description: DELETE_MODULE_DESCRIPTION, inputSchema: deleteModuleInput },
		(input) => safeToolCall(() => deleteModule(client, input))
	);
}
