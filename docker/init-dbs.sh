#!/bin/sh
set -eu

# Create the tenant template and pre-provisioned tenant databases alongside the default control DB.
for db in saas_tenant_template saas_tenant_acme saas_tenant_globex; do
  echo "Creating database if not exists: $db"
  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-EOSQL
    SELECT 'CREATE DATABASE $db'
    WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = '$db')\gexec
EOSQL
done
