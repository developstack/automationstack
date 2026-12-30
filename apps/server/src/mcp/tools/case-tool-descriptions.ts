import { MAX_NEW_CASE_ATTACHMENTS } from "@automationstack/api/schemas/case";

/** 用例链接的写法。读取和写入用例的工具都要说明，格式见 packages/api/src/lib/case-link-ref.ts。 */
const CASE_LINK_SYNTAX =
	"Links between cases: the text of preconditions, step and expected can link " +
	"to another case of the SAME project. The syntax is " +
	"[@<case name>](case:<case id>), for example " +
	"[@Login succeeds](case:3f2b8c1e-5d47-4a90-9c36-1e7a2b4d6f80). In the web " +
	"page the user types @ to add a link and clicks a link to open that case. ";

export const READ_CASES_DESCRIPTION =
	"Read existing test cases of a project, with their bodies. This is the tool " +
	"to call BEFORE writing any new case: it is the only way to learn how this " +
	"project actually writes cases (step granularity, naming, how specific the " +
	"expected results are) and the only way to tell whether a case you are about " +
	"to write already exists in another wording. " +
	"Filters: moduleId (+ includeDescendants), keyword (words in the name or the body), status, " +
	"priority[], tags[] (any-of), sourceRefPrefix (prefix match on sourceRef — " +
	"use 'gen:<requirement-id>#' to list what a previous generation run produced " +
	"for that requirement). " +
	"detail: 'summary' (default) returns id/name/moduleId/priority/status/" +
	"caseType/tags/sourceRef/maintainer/updatedAt; 'full' adds preconditions and " +
	"steps, and is capped at 10 rows per page by default (20 max) because case " +
	"bodies are expensive — page through them rather than asking for everything. " +
	"Returns {detail, items[], page, pageSize, total}. " +
	CASE_LINK_SYNTAX +
	"When you read a body with such a link, the linked case is a related case or a " +
	"prerequisite: read it with get_case if you need its content. " +
	"Do not use it to check whether one specific case landed after an import — " +
	"search_cases is cheaper for that.";

export const LIST_CASE_TAGS_DESCRIPTION =
	"List every tag already used by cases in a project (deduplicated, sorted). " +
	"Call it before tagging newly written cases and reuse what is there: tags are " +
	"a free-text vocabulary, so an agent that invents its own wording each run " +
	"('登录' / '用户登录' / 'auth') quietly degrades the project's tag filter, and " +
	"cleaning that up afterwards is manual work for the user. Returns string[]. " +
	"An empty array means the project has no tags yet, not that the call failed.";

export const IMPORT_TEST_CASES_DESCRIPTION =
	"Write test cases into a project — the single write path, shared by migrating " +
	"existing cases and by cases newly designed from a requirement. At most 50 per " +
	"call; split larger sets into batches. " +
	"Each case needs a moduleId (from ensure_module_path or get_module_tree) and a " +
	"name, and should carry a stable sourceRef, unique per project: it is the " +
	"idempotency key, so a re-run updates or skips instead of duplicating. For " +
	"cases designed from a requirement, use 'gen:<requirement-id>#<slug-of-case-" +
	"name>' and agree the requirement id with the user first, so the same " +
	"requirement produces the same keys next time. " +
	"Fields: priority P0-P3 (default P2 — for newly designed cases set it " +
	"explicitly, an all-P2 batch carries no prioritisation), caseType " +
	"functional|interface|performance|security|compatibility|other, status " +
	"draft|active|deprecated, preconditions, steps [{id, step, expected, " +
	"actionScreenshots?, expectedScreenshots?}] (id must be a unique non-empty " +
	"string, e.g. a uuid), tags. " +
	"The platform sets the maintainer of a new case to the user who owns the API " +
	"token. You cannot set it, and an overwrite does not change it. " +
	CASE_LINK_SYNTAX +
	"When a case depends on or refers to another case, write such a link, not only " +
	"the name of the case. Get the real id from search_cases, read_cases or the " +
	"created[] of an earlier import; never invent an id. A case that is not in the " +
	"platform yet has no id: import it first, then import the case that links to it. " +
	"With onDuplicate 'overwrite', keep the links that are already in the text, " +
	"unless the user asks to remove them. " +
	"Screenshots: actionScreenshots and expectedScreenshots are ordered lists of " +
	"uploadToken values from create_screenshot_upload, at most 9 in each group. " +
	"Only an existing case can get screenshots. Use onDuplicate 'overwrite' and " +
	"the sourceRef of that case. A case without a sourceRef cannot get " +
	"screenshots. All uploadToken values of a row must belong to that case. " +
	"A group that you give replaces the stored group of the step. An empty list " +
	"removes all images of the group. If you do not give a group, the stored " +
	"group of a step with the same id stays. One row can refer to at most " +
	`${MAX_NEW_CASE_ATTACHMENTS} uploadToken values; write more in more calls. A bad or expired ` +
	"uploadToken, or a file that is not in storage, is an error of that row. " +
	"A skipped row writes no screenshots, and its reason says so. " +
	"Newly designed cases go in as status 'draft' (the default): the platform's " +
	"case list filters on status, so draft is where a human reviews them before " +
	"they count as the project's real coverage. Writing 'active' directly puts " +
	"unreviewed AI output into the live suite. " +
	"onDuplicate (required) decides what happens when a sourceRef already exists: " +
	"'skip' leaves the existing case untouched (use it to fill gaps), 'overwrite' " +
	"updates it through the version-snapshot pipeline so the change is revertible " +
	"(use it when the requirement changed) — note it updates content only and does " +
	"NOT move the case to a different moduleId — and 'create-anyway' creates a " +
	"second case with sourceRef forced to null, which permanently drops that case " +
	"out of the idempotency scheme; avoid it for generated cases. " +
	"Rows are validated and executed independently: a malformed or failing row is " +
	"reported in 'errors' with its index in the batch and the offending field, and " +
	"never rejects the other rows. " +
	"Result: {created[] (action created|overwritten, caseId, version), skipped[], " +
	"errors[] (index, name, sourceRef, message)}.";

export const SEARCH_CASES_DESCRIPTION =
	"Find cases of a project by words in their name, preconditions, steps or " +
	"expected results (case-insensitive substrings; %/_ are matched literally). " +
	"Separate words with spaces: a case must contain every word, in any field. " +
	"Use it before you write a case, with the business words of the requirement, " +
	"to find related cases in ALL modules, and after an import to check that a " +
	"case is there. It matches text, not meaning: if there are few hits, try " +
	"other words for the same thing. " +
	"Returns up to 'limit' summary rows (id, name, moduleId, priority, status, " +
	"caseType, sourceRef, updatedAt, match). Name hits come first, then the " +
	"newest-updated. match is null if the name contains the words; if not, it " +
	"shows where the body matches: field, stepNumber and excerpt. " +
	"It does not return full bodies. To judge if a new case duplicates a hit, " +
	"read the hit with get_case.";

export const DELETE_CASES_DESCRIPTION =
	"Permanently delete up to 100 test cases of ONE project in one call. " +
	"This is a hard delete: there is no trash and no restore, and the version " +
	"history of each case is also deleted. Call it only when the user explicitly " +
	"asks to delete these cases. Examples are duplicates and rows that an import " +
	"added by mistake. Do not delete cases as cleanup that you decide on. If the " +
	"request is not clear, ask the user which cases to delete. Get the ids from " +
	"read_cases or search_cases first. " +
	"Do not delete a case to retire it from the real suite. Instead, set its " +
	"status to 'deprecated' with change_case_status. " +
	"Other cases can link to a deleted case. These links stop working and the page " +
	"shows them as deleted. " +
	"A case that a test run uses cannot be deleted, because test runs are " +
	"permanent. The tool skips these cases and deletes the other cases in one " +
	"transaction. If an id does not exist, the tool puts it in missingIds and " +
	"continues. If the ids belong to different projects, the tool deletes nothing. " +
	"Any member of the project can call it. Split larger sets into calls of at " +
	"most 100 ids. " +
	"Returns {deleted[] (id, name), skipped[] (id, name, referencedByRunCount), " +
	"missingIds[]}. Tell the user about each skipped case and offer to set it to " +
	"'deprecated'.";

export const CHANGE_CASE_STATUS_DESCRIPTION =
	"Change the status (draft | active | deprecated) of up to 100 cases of ONE " +
	"project in one call — e.g. promote reviewed drafts to 'active', or retire " +
	"cases with 'deprecated'. Only the status changes: steps and other fields " +
	"stay as they are, and there is no version check. The call is all-or-nothing: " +
	"if any id does not exist, or the ids belong to different projects, nothing " +
	"changes. Any member of the project may call it. Split larger sets into calls " +
	"of at most 100 ids. " +
	"Every case whose status actually changes gets a new version in its history; " +
	"a case already in the target status is left alone. " +
	"Returns {changed[] (id, name, previousStatus, status, version), unchanged[] " +
	"(id, name, status)}. To undo, call again once per distinct previousStatus " +
	"with the ids that had it.";

export const MOVE_CASES_DESCRIPTION =
	"Move up to 100 test cases of ONE project into another module in one call. " +
	"Get the target moduleId from get_module_tree or ensure_module_path, and the " +
	"case ids from read_cases or search_cases. The target module must be in the " +
	"same project as the cases. The moved cases go to the end of the target " +
	"module. Cases from the same source module keep their order. Only the module " +
	"changes: the content, the status and the version history stay as they are. " +
	"A case that is already in the target module is left alone. If an id does " +
	"not exist, the tool puts it in missingIds and moves the other cases in one " +
	"transaction. If the ids belong to different projects, or the module is not " +
	"in their project, the tool moves nothing. Any member of the project can " +
	"call it. Split larger sets into calls of at most 100 ids. " +
	"Test runs that are pending review, ready or in progress also change the " +
	"module of these cases. Completed, submitted and voided test runs keep the " +
	"old module. Tell the user which test runs changed. " +
	"Returns {moved[] (id, name), unchanged[] (id, name), missingIds[], " +
	"syncedRunIds[]}.";

export const CREATE_SCREENSHOT_UPLOAD_DESCRIPTION =
	"Get an upload URL for one image of one existing case. Use it to " +
	"write action screenshots (操作截图) or expected screenshots (预期截图) of " +
	"case steps, for example when you migrate cases from Excel or XMind. Tool " +
	"arguments cannot contain image bytes, so do these three steps. " +
	"1. Call this tool with the caseId and the name, type and exact size in " +
	"bytes (sizeBytes) of the local image file. " +
	"2. Set the shell variable FILE to the path of the local file. Then run the " +
	"returned curl command. It uses curl --upload-file, which sends the " +
	"Content-Length of the file. " +
	"3. Call import_test_cases with onDuplicate 'overwrite' and the sourceRef of " +
	"the same case. Put the uploadToken in actionScreenshots or " +
	"expectedScreenshots of a step. " +
	"The upload URL accepts only the declared type and size. The storage " +
	"rejects a file of another size with HTTP 403. Thus do not change the " +
	"file after you call this tool. " +
	"Call this tool one time for each image. The upload URL expires after " +
	"expiresInSeconds (5 minutes). The uploadToken expires after " +
	"tokenExpiresInSeconds (1 hour). " +
	"The case must exist before you upload. Get its id from import_test_cases, " +
	"read_cases or search_cases. Thus a new case gets its screenshots in a second " +
	"import_test_cases call. " +
	"The limits are the same as in the web page: png, jpeg or webp, at most 10 MB " +
	"for each file, at most 9 images in each group. " +
	"Any member of the project can call it, as for import_test_cases. The " +
	"uploadToken is valid only for this case and only for the user who got it. " +
	"The platform examines the " +
	"uploaded file when import_test_cases refers to the uploadToken. " +
	"read_cases does not return screenshots. " +
	"Returns {uploadToken, uploadUrl, method, headers, expiresInSeconds, " +
	"tokenExpiresInSeconds, curl}.";
