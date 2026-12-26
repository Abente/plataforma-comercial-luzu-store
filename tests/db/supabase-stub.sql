-- Imita lo que Supabase trae de fábrica, incluidos sus permisos amplios por defecto:
-- así se prueba que la migración los cierra. luzu_app equivale a su usuario "postgres", que no es superusuario.
create role anon nologin;
create role authenticated nologin;
create role luzu_app login createrole bypassrls;
grant all on schema public to luzu_app;
grant create on database postgres to luzu_app;
grant usage on schema public to anon, authenticated;
alter default privileges for role luzu_app in schema public grant all on tables to anon, authenticated;
alter default privileges for role luzu_app in schema public grant all on functions to anon, authenticated;
grant anon to luzu_app;
