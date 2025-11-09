export function normalizePhone(str: string): string {
	const trimmed = str.trim()
	if (!trimmed.startsWith('+')) {
		throw new Error("Phone must be in E.164 format, e.g. +48123456789");
	}
	return trimmed.replace(/\s+/g, "");
}