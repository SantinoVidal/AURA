export type Client = {
  id: string; owner_id: string; name: string; industry: string | null;
  email: string | null; notes: string | null; created_at: string;
};
export type Project = {
  id: string; owner_id: string; client_id: string | null; name: string;
  description: string | null; status: string; created_at: string;
};
export type Diagnosis = {
  id: string; company_name: string; industry: string | null; challenge: string; desired_outcome: string;
  result: any; status: string; correction_notes: string | null; approved_at: string | null;
  created_at: string; updated_at: string | null; client_id: string | null; project_id: string | null;
};
export type Version = { id: string; version_number: number; action: string; snapshot: any; notes: string | null; created_at: string };

export const PROJECT_STATUSES = [
  { value: 'active', label: 'Activo' },
  { value: 'completed', label: 'Finalizado' },
  { value: 'archived', label: 'Archivado' }
];
export const projectStatusLabel = (status: string) =>
  PROJECT_STATUSES.find(s => s.value === status)?.label || 'Activo';

export function diagnosisStatus(status: string) {
  if (status === 'approved') return { label: 'Aprobado', tone: 'success' as const };
  if (status === 'corrections_requested') return { label: 'Correcciones solicitadas', tone: 'danger' as const };
  if (status === 'editing') return { label: 'Editado, pendiente', tone: 'info' as const };
  return { label: 'Pendiente', tone: 'warning' as const };
}

export const formatDate = (value: string | null | undefined, locale = 'es-AR') =>
  value ? new Date(value).toLocaleDateString(locale) : 'Sin fecha';

export const errorText = (e: unknown) =>
  (e as { message?: string })?.message || 'Error inesperado';
