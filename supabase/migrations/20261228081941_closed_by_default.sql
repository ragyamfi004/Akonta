-- Closed by default: Supabase gives visitors and signed-in people broad rights on every new table and function in "public".
-- Akontaa takes them back on each table it makes. This takes back the habit itself, so a table added later and forgotten
-- is closed until somebody opens it on purpose. Nothing that already exists changes.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated;
alter default privileges revoke execute on functions from public; -- PostgreSQL's own habit: this one can't be set for one schema only
