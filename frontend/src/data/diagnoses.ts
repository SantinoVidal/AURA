import { supabase } from '../lib/supabase';
import type { Diagnosis, Version } from './types';

export type DiagnosisInput = { company_name: string; industry: string; challenge: string; desired_outcome: string };

async function addVersion(ownerId: string, diagnosisId: string, action: string, snapshot: unknown, notes: string) {
  const { data, error } = await supabase.from('diagnosis_versions').select('version_number')
    .eq('diagnosis_id', diagnosisId).eq('owner_id', ownerId)
    .order('version_number', { ascending: false }).limit(1);
  if (error) return error;
  const insert = await supabase.from('diagnosis_versions').insert({
    diagnosis_id: diagnosisId, owner_id: ownerId,
    version_number: (data?.[0]?.version_number || 1) + 1,
    action, snapshot, notes
  });
  return insert.error;
}

async function update(ownerId: string, id: string, values: Record<string, unknown>) {
  const { error } = await supabase.from('diagnoses')
    .update({ ...values, updated_at: new Date().toISOString() })
    .eq('id', id).eq('owner_id', ownerId);
  if (error) throw error;
}

const snapshotOf = (d: Diagnosis) => ({
  company_name: d.company_name, industry: d.industry, challenge: d.challenge,
  desired_outcome: d.desired_outcome, result: d.result
});

/** Genera el diagnóstico con el servidor, lo guarda y registra la versión 1. */
export async function createDiagnosis(ownerId: string, input: DiagnosisInput, language: 'es' | 'en' = 'es') {
  const api = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:8000' : '');
  const { data: session, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw new Error('No se pudo verificar tu sesión.');
  const token = session.session?.access_token;
  if (!token) throw new Error('Tu sesión expiró. Volvé a iniciar sesión.');

  const response = await fetch(api + '/api/v1/translation', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ ...input, language })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'Error ' + response.status);

  const { data: saved, error } = await supabase.from('diagnoses')
    .insert({ owner_id: ownerId, ...input, result, status: 'pending' })
    .select('id').single();
  if (error) throw new Error('No se pudo guardar: ' + error.message);

  const version = await supabase.from('diagnosis_versions').insert({
    diagnosis_id: saved.id, owner_id: ownerId, version_number: 1, action: 'created',
    snapshot: result, notes: 'Diagnóstico inicial generado por AURA'
  });
  return { id: saved.id as string, warning: version.error ? 'Diagnóstico guardado, pero no se pudo registrar la versión inicial.' : '' };
}

export async function saveEdit(ownerId: string, id: string, input: DiagnosisInput, result: unknown, notes: string) {
  await update(ownerId, id, { ...input, result, status: 'editing', correction_notes: null, approved_at: null });
  const error = await addVersion(ownerId, id, 'edited', { ...input, result }, notes.trim() || 'Edición manual del diagnóstico');
  return error ? 'Los cambios se guardaron, pero hubo un problema con el historial.' : '';
}

export async function requestCorrections(ownerId: string, diagnosis: Diagnosis, notes: string) {
  await update(ownerId, diagnosis.id, { status: 'corrections_requested', correction_notes: notes.trim(), approved_at: null });
  const error = await addVersion(ownerId, diagnosis.id, 'corrections_requested', snapshotOf(diagnosis), notes.trim());
  return error ? 'La solicitud se guardó, pero no se pudo registrar su versión.' : '';
}

export async function approve(ownerId: string, diagnosis: Diagnosis) {
  await update(ownerId, diagnosis.id, { status: 'approved', correction_notes: null, approved_at: new Date().toISOString() });
  const error = await addVersion(ownerId, diagnosis.id, 'approved', snapshotOf(diagnosis), 'Diagnóstico aprobado por el consultor');
  return error ? 'El diagnóstico se aprobó, pero no se pudo registrar la versión.' : '';
}

export async function restore(ownerId: string, current: Diagnosis, version: Version) {
  const snapshot = version.snapshot || {};
  const result = snapshot.result && typeof snapshot.result === 'object' ? snapshot.result : snapshot;
  if (!result || typeof result !== 'object') throw new Error('Esta versión no contiene un diagnóstico recuperable.');
  const input = {
    company_name: snapshot.company_name || current.company_name,
    industry: snapshot.industry || current.industry,
    challenge: snapshot.challenge || current.challenge,
    desired_outcome: snapshot.desired_outcome || current.desired_outcome
  };
  await update(ownerId, current.id, { ...input, result, status: 'editing', correction_notes: null, approved_at: null });
  const error = await addVersion(ownerId, current.id, 'edited', { ...input, result },
    `Restauración de la versión ${version.version_number}. Se creó una nueva versión para conservar el historial.`);
  return error ? 'El diagnóstico se restauró, pero no se pudo registrar la nueva versión.' : '';
}

export async function loadVersions(ownerId: string, id: string): Promise<Version[]> {
  const { data, error } = await supabase.from('diagnosis_versions')
    .select('id,version_number,action,snapshot,notes,created_at')
    .eq('diagnosis_id', id).eq('owner_id', ownerId)
    .order('version_number', { ascending: false });
  if (error) throw error;
  return data || [];
}

export const linkDiagnosis = (ownerId: string, id: string, clientId: string, projectId: string) =>
  update(ownerId, id, { client_id: clientId || null, project_id: projectId || null });
