-- Spec reconciliation schema (migration-safe, additive)
-- Run with your preferred migration flow or manually in Postgres.

create table if not exists spec_source (
  id bigserial primary key,
  source_url text not null,
  source_type text not null check (source_type in ('manufacturer', 'official_pdf', 'retailer_carrier', 'aggregator_import', 'community')),
  source_trust numeric(4, 2) not null check (source_trust >= 0 and source_trust <= 1),
  publisher text,
  source_last_seen timestamptz not null default now(),
  unique (source_url)
);

create table if not exists device_variant (
  id bigserial primary key,
  device_id text not null references "Device"(id) on delete cascade,
  model_number text,
  region text,
  sku text,
  is_primary boolean not null default false,
  created_at timestamptz not null default now()
);

create unique index if not exists idx_device_variant_unique
  on device_variant(device_id, model_number, region, sku);
create unique index if not exists idx_device_variant_unique_strict
  on device_variant(device_id, coalesce(model_number, ''), coalesce(region, ''), coalesce(sku, ''));
create index if not exists idx_device_variant_device_id on device_variant(device_id);

create table if not exists spec_observation (
  id bigserial primary key,
  device_variant_id bigint not null references device_variant(id) on delete cascade,
  field_key text not null,
  raw_value text,
  raw_value_key text not null default '',
  parser_version text not null,
  source_id bigint not null references spec_source(id) on delete restrict,
  observed_at timestamptz not null default now()
);

create index if not exists idx_spec_observation_variant_field
  on spec_observation(device_variant_id, field_key);
create unique index if not exists idx_spec_observation_dedupe
  on spec_observation(device_variant_id, field_key, parser_version, source_id, raw_value_key);

alter table spec_observation add column if not exists raw_value_key text not null default '';
update spec_observation set raw_value_key = coalesce(raw_value, '') where raw_value_key is null or raw_value_key = '';

create table if not exists spec_normalized_value (
  id bigserial primary key,
  observation_id bigint not null references spec_observation(id) on delete cascade,
  normalized_json jsonb not null,
  normalized_hash text not null,
  parse_confidence numeric(4, 3) not null check (parse_confidence >= 0 and parse_confidence <= 1),
  classification text not null check (classification in (
    'MATCH',
    'FORMAT_ONLY_DIFFERENCE',
    'POSSIBLE_VARIANT_DIFFERENCE',
    'SOURCE_CONFLICT',
    'MISSING',
    'LOW_CONFIDENCE_PARSE',
    'NEEDS_MANUAL_REVIEW'
  )),
  created_at timestamptz not null default now()
);

create index if not exists idx_spec_normalized_observation on spec_normalized_value(observation_id);
create index if not exists idx_spec_normalized_hash on spec_normalized_value(normalized_hash);
create unique index if not exists idx_spec_normalized_dedupe
  on spec_normalized_value(observation_id, normalized_hash, classification);

create table if not exists device_spec_current (
  id bigserial primary key,
  device_variant_id bigint not null references device_variant(id) on delete cascade,
  field_key text not null,
  value_json jsonb not null,
  confidence_score numeric(4, 3) not null,
  source_id bigint not null references spec_source(id) on delete restrict,
  parser_version text not null,
  updated_at timestamptz not null default now(),
  unique (device_variant_id, field_key)
);

create table if not exists spec_reconciliation_decision (
  id bigserial primary key,
  device_variant_id bigint not null references device_variant(id) on delete cascade,
  field_key text not null,
  candidate_normalized_value_id bigint not null references spec_normalized_value(id) on delete restrict,
  decision text not null check (decision in ('AUTO_ACCEPTED', 'AUTO_REJECTED', 'REVIEW_ACCEPTED', 'REVIEW_REJECTED', 'DEFERRED')),
  reason text,
  decided_by text not null default 'system',
  decided_at timestamptz not null default now()
);

create index if not exists idx_spec_reconciliation_variant_field
  on spec_reconciliation_decision(device_variant_id, field_key);
create unique index if not exists idx_spec_reconciliation_dedupe
  on spec_reconciliation_decision(device_variant_id, field_key, candidate_normalized_value_id, decision);

create table if not exists spec_review_queue (
  id bigserial primary key,
  device_variant_id bigint not null references device_variant(id) on delete cascade,
  field_key text not null,
  priority int not null default 50,
  status text not null default 'OPEN' check (status in ('OPEN', 'IN_REVIEW', 'RESOLVED', 'DISMISSED')),
  mismatch_type text not null check (mismatch_type in (
    'FORMAT_ONLY_DIFFERENCE',
    'POSSIBLE_VARIANT_DIFFERENCE',
    'SOURCE_CONFLICT',
    'MISSING',
    'LOW_CONFIDENCE_PARSE',
    'NEEDS_MANUAL_REVIEW'
  )),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_spec_review_queue_status_priority
  on spec_review_queue(status, priority desc);
create index if not exists idx_spec_review_queue_status_mismatch_priority
  on spec_review_queue(status, mismatch_type, priority desc);
create index if not exists idx_spec_review_queue_variant_field
  on spec_review_queue(device_variant_id, field_key);
create unique index if not exists idx_spec_review_queue_open_unique
  on spec_review_queue(device_variant_id, field_key, mismatch_type)
  where status in ('OPEN', 'IN_REVIEW');
