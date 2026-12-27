-- Account deletion must cascade through all user-owned relationships.
alter table public.projects drop constraint if exists projects_client_id_fkey,
  add constraint projects_client_id_fkey foreign key (client_id) references public.clients(id) on delete cascade;
alter table public.diagnoses drop constraint if exists diagnoses_client_id_fkey,
  add constraint diagnoses_client_id_fkey foreign key (client_id) references public.clients(id) on delete cascade,
  drop constraint if exists diagnoses_project_id_fkey,
  add constraint diagnoses_project_id_fkey foreign key (project_id) references public.projects(id) on delete cascade;
