-- Harden table privileges and enforce Row Level Security on MR1 Islamic tables.
-- 1. Remove unnecessary direct table grants from anon (public/unauthenticated role)
-- 2. Restrict authenticated role to minimal data privileges governed by RLS
-- 3. Enable FORCE ROW LEVEL SECURITY on both user tables

REVOKE ALL ON TABLE public.profiles FROM anon;
REVOKE ALL ON TABLE public.user_state FROM anon;

REVOKE TRUNCATE, TRIGGER, REFERENCES ON TABLE public.profiles FROM authenticated;
REVOKE TRUNCATE, TRIGGER, REFERENCES ON TABLE public.user_state FROM authenticated;

GRANT SELECT, INSERT, UPDATE ON TABLE public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_state TO authenticated;

ALTER TABLE public.profiles FORCE ROW LEVEL SECURITY;
ALTER TABLE public.user_state FORCE ROW LEVEL SECURITY;
