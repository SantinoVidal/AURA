-- AURA: enforce that diagnosis version rows always belong to the same
-- authenticated user as their parent diagnosis.
-- This is intentionally restrictive so it ANDs with the existing owner policies.

drop policy if exists aura_diagnosis_versions_parent_owner_insert on public.diagnosis_versions;
drop policy if exists aura_diagnosis_versions_parent_owner_select on public.diagnosis_versions;

create policy aura_diagnosis_versions_parent_owner_insert
on public.diagnosis_versions
as restrictive
for insert
to authenticated
with check (
  owner_id = (select auth.uid())
  and exists (
    select 1
    from public.diagnoses d
    where d.id = diagnosis_versions.diagnosis_id
      and d.owner_id = (select auth.uid())
  )
);

create policy aura_diagnosis_versions_parent_owner_select
on public.diagnosis_versions
as restrictive
for select
to authenticated
using (
  owner_id = (select auth.uid())
  and exists (
    select 1
    from public.diagnoses d
    where d.id = diagnosis_versions.diagnosis_id
      and d.owner_id = (select auth.uid())
  )
);
