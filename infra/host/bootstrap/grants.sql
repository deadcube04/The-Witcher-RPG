\getenv app_password APP_PASSWORD
SELECT 'CREATE ROLE nexus LOGIN' WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname='nexus') \gexec
ALTER ROLE nexus PASSWORD :'app_password';
GRANT CONNECT ON DATABASE nexus TO nexus;
GRANT USAGE ON SCHEMA public,core,ordem TO nexus;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public,core,ordem TO nexus;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public,core,ordem TO nexus;
REVOKE ALL ON public.goose_db_version FROM nexus;
