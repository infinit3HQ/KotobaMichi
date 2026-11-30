-- Holds the password of a repeat sign-up until its verification link is opened.
ALTER TABLE "email_verification_tokens" ADD COLUMN IF NOT EXISTS "pending_password_hash" text;
