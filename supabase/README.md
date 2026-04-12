# Supabase setup

1. Create a Supabase project.
2. Open the SQL editor.
3. Run every SQL file in `supabase/migrations` in filename order.
4. Copy `.env.example` to `.env` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
5. Restart the Vite dev server.

If you already ran the initial schema before `2026-04-12`, also run:
- `supabase/migrations/20260412_fix_rpc_column_ambiguity.sql`

The app will then persist:
- ideas submitted to the wall
- quiz attempts and answers
- applause toggles
- navigation and other tracked UI interactions
