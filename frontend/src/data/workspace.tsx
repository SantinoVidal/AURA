import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import type { Client, Diagnosis, Project } from './types';

type Workspace = {
  user: User;
  diagnoses: Diagnosis[]; clients: Client[]; projects: Project[];
  loading: boolean; error: string;
  reload: () => Promise<void>;
  clientName: (id: string | null) => string;
  projectName: (id: string | null) => string;
};

const Context = createContext<Workspace | null>(null);
export const useWorkspace = () => useContext(Context)!;

export function WorkspaceProvider({ user, children }: { user: User; children: ReactNode }) {
  const [diagnoses, setDiagnoses] = useState<Diagnosis[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    const [d, c, p] = await Promise.all([
      supabase.from('diagnoses')
        .select('id,company_name,industry,challenge,desired_outcome,result,status,correction_notes,approved_at,created_at,updated_at,client_id,project_id')
        .eq('owner_id', user.id).order('created_at', { ascending: false }),
      supabase.from('clients').select('id,owner_id,name,industry,email,notes,created_at')
        .eq('owner_id', user.id).order('name', { ascending: true }),
      supabase.from('projects').select('id,owner_id,client_id,name,description,status,created_at')
        .eq('owner_id', user.id).order('created_at', { ascending: false })
    ]);
    const failures: string[] = [];
    if (d.error) failures.push('el historial'); else setDiagnoses(d.data || []);
    if (c.error) failures.push('los clientes'); else setClients(c.data || []);
    if (p.error) failures.push('los proyectos'); else setProjects(p.data || []);
    setError(failures.length ? `No se pudo cargar ${failures.join(', ')}.` : '');
    setLoading(false);
  }, [user.id]);

  useEffect(() => { reload(); }, [reload]);

  return (
    <Context.Provider value={{
      user, diagnoses, clients, projects, loading, error, reload,
      clientName: id => clients.find(c => c.id === id)?.name || 'Sin cliente',
      projectName: id => projects.find(p => p.id === id)?.name || 'Sin proyecto'
    }}>
      {children}
    </Context.Provider>
  );
}
