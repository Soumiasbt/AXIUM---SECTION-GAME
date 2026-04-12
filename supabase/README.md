# Supabase setup

1. Create a Supabase project.
2. Open the SQL editor.
3. Run `supabase/migrations/20260411_axium_public_app.sql`.
4. Copy `.env.example` to `.env` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
5. Restart the Vite dev server.

The app will then persist:
- ideas submitted to the wall
- quiz attempts and answers
- applause toggles
- navigation and other tracked UI interactions