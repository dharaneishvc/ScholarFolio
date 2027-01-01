-- ScholarFolio app: database tables. PostgreSQL 15 or newer.
--
-- Two kinds of pages: people, and their research. A research page is a publication or a project;
-- the `classification` column says which. `research_person` is the link between the two.
-- Add someone by their college email, and it shows on their page, in the right tab. Nothing else to do.

-- The institute's name, logo, colours and email domains are not in the database. They are in the
-- institute/ folder of the app (institute.json and logo.svg), changed once when deploying.
-- emailDomains there (college.edu, students.college.edu) says which emails can be added as people.

create extension if not exists pg_trgm;              -- search by part of a title

-- Who can do what. SSO proves who the person is; this table says what they may do.
create table access (
  username  text primary key check (username = lower(username)),        -- email from SSO
  level     text not null check (level in ('member', 'admin')),
  sso_id    text,                                    -- permanent SSO id, saved at first sign-in
  active    boolean not null default true
);

-- Anyone from the institute who can be on a publication or project. One row is one page.
create table person (
  id             int generated always as identity primary key,
  username       text unique check (username = lower(username)),        -- college email: how a person is found and linked. Empty only if they never had one
  slug           text not null unique,               -- page address: asha-vinodini-menon
  name           text not null,                      -- Dr. Asha Vinodini Menon
  type           text not null default 'Faculty',    -- Faculty, Scholar, Student... dropdown of used values, or type a new one
  designation    text,                               -- Professor | Director, Centre for AI
  school         text,                               -- level 1: School of Computing. Same kind of dropdown
  department     text,                               -- level 2: one department or centre: Computer Science, Centre for AI
  qualification  text,                               -- Ph.D.
  public_email   text,                               -- shown on the page only if filled
  photo          bytea check (octet_length(photo) <= 200000),   -- small JPEG made in the browser; no file storage needed
  bio            text,                               -- Markdown
  interests      text[] not null default '{}',
  links          jsonb not null default '[]',        -- LinkedIn, bio page, Google Scholar...  [{"label": "LinkedIn", "url": "https://..."}]
  other_info     jsonb not null default '[]',        -- Education, Experience, Awards...      [{"title": "Education", "text": "..."}]
  former         boolean not null default false,     -- has left; the page and everything on it stays
  check (jsonb_typeof(links) = 'array' and not jsonb_path_exists(links, '$[*] ? (!(@.url like_regex "^https?://" flag "i"))')),   -- web links only
  check (jsonb_typeof(other_info) = 'array'),
  check (type <> 'Faculty' or school is not null or department is not null)   -- every faculty member belongs somewhere
);

-- One row per publication or project, shared by everyone on it.
create table research (
  id              int generated always as identity primary key,
  classification  text not null check (classification in ('Publication', 'Project')),   -- which tab it shows in
  type            text not null,                     -- Journal Article, Conference Paper, Book Chapter... or Sponsored, Consultancy... dropdown, or type a new one
  slug            text not null unique,              -- page address
  title           text not null,
  title_key       text generated always as (lower(regexp_replace(title, '[^[:alnum:]]+', '', 'g'))) stored,   -- to warn when the same title is added again
  year            smallint not null check (year between 1900 and 2100),   -- year published, or year the project starts
  abstract        text,
  url             text,
  details         jsonb not null default '{}',       -- smaller optional fields, listed in LLD section 2

  -- publications only
  venue           text,                              -- journal, conference or book name
  doi             text unique check (doi = lower(doi) and doi like '10.%'),   -- stored without https://doi.org/
  indexed_in      text[] not null default '{}',      -- Scopus, Web of Science...

  -- projects only
  end_year        smallint,                          -- empty = still running
  funded_by       text,

  added_by        text not null,                     -- username
  added_at        timestamptz not null default now(),
  updated_at      timestamptz not null default now(),

  check (classification = 'Publication' or (venue is null and doi is null and indexed_in = '{}')),
  check (classification = 'Project' or (end_year is null and funded_by is null)),
  check (end_year between year and 2100)
);

-- One row per person on it, in order. This is the link between a person and a publication or project,
-- and it works the same for both.
create table research_person (
  research_id  int not null references research on delete cascade,
  position     smallint not null check (position > 0),
  person_id    int references person,                -- set = from this institute: clickable, and it shows on their page
  name         text,                                 -- needed for people from outside; for linked ones only if printed differently
  role         text,                                 -- optional: Corresponding Author, Editor... or Principal Investigator, Co-Investigator...
  primary key (research_id, position),
  unique (research_id, person_id),
  check (person_id is not null or name is not null)
);

create table audit_log (
  id         bigint generated always as identity primary key,
  at         timestamptz not null default now(),
  username   text not null,
  action     text not null,                          -- add, edit, delete, unlink...
  entity     text not null,                          -- person, research, access
  entity_id  text not null,                          -- the id, or the username for access
  before     jsonb,
  after      jsonb
);

create index on research_person (person_id);
create index on research (classification, year);
create index on research (title_key);
create index on research using gin (title gin_trgm_ops);
create index on person (school, department);
create index on audit_log (entity, entity_id);
