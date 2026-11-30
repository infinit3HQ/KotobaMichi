import { Transform } from 'class-transformer';

/** Emails compare case-insensitively, so they are stored and looked up lowercased. */
export function normalizeEmail(email: string): string {
	return email.trim().toLowerCase();
}

/** Lowercases and trims an email field before validation runs. */
export const NormalizeEmail = () =>
	Transform(({ value }: { value: unknown }) =>
		typeof value === 'string' ? normalizeEmail(value) : value
	);
