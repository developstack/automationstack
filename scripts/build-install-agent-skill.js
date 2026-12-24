#!/usr/bin/env node

import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SKILLS_ROOT = join(REPO_ROOT, ".claude/skills");
const TARGET = join(REPO_ROOT, "apps/web/public/install-agent-skill.sh");

/** 设置页显示的更新日期，与脚本中的 SKILL_UPDATED_AT 相同。 */
const VERSION_TARGET = join(
	REPO_ROOT,
	"apps/web/src/components/settings/agent-setup/skill-version.json"
);
/** 装到每个 skill 目录中，用户用它查看已安装的是哪一天的版本。 */
const VERSION_FILE = "VERSION";
const UPDATED_AT_PATTERN = /^SKILL_UPDATED_AT="([^"]+)"$/m;

const SKILLS = ["testcase-authoring", "testcase-migration"];

const DEFAULT_MCP_URL = "http://localhost:3000/mcp";
const URL_PLACEHOLDER = "__MCP_URL__";

const BEGIN_MARKER = "# >>> BEGIN GENERATED SKILLS";
const END_MARKER = "# <<< END GENERATED SKILLS";

function skillFiles(skill) {
	const referencesDir = join(SKILLS_ROOT, skill, "references");
	let references = [];
	try {
		references = readdirSync(referencesDir)
			.filter((name) => name.endsWith(".md"))
			.sort();
	} catch {
		references = [];
	}
	return ["SKILL.md", ...references.map((name) => `references/${name}`)];
}

function readSkillFile(skill, relativePath) {
	const raw = readFileSync(join(SKILLS_ROOT, skill, relativePath), "utf-8");
	const text = raw.endsWith("\n") ? raw : `${raw}\n`;
	return text.replaceAll(DEFAULT_MCP_URL, URL_PLACEHOLDER);
}

function heredoc(index, content) {
	const delimiter = `TCP_SKILL_EOF_${index}`;
	if (content.split("\n").includes(delimiter)) {
		throw new Error(`heredoc 定界符 ${delimiter} 与正文冲突`);
	}
	return `\t\tcat <<'${delimiter}'\n${content}${delimiter}\n\t\t\t;;\n`;
}

function renderFileList() {
	const branches = SKILLS.map((skill) => {
		const quoted = [...skillFiles(skill), VERSION_FILE]
			.map((name) => `'${name}'`)
			.join(" ");
		return `\t\t'${skill}')\n\t\t\tprintf '%s\\n' ${quoted}\n\t\t\t;;\n`;
	}).join("");
	return [
		"# skill_file_list <skill 名>：这个 skill 由哪些文件组成（相对 skill 目录）。",
		"skill_file_list() {",
		'\tcase "$1" in',
		branches.trimEnd(),
		"\tesac",
		"}",
		"",
	].join("\n");
}

function renderFileContent(updatedAt) {
	let index = 0;
	let branches = "";
	for (const skill of SKILLS) {
		for (const relativePath of skillFiles(skill)) {
			index += 1;
			branches += `\t\t'${skill}/${relativePath}')\n`;
			branches += heredoc(index, readSkillFile(skill, relativePath));
		}
		branches += `\t\t'${skill}/${VERSION_FILE}')\n`;
		branches += `\t\tprintf '%s\\n' '${updatedAt}'\n\t\t\t;;\n`;
	}
	return [
		"# skill_file_content <skill 名> <相对路径>：把该文件的正文吐到 stdout。",
		"skill_file_content() {",
		'\tcase "$1/$2" in',
		branches.trimEnd(),
		"\tesac",
		"}",
	].join("\n");
}

function renderBlock(updatedAt) {
	return [
		BEGIN_MARKER,
		`SKILL_NAMES="${SKILLS.join(" ")}"`,
		`SKILL_UPDATED_AT="${updatedAt}"`,
		"",
		renderFileList(),
		renderFileContent(updatedAt),
		END_MARKER,
	].join("\n");
}

function spliceBlock(script, block) {
	const begin = script.indexOf(BEGIN_MARKER);
	const end = script.indexOf(END_MARKER);
	if (begin === -1 || end === -1 || end < begin) {
		throw new Error(
			`${TARGET} 里找不到成对的 GENERATED 标记，无法安全写入（标记被删了？）`
		);
	}
	return script.slice(0, begin) + block + script.slice(end + END_MARKER.length);
}

// skill 源不再进版本库（由 dev-cli 同步、已 gitignore），CI / 全新 clone 里没有它们。
function missingSkillSources() {
	return SKILLS.filter(
		(skill) => !existsSync(join(SKILLS_ROOT, skill, "SKILL.md"))
	);
}

function today() {
	// sv-SE 的日期格式是 YYYY-MM-DD，使用本机时区
	return new Date().toLocaleDateString("sv-SE");
}

/** skill 正文没有改变时保留原来的日期，改变时使用今天的日期。 */
function renderTargets(current) {
	const updatedAt = UPDATED_AT_PATTERN.exec(current)?.[1] ?? today();
	const same = spliceBlock(current, renderBlock(updatedAt));
	const date = same === current ? updatedAt : today();
	return {
		script: spliceBlock(current, renderBlock(date)),
		version: `${JSON.stringify({ updatedAt: date }, null, "\t")}\n`,
	};
}

function main() {
	const check = process.argv.includes("--check");
	const missing = missingSkillSources();
	if (missing.length > 0) {
		if (check) {
			console.log(
				`⚠️ 跳过漂移检查：找不到 skill 源（${missing.join("、")}），.claude/skills/ 由 dev-cli 同步、不在版本库内。本地同步 skill 后再跑即可校验。`
			);
			return;
		}
		throw new Error(
			`找不到 skill 源：${missing.join("、")}（先用 dev-cli 同步 .claude/skills/）`
		);
	}
	const current = readFileSync(TARGET, "utf-8");
	const next = renderTargets(current);
	const currentVersion = existsSync(VERSION_TARGET)
		? readFileSync(VERSION_TARGET, "utf-8")
		: "";

	if (current === next.script && currentVersion === next.version) {
		console.log("✅ install-agent-skill.sh 与 .claude/skills/ 一致");
		return;
	}
	if (check) {
		console.error("\n❌ install-agent-skill.sh 内嵌的 skill 正文与仓库不一致");
		console.error(
			"   跑一次 node scripts/build-install-agent-skill.js 重新生成"
		);
		process.exit(1);
	}
	writeFileSync(TARGET, next.script);
	writeFileSync(VERSION_TARGET, next.version);
	console.log("✅ 已更新 install-agent-skill.sh 内嵌的 skill 正文");
}

main();
