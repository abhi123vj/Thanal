#!/bin/sh
# Creates the two database roles for local and CI use. Runs once, when the
# database volume is empty. The passwords are invented and local only.
set -eu
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres <<'SQL'
CREATE ROLE thanal_migrator LOGIN PASSWORD 'local-migrator'
  NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
CREATE ROLE thanal_app LOGIN PASSWORD 'local-app'
  NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
CREATE DATABASE thanal OWNER thanal_migrator;
CREATE DATABASE thanal_test OWNER thanal_migrator;
SQL
