-- Preserve user work when an individual client or project is deleted.
-- Account deletion still cascades through each table's auth.users owner foreign key.
alter table public.projects drop constraint if exists projects_client_id_fkey,
  add constraint projects_client_id_fkey foreign key (client_id) references public.clients(id) on delete set null;

alter table public.diagnoses
  drop constraint if exists diagnoses_client_id_fkey,
  add constraint diagnoses_client_id_fkey foreign key (client_id) references public.clients(id) on delete set null,
  drop constraint if exists diagnoses_project_id_fkey,
  add constraint diagnoses_project_id_fkey foreign key (project_id) references public.projects(id) on delete set null;
