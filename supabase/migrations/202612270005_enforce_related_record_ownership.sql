-- Ensure related client/project records belong to the same authenticated user.
drop policy if exists aura_projects_client_owner_insert on public.projects;
create policy aura_projects_client_owner_insert
on public.projects as restrictive for insert to authenticated
with check (
  client_id is null or exists (
    select 1 from public.clients c
    where c.id = projects.client_id
      and c.owner_id = (select auth.uid())
  )
);

drop policy if exists aura_projects_client_owner_update on public.projects;
create policy aura_projects_client_owner_update
on public.projects as restrictive for update to authenticated
with check (
  client_id is null or exists (
    select 1 from public.clients c
    where c.id = projects.client_id
      and c.owner_id = (select auth.uid())
  )
);

drop policy if exists aura_diagnoses_related_records_owner_insert on public.diagnoses;
create policy aura_diagnoses_related_records_owner_insert
on public.diagnoses as restrictive for insert to authenticated
with check (
  (client_id is null or exists (
    select 1 from public.clients c
    where c.id = diagnoses.client_id
      and c.owner_id = (select auth.uid())
  ))
  and
  (project_id is null or exists (
    select 1 from public.projects p
    where p.id = diagnoses.project_id
      and p.owner_id = (select auth.uid())
  ))
);

drop policy if exists aura_diagnoses_related_records_owner_update on public.diagnoses;
create policy aura_diagnoses_related_records_owner_update
on public.diagnoses as restrictive for update to authenticated
with check (
  (client_id is null or exists (
    select 1 from public.clients c
    where c.id = diagnoses.client_id
      and c.owner_id = (select auth.uid())
  ))
  and
  (project_id is null or exists (
    select 1 from public.projects p
    where p.id = diagnoses.project_id
      and p.owner_id = (select auth.uid())
  ))
);

revoke update, delete on table public.diagnosis_versions from authenticated;
