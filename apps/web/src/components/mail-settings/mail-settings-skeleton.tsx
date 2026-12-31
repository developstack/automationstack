import {
	SettingsFieldsSkeleton,
	type SettingsSkeletonAction,
	type SettingsSkeletonField,
} from "@/components/settings/settings-fields-skeleton";

const SKELETON_FIELDS: readonly SettingsSkeletonField[] = [
	{ hint: false, id: "host", width: "w-full" },
	{ hint: false, id: "security", width: "w-full" },
	{ hint: false, id: "port", width: "w-full" },
	{ hint: false, id: "username", width: "w-full" },
	{ hint: true, id: "password", width: "w-full" },
	{ hint: false, id: "from", width: "w-full" },
];

const SKELETON_ACTIONS: readonly SettingsSkeletonAction[] = [
	{ id: "save", width: "w-12" },
];

export function MailSettingsSkeleton() {
	return (
		<SettingsFieldsSkeleton
			actions={SKELETON_ACTIONS}
			fields={SKELETON_FIELDS}
		/>
	);
}
