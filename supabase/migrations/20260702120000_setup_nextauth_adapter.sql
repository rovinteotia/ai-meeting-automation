-- Remove unused project insights table and triggers
drop trigger if exists trg_project_insights_updated_at on public.project_insights;
drop table if exists public.project_insights;

-- Create NextAuth schema
create schema if not exists next_auth;

-- NextAuth tables in next_auth schema
create table if not exists next_auth.users (
  id uuid not null primary key default gen_random_uuid(),
  name text,
  email text,
  "emailVerified" timestamp with time zone,
  image text
);

create table if not exists next_auth.accounts (
  id uuid not null primary key default gen_random_uuid(),
  "userId" uuid not null references next_auth.users(id) on delete cascade,
  type text not null,
  provider text not null,
  "providerAccountId" text not null,
  refresh_token text,
  access_token text,
  expires_at bigint,
  token_type text,
  scope text,
  id_token text,
  session_state text,
  oauth_token_secret text,
  oauth_token text,
  ext_expires_in integer,
  UNIQUE(provider, "providerAccountId")
);

create table if not exists next_auth.sessions (
  id uuid not null primary key default gen_random_uuid(),
  session_token text not null unique,
  "userId" uuid not null references next_auth.users(id) on delete cascade,
  expires timestamp with time zone not null
);

create table if not exists next_auth.verification_tokens (
  identifier text,
  token text,
  expires timestamp with time zone not null,
  primary key (identifier, token)
);
