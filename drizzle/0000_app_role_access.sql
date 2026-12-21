-- The app connects as thanal_app, which owns nothing and cannot bypass
-- row-level security. The role is created with the database, not here, because
-- its password is a deployment secret.
--
-- There are deliberately no default table privileges: each migration grants
-- access to the tables it creates, so a forgotten grant fails closed.
GRANT USAGE ON SCHEMA public TO thanal_app;
