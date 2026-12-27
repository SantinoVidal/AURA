import { lazy, Suspense, useState, useEffect, useRef } from 'react';
import {
  Activity, ArrowRight, BarChart3, BriefcaseBusiness, Check,
  Database, Layers3, Lightbulb, MessageSquareText, ShieldCheck,
  Sparkles, Target, LogOut, Chrome, AlertCircle, ClipboardList,
  Wrench, PackageCheck, CircleCheck, History, FileText, Pencil,
  Save, X, RefreshCw, Archive, CheckCircle2,
  Users, FolderKanban, Plus, Trash2
} from 'lucide-react';
import { supabase } from './lib/supabase';
import PrivacySettings from './PrivacySettings';
const DataAnalysis = lazy(() => import('./DataAnalysis'));

const PROJECT_STATUSES = [
  { value: 'active', label: 'Activo' },
  { value: 'completed', label: 'Finalizado' },
  { value: 'archived', label: 'Archivado' }
];

const emptyClient = {
  name: '',
  industry: '',
  email: '',
  notes: ''
};

const emptyProject = {
  name: '',
  description: '',
  client_id: '',
  status: 'active'
};

export default function App() {
  const [user, setUser] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [loginLoading, setLoginLoading] = useState(false);
  const [page, setPage] = useState('Inicio');

  const [company, setCompany] = useState('');
  const [industry, setIndustry] = useState('');
  const [challenge, setChallenge] = useState('');
  const [outcome, setOutcome] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<any>(null);
  const [diagnosisId, setDiagnosisId] = useState<string | null>(null);
  const [reviewStatus, setReviewStatus] = useState('pending');

  const [diagnoses, setDiagnoses] = useState<any[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [selectedDiagnosis, setSelectedDiagnosis] = useState(false);

  const [editing, setEditing] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editResult, setEditResult] = useState<any>(null);
  const [editCompany, setEditCompany] = useState('');
  const [editIndustry, setEditIndustry] = useState('');
  const [editChallenge, setEditChallenge] = useState('');
  const [editOutcome, setEditOutcome] = useState('');
  const [editNotes, setEditNotes] = useState('');

  const [showCorrectionForm, setShowCorrectionForm] = useState(false);
  const [correctionNotes, setCorrectionNotes] = useState('');
  const [savingCorrection, setSavingCorrection] = useState(false);

  const [versions, setVersions] = useState<any[]>([]);
  const [versionsLoading, setVersionsLoading] = useState(false);
  const [showVersions, setShowVersions] = useState(false);
  const [restoringVersion, setRestoringVersion] = useState<string | null>(null);

  // Clientes y proyectos
  const [clients, setClients] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [clientsLoading, setClientsLoading] = useState(false);
  const [clientFormOpen, setClientFormOpen] = useState(false);
  const [projectFormOpen, setProjectFormOpen] = useState(false);
  const [editingClientId, setEditingClientId] = useState<string | null>(null);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [clientForm, setClientForm] = useState<any>({ ...emptyClient });
  const [projectForm, setProjectForm] = useState<any>({ ...emptyProject });
  const [savingClient, setSavingClient] = useState(false);
  const [savingProject, setSavingProject] = useState(false);
  const [deletingItem, setDeletingItem] = useState<string | null>(null);
  const [linkingDiagnosis, setLinkingDiagnosis] = useState(false);
  const [selectedClientId, setSelectedClientId] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState('');

  const resultRef = useRef<HTMLElement>(null);
  const projectFormRef = useRef<HTMLDivElement>(null);

  const API = import.meta.env.VITE_API_URL ||
    (import.meta.env.DEV ? 'http://localhost:8000' : '');

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
      setAuthLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setUser(session?.user ?? null);
        setAuthLoading(false);
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (user) {
      loadDiagnoses();
      loadClientsAndProjects();
    } else {
      setDiagnoses([]);
      setClients([]);
      setProjects([]);
    }
  }, [user]);

  async function loadDiagnoses() {
    if (!user) return;

    setHistoryLoading(true);

    const { data, error } = await supabase
      .from('diagnoses')
      .select('id,company_name,industry,challenge,desired_outcome,result,status,correction_notes,approved_at,created_at,updated_at,client_id,project_id')
      .eq('owner_id', user.id)
      .order('created_at', { ascending: false });

    if (error) setError('No se pudo cargar el historial: ' + error.message);
    else setDiagnoses(data || []);

    setHistoryLoading(false);
  }

  async function loadClientsAndProjects() {
    if (!user) return;

    setClientsLoading(true);

    const [clientResponse, projectResponse] = await Promise.all([
      supabase
        .from('clients')
        .select('id,owner_id,name,industry,email,notes,created_at')
        .eq('owner_id', user.id)
        .order('name', { ascending: true }),
      supabase
        .from('projects')
        .select('id,owner_id,client_id,name,description,status,created_at')
        .eq('owner_id', user.id)
        .order('created_at', { ascending: false })
    ]);

    if (clientResponse.error) {
      setError('No se pudieron cargar los clientes: ' + clientResponse.error.message);
    } else {
      setClients(clientResponse.data || []);
    }

    if (projectResponse.error) {
      setError('No se pudieron cargar los proyectos: ' + projectResponse.error.message);
    } else {
      setProjects(projectResponse.data || []);
    }

    setClientsLoading(false);
  }

  async function loadVersions(id: string) {
    if (!user) return;

    setVersionsLoading(true);
    setShowVersions(true);

    const { data, error } = await supabase
      .from('diagnosis_versions')
      .select('id,version_number,action,snapshot,notes,created_at')
      .eq('diagnosis_id', id)
      .eq('owner_id', user.id)
      .order('version_number', { ascending: false });

    if (error) setError('No se pudo cargar el historial: ' + error.message);
    else setVersions(data || []);

    setVersionsLoading(false);
  }

  async function login() {
    setLoginLoading(true);
    setError('');

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin }
    });

    if (error) {
      setError(error.message);
      setLoginLoading(false);
    }
  }

  async function logout() {
    const { error } = await supabase.auth.signOut();

    if (error) setError(error.message);
    else {
      setResult(null);
      setDiagnosisId(null);
      setReviewStatus('pending');
      setPage('Inicio');
    }
  }

  async function run() {
    if (!user) return;

    setLoading(true);
    setError('');
    setResult(null);
    setDiagnosisId(null);
    setReviewStatus('pending');
    setSelectedDiagnosis(false);
    setEditing(false);
    setShowVersions(false);

    try {
      const { data: sessionData, error: sessionError } =
        await supabase.auth.getSession();

      if (sessionError) {
        throw new Error('No se pudo verificar tu sesión.');
      }

      const accessToken = sessionData.session?.access_token;

      if (!accessToken) {
        throw new Error('Tu sesión expiró. Volvé a iniciar sesión.');
      }

      const response = await fetch(API + '/api/v1/translation', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`
        },
        body: JSON.stringify({
          company_name: company,
          industry,
          challenge,
          desired_outcome: outcome
        })
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || 'Error ' + response.status);
      }

      const { data: saved, error: saveError } = await supabase
        .from('diagnoses')
        .insert({
          owner_id: user.id,
          company_name: company,
          industry,
          challenge,
          desired_outcome: outcome,
          result: data,
          status: 'pending'
        })
        .select('id')
        .single();

      if (saveError) throw new Error('No se pudo guardar: ' + saveError.message);

      setResult(data);
      setDiagnosisId(saved.id);
      setReviewStatus('pending');

      const { error: versionError } = await supabase
        .from('diagnosis_versions')
        .insert({
          diagnosis_id: saved.id,
          owner_id: user.id,
          version_number: 1,
          action: 'created',
          snapshot: data,
          notes: 'Diagnóstico inicial generado por AURA'
        });

      if (versionError) {
        setError('Diagnóstico guardado, pero no se pudo registrar la versión inicial.');
      }

      await loadDiagnoses();

      setTimeout(() => {
        resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 150);

    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error inesperado');
    } finally {
      setLoading(false);
    }
  }

  function openDiagnosis(item: any) {
    setCompany(item.company_name || '');
    setIndustry(item.industry || '');
    setChallenge(item.challenge || '');
    setOutcome(item.desired_outcome || '');
    setResult(item.result || {});
    setDiagnosisId(item.id);
    setReviewStatus(item.status || 'pending');
    setCorrectionNotes(item.correction_notes || '');
    setSelectedClientId(item.client_id || '');
    setSelectedProjectId(item.project_id || '');
    setSelectedDiagnosis(true);
    setEditing(false);
    setShowVersions(false);
    setShowCorrectionForm(false);
    setError('');
    setPage('Business-to-Technology');

    setTimeout(() => {
      resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 150);
  }

  function newDiagnosis() {
    setResult(null);
    setDiagnosisId(null);
    setReviewStatus('pending');
    setSelectedDiagnosis(false);
    setEditing(false);
    setShowVersions(false);
    setShowCorrectionForm(false);
    setCompany('');
    setIndustry('');
    setChallenge('');
    setOutcome('');
    setCorrectionNotes('');
    setSelectedClientId('');
    setSelectedProjectId('');
    setError('');
    setPage('Business-to-Technology');
  }

  function startEditing() {
    setEditCompany(company);
    setEditIndustry(industry);
    setEditChallenge(challenge);
    setEditOutcome(outcome);
    setEditResult(JSON.parse(JSON.stringify(result)));
    setEditNotes('');
    setEditing(true);
    setError('');
  }

  function cancelEditing() {
    setEditing(false);
    setEditResult(null);
    setError('');
  }

  async function saveEdit() {
    if (!user || !diagnosisId || !editResult) return;

    if (!editCompany.trim() || !editIndustry.trim() ||
      !editChallenge.trim() || !editOutcome.trim()) {
      setError('Completá todos los campos antes de guardar.');
      return;
    }

    setSavingEdit(true);
    setError('');

    try {
      const { data: existing, error: versionsError } = await supabase
        .from('diagnosis_versions')
        .select('version_number')
        .eq('diagnosis_id', diagnosisId)
        .eq('owner_id', user.id)
        .order('version_number', { ascending: false })
        .limit(1);

      if (versionsError) throw versionsError;

      const nextVersion = (existing?.[0]?.version_number || 1) + 1;

      const snapshot = {
        company_name: editCompany.trim(),
        industry: editIndustry.trim(),
        challenge: editChallenge.trim(),
        desired_outcome: editOutcome.trim(),
        result: editResult
      };

      const { error: updateError } = await supabase
        .from('diagnoses')
        .update({
          company_name: snapshot.company_name,
          industry: snapshot.industry,
          challenge: snapshot.challenge,
          desired_outcome: snapshot.desired_outcome,
          result: editResult,
          status: 'editing',
          correction_notes: null,
          approved_at: null,
          updated_at: new Date().toISOString()
        })
        .eq('id', diagnosisId)
        .eq('owner_id', user.id);

      if (updateError) throw updateError;

      const { error: historyError } = await supabase
        .from('diagnosis_versions')
        .insert({
          diagnosis_id: diagnosisId,
          owner_id: user.id,
          version_number: nextVersion,
          action: 'edited',
          snapshot,
          notes: editNotes.trim() || 'Edición manual del diagnóstico'
        });

      if (historyError) {
        setError('Los cambios se guardaron, pero hubo un problema con el historial: ' + historyError.message);
      }

      setCompany(snapshot.company_name);
      setIndustry(snapshot.industry);
      setChallenge(snapshot.challenge);
      setOutcome(snapshot.desired_outcome);
      setResult(editResult);
      setReviewStatus('editing');
      setCorrectionNotes('');
      setEditing(false);

      await loadDiagnoses();
      await loadVersions(diagnosisId);

    } catch (e) {
      setError('No se pudieron guardar los cambios: ' +
        (e instanceof Error ? e.message : 'Error inesperado'));
    } finally {
      setSavingEdit(false);
    }
  }

  async function requestCorrections() {
    if (!user || !diagnosisId) return;

    if (!correctionNotes.trim()) {
      setError('Escribí las observaciones antes de solicitar correcciones.');
      return;
    }

    setSavingCorrection(true);
    setError('');

    try {
      const { data: existing, error: versionsError } = await supabase
        .from('diagnosis_versions')
        .select('version_number')
        .eq('diagnosis_id', diagnosisId)
        .eq('owner_id', user.id)
        .order('version_number', { ascending: false })
        .limit(1);

      if (versionsError) throw versionsError;

      const nextVersion = (existing?.[0]?.version_number || 1) + 1;

      const { error: updateError } = await supabase
        .from('diagnoses')
        .update({
          status: 'corrections_requested',
          correction_notes: correctionNotes.trim(),
          approved_at: null,
          updated_at: new Date().toISOString()
        })
        .eq('id', diagnosisId)
        .eq('owner_id', user.id);

      if (updateError) throw updateError;

      const { error: historyError } = await supabase
        .from('diagnosis_versions')
        .insert({
          diagnosis_id: diagnosisId,
          owner_id: user.id,
          version_number: nextVersion,
          action: 'corrections_requested',
          snapshot: {
            company_name: company,
            industry,
            challenge,
            desired_outcome: outcome,
            result
          },
          notes: correctionNotes.trim()
        });

      if (historyError) {
        setError('La solicitud se guardó, pero no se pudo registrar su versión: ' + historyError.message);
      }

      setReviewStatus('corrections_requested');
      setCorrectionNotes(correctionNotes.trim());
      setShowCorrectionForm(false);

      await loadDiagnoses();
      await loadVersions(diagnosisId);

    } catch (e) {
      setError('No se pudieron solicitar las correcciones: ' +
        (e instanceof Error ? e.message : 'Error inesperado'));
    } finally {
      setSavingCorrection(false);
    }
  }

  async function approveDiagnosis() {
    if (!user || !diagnosisId) return;

    setError('');

    try {
      const { data: existing, error: versionsError } = await supabase
        .from('diagnosis_versions')
        .select('version_number')
        .eq('diagnosis_id', diagnosisId)
        .eq('owner_id', user.id)
        .order('version_number', { ascending: false })
        .limit(1);

      if (versionsError) throw versionsError;

      const nextVersion = (existing?.[0]?.version_number || 1) + 1;

      const { error: updateError } = await supabase
        .from('diagnoses')
        .update({
          status: 'approved',
          correction_notes: null,
          approved_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
        .eq('id', diagnosisId)
        .eq('owner_id', user.id);

      if (updateError) throw updateError;

      const { error: historyError } = await supabase
        .from('diagnosis_versions')
        .insert({
          diagnosis_id: diagnosisId,
          owner_id: user.id,
          version_number: nextVersion,
          action: 'approved',
          snapshot: {
            company_name: company,
            industry,
            challenge,
            desired_outcome: outcome,
            result
          },
          notes: 'Diagnóstico aprobado por el consultor'
        });

      if (historyError) {
        setError('El diagnóstico se aprobó, pero no se pudo registrar la versión.');
      }

      setReviewStatus('approved');
      setCorrectionNotes('');

      await loadDiagnoses();
      await loadVersions(diagnosisId);

    } catch (e) {
      setError('No se pudo aprobar el diagnóstico: ' +
        (e instanceof Error ? e.message : 'Error inesperado'));
    }
  }

  async function restoreVersion(version: any) {
    if (!user || !diagnosisId || !version) return;

    const confirmed = window.confirm(
      `¿Querés restaurar la versión ${version.version_number}? La versión actual se conservará en el historial y la restauración se registrará como una versión nueva.`
    );

    if (!confirmed) return;

    setRestoringVersion(version.id);
    setError('');

    try {
      const snapshot = version.snapshot || {};

      const restoredResult =
        snapshot.result && typeof snapshot.result === 'object'
          ? snapshot.result
          : snapshot;

      const restoredCompany = snapshot.company_name || company;
      const restoredIndustry = snapshot.industry || industry;
      const restoredChallenge = snapshot.challenge || challenge;
      const restoredOutcome = snapshot.desired_outcome || outcome;

      if (!restoredResult || typeof restoredResult !== 'object') {
        throw new Error('Esta versión no contiene un diagnóstico recuperable.');
      }

      const { data: existing, error: versionsError } = await supabase
        .from('diagnosis_versions')
        .select('version_number')
        .eq('diagnosis_id', diagnosisId)
        .eq('owner_id', user.id)
        .order('version_number', { ascending: false })
        .limit(1);

      if (versionsError) throw versionsError;

      const nextVersion = (existing?.[0]?.version_number || 1) + 1;

      const newSnapshot = {
        company_name: restoredCompany,
        industry: restoredIndustry,
        challenge: restoredChallenge,
        desired_outcome: restoredOutcome,
        result: restoredResult
      };

      const { error: updateError } = await supabase
        .from('diagnoses')
        .update({
          company_name: restoredCompany,
          industry: restoredIndustry,
          challenge: restoredChallenge,
          desired_outcome: restoredOutcome,
          result: restoredResult,
          status: 'editing',
          correction_notes: null,
          approved_at: null,
          updated_at: new Date().toISOString()
        })
        .eq('id', diagnosisId)
        .eq('owner_id', user.id);

      if (updateError) throw updateError;

      const { error: historyError } = await supabase
        .from('diagnosis_versions')
        .insert({
          diagnosis_id: diagnosisId,
          owner_id: user.id,
          version_number: nextVersion,
          action: 'edited',
          snapshot: newSnapshot,
          notes: `Restauración de la versión ${version.version_number}. Se creó una nueva versión para conservar el historial.`
        });

      if (historyError) {
        throw new Error('El diagnóstico se restauró, pero no se pudo registrar la nueva versión: ' + historyError.message);
      }

      setCompany(restoredCompany);
      setIndustry(restoredIndustry);
      setChallenge(restoredChallenge);
      setOutcome(restoredOutcome);
      setResult(restoredResult);
      setReviewStatus('editing');
      setCorrectionNotes('');
      setEditing(false);
      setShowCorrectionForm(false);
      setSelectedDiagnosis(true);

      await loadDiagnoses();
      await loadVersions(diagnosisId);

    } catch (e) {
      setError('No se pudo restaurar la versión: ' +
        (e instanceof Error ? e.message : 'Error inesperado'));
    } finally {
      setRestoringVersion(null);
    }
  }

  // CLIENTES

  function startNewClient() {
    setClientForm({ ...emptyClient });
    setEditingClientId(null);
    setClientFormOpen(true);
    setError('');
  }

  function startEditClient(client: any) {
    setClientForm({
      name: client.name || '',
      industry: client.industry || '',
      email: client.email || '',
      notes: client.notes || ''
    });
    setEditingClientId(client.id);
    setClientFormOpen(true);
    setError('');
  }

  async function saveClient() {
    if (!user) return;

    if (!clientForm.name.trim()) {
      setError('El nombre del cliente es obligatorio.');
      return;
    }

    setSavingClient(true);
    setError('');

    const payload = {
      name: clientForm.name.trim(),
      industry: clientForm.industry.trim() || null,
      email: clientForm.email.trim() || null,
      notes: clientForm.notes.trim() || null
    };

    try {
      if (editingClientId) {
        const { error } = await supabase
          .from('clients')
          .update(payload)
          .eq('id', editingClientId)
          .eq('owner_id', user.id);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('clients')
          .insert({ ...payload, owner_id: user.id });

        if (error) throw error;
      }

      setClientFormOpen(false);
      setEditingClientId(null);
      setClientForm({ ...emptyClient });
      await loadClientsAndProjects();

    } catch (e) {
      setError('No se pudo guardar el cliente: ' +
        (e instanceof Error ? e.message : 'Error inesperado'));
    } finally {
      setSavingClient(false);
    }
  }

  async function deleteClient(client: any) {
    if (!user) return;

    const hasProjects = projects.some(p => p.client_id === client.id);
    const message = hasProjects
      ? `¿Eliminar a ${client.name}? Sus proyectos dejarán de estar asociados a este cliente.`
      : `¿Eliminar al cliente ${client.name}?`;

    if (!window.confirm(message)) return;

    setDeletingItem(client.id);
    setError('');

    try {
      const { error } = await supabase
        .from('clients')
        .delete()
        .eq('id', client.id)
        .eq('owner_id', user.id);

      if (error) throw error;

      await loadClientsAndProjects();
      await loadDiagnoses();

    } catch (e) {
      setError('No se pudo eliminar el cliente: ' +
        (e instanceof Error ? e.message : 'Error inesperado'));
    } finally {
      setDeletingItem(null);
    }
  }

  // PROYECTOS

  function startNewProject(clientId = '') {
    setProjectForm({
      ...emptyProject,
      client_id: clientId
    });

    setEditingProjectId(null);
    setProjectFormOpen(true);
    setError('');

    setTimeout(() => {
      projectFormRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'center'
      });
    }, 150);
  }

  function startEditProject(project: any) {
    setProjectForm({
      name: project.name || '',
      description: project.description || '',
      client_id: project.client_id || '',
      status: project.status || 'active'
    });

    setEditingProjectId(project.id);
    setProjectFormOpen(true);
    setError('');

    setTimeout(() => {
      projectFormRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'center'
      });
    }, 150);
  }

  async function saveProject() {
    if (!user) return;

    if (!projectForm.name.trim()) {
      setError('El nombre del proyecto es obligatorio.');
      return;
    }

    if (projectForm.client_id &&
      !clients.some(c => c.id === projectForm.client_id)) {
      setError('El cliente seleccionado ya no está disponible.');
      return;
    }

    setSavingProject(true);
    setError('');

    const payload = {
      name: projectForm.name.trim(),
      description: projectForm.description.trim() || null,
      client_id: projectForm.client_id || null,
      status: projectForm.status
    };

    try {
      if (editingProjectId) {
        const { error } = await supabase
          .from('projects')
          .update(payload)
          .eq('id', editingProjectId)
          .eq('owner_id', user.id);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('projects')
          .insert({ ...payload, owner_id: user.id });

        if (error) throw error;
      }

      setProjectFormOpen(false);
      setEditingProjectId(null);
      setProjectForm({ ...emptyProject });
      await loadClientsAndProjects();

    } catch (e: any) {
      console.error('Error al guardar proyecto:', e);

      const errorMessage =
        e?.message ||
        e?.details ||
        e?.hint ||
        (typeof e === 'string' ? e : JSON.stringify(e)) ||
        String(e);

      setError('No se pudo guardar el proyecto: ' + errorMessage);
    } finally {
      setSavingProject(false);
    }
  }

  async function deleteProject(project: any) {
    if (!user) return;

    if (!window.confirm(`¿Eliminar el proyecto "${project.name}"? Los diagnósticos asociados conservarán su información, pero perderán el vínculo con este proyecto.`)) {
      return;
    }

    setDeletingItem(project.id);
    setError('');

    try {
      const { error } = await supabase
        .from('projects')
        .delete()
        .eq('id', project.id)
        .eq('owner_id', user.id);

      if (error) throw error;

      await loadClientsAndProjects();
      await loadDiagnoses();

      if (selectedProjectId === project.id) setSelectedProjectId('');

    } catch (e) {
      setError('No se pudo eliminar el proyecto: ' +
        (e instanceof Error ? e.message : 'Error inesperado'));
    } finally {
      setDeletingItem(null);
    }
  }

  // VINCULAR DIAGNÓSTICO CON CLIENTE Y PROYECTO

  async function saveDiagnosisLinks() {
    if (!user || !diagnosisId) return;

    if (selectedProjectId) {
      const selectedProject = projects.find(p => p.id === selectedProjectId);

      if (!selectedProject) {
        setError('El proyecto seleccionado ya no existe.');
        return;
      }

      if (selectedClientId && selectedProject.client_id &&
        selectedProject.client_id !== selectedClientId) {
        setError('El proyecto seleccionado pertenece a otro cliente.');
        return;
      }

      if (!selectedClientId && selectedProject.client_id) {
        setError('Seleccioná el cliente al que pertenece este proyecto.');
        return;
      }
    }

    setLinkingDiagnosis(true);
    setError('');

    try {
      const { error } = await supabase
        .from('diagnoses')
        .update({
          client_id: selectedClientId || null,
          project_id: selectedProjectId || null,
          updated_at: new Date().toISOString()
        })
        .eq('id', diagnosisId)
        .eq('owner_id', user.id);

      if (error) throw error;

      await loadDiagnoses();

    } catch (e) {
      setError('No se pudo vincular el diagnóstico: ' +
        (e instanceof Error ? e.message : 'Error inesperado'));
    } finally {
      setLinkingDiagnosis(false);
    }
  }

  function statusLabel(status: string) {
    if (status === 'approved') return 'Aprobado';
    if (status === 'corrections_requested') return 'Correcciones solicitadas';
    if (status === 'editing') return 'Editado · Pendiente';
    return 'Pendiente';
  }

  function projectStatusLabel(status: string) {
    return PROJECT_STATUSES.find(s => s.value === status)?.label || 'Activo';
  }

  function clientName(id: string | null) {
    return clients.find(c => c.id === id)?.name || 'Sin cliente asociado';
  }

  function projectName(id: string | null) {
    return projects.find(p => p.id === id)?.name || 'Sin proyecto asociado';
  }

  if (authLoading) {
    return (
      <main className="auth-loading" role="status" aria-live="polite">
        <div className="auth-loading-card">
          <span className="aura-symbol">A</span>
          <div className="auth-skeleton auth-skeleton-title" />
          <div className="auth-skeleton auth-skeleton-copy" />
          <div className="auth-skeleton auth-skeleton-button" />
          <p>Preparando tu espacio de trabajo…</p>
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="login-shell">
        <section className="login-story">
          <div className="login-brand"><span className="aura-symbol">A</span><span><b>AURA</b><small>BUSINESS INTELLIGENCE</small></span></div>
          <div className="login-copy">
            <span className="login-kicker"><i /> INTELIGENCIA PARA DECIDIR</span>
            <h1>Entendé tus datos.<br /><em>Decidí con claridad.</em></h1>
            <p>Un espacio de trabajo para conectar necesidades empresariales con datos, tecnología y decisiones mejor fundamentadas.</p>
          </div>
          <div className="login-visual" aria-label="Identidad visual de AURA">
            <div className="login-visual-top"><span>BUSINESS INTELLIGENCE</span><span>01 / AURA</span></div>
            <div className="login-orbit"><i /><i /><i /><b>A</b></div>
            <div className="login-visual-bottom"><span>ANÁLISIS ESTRUCTURADO</span><span>DATOS PROTEGIDOS</span></div>
          </div>
          <div className="login-story-foot"><span>MENOS RUIDO. MÁS PERSPECTIVA.</span><span>AURA · CONSULTANT WORKSPACE</span></div>
        </section>
        <section className="login-panel">
          <div className="login-form">
            <div className="login-form-kicker">TU ESPACIO DE TRABAJO</div>
            <h2>Ingresá a AURA</h2>
            <p>Accedé a tus diagnósticos, clientes y análisis desde un solo lugar.</p>
            <button className="login-google" onClick={login} disabled={loginLoading}>
              <Chrome size={18} />{loginLoading ? 'Conectando con Google…' : 'Continuar con Google'}<ArrowRight size={16} />
            </button>
            <div className="login-security"><ShieldCheck size={15} /> Autenticación segura mediante Google y Supabase</div>
            {error && <p className="login-error" role="alert">{error}</p>}
            <div className="login-legal">Al continuar, utilizás el acceso seguro de tu cuenta. Tus datos permanecen asociados a tu usuario.</div>
          </div>
        </section>
      </main>
    );
  }

  const nav = [
    ['Inicio', BarChart3],
    ['Business-to-Technology', Layers3],
    ['Historial', History],
    ['Cartera de aprobados', Archive],
    ['Datos y análisis', Database],
    ['Clientes y proyectos', BriefcaseBusiness],
    ['Privacidad y cuenta', ShieldCheck]
  ] as const;

  const approved = diagnoses.filter(d => d.status === 'approved');
  const pending = diagnoses.filter(d => d.status !== 'approved');

  const filteredProjects = selectedClientId
    ? projects.filter(p => p.client_id === selectedClientId)
    : projects;

  return (
    <div className="shell">
      <aside className="sidebar aura-sidebar">
        <div className="brand">
          <b>A</b>
          <span><strong>AURA</strong><small>BUSINESS INTELLIGENCE</small></span>
        </div>

        <div className="aura-nav-caption">ESPACIO DE TRABAJO</div>

        <nav className="aura-navigation" aria-label="Navegación principal">
        {nav.map(([n, I]) => (
          <button key={n} className={`aura-nav-item ${page === n ? 'active' : ''}`} onClick={() => setPage(n)}>
            <I size={18} />{n}
          </button>
        ))}
        </nav>

        <div className="profile aura-private-label"><ShieldCheck size={15} /><span>Entorno privado</span><small>DATOS PROTEGIDOS</small></div>

        <div style={{ padding: 15, borderTop: '1px solid #35434d', marginTop: 15 }}>
          <small style={{ display: 'block', color: '#9eabb3', marginBottom: 8 }}>SESIÓN ACTIVA</small>
          <div style={{ fontSize: 12, overflowWrap: 'anywhere', marginBottom: 12 }}>{user.email}</div>
          <button onClick={logout} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <LogOut size={15} />Cerrar sesión
          </button>
        </div>
      </aside>

      <main className="aura-main">
        <header className="aura-topbar">
          <div className="aura-breadcrumb"><span>WORKSPACE</span><i>/</i><b>{page}</b></div>
          <div className="aura-topbar-right"><span className="status"><i />Sistema disponible</span><span className="aura-user-chip" title={user.email}>{(user.email || 'A').slice(0,1).toUpperCase()}</span><button className="aura-topbar-logout" onClick={logout} aria-label="Cerrar sesión" title="Cerrar sesión"><LogOut size={17}/></button></div>
        </header>

        <section key={page} className="content aura-page page-transition">

          {page === 'Inicio' && (
            <div className="aura-dashboard">
              <section className="aura-dashboard-welcome">
                <div>
                  <span className="aura-overline">ESPACIO DE TRABAJO</span>
                  <h1>Buen día{user.user_metadata?.full_name ? `, ${user.user_metadata.full_name.split(' ')[0]}` : ''}.</h1>
                  <p>Tu actividad de consultoría, en un solo lugar.</p>
                </div>
                <button className="primary aura-dashboard-primary" onClick={newDiagnosis}>
                  <Plus size={18} /> Nuevo diagnóstico
                </button>
              </section>

              <section className="aura-dashboard-stats" aria-label="Resumen de actividad">
                <article className="aura-stat-card aura-stat-main">
                  <span className="aura-stat-icon"><FileText size={21}/></span>
                  <div><small>DIAGNÓSTICOS</small><strong>{diagnoses.length}</strong><span>Total registrados</span></div>
                </article>
                <article className="aura-stat-card">
                  <span className="aura-stat-icon"><Activity size={21}/></span>
                  <div><small>EN REVISIÓN</small><strong>{pending.length}</strong><span>Pendientes</span></div>
                </article>
                <article className="aura-stat-card">
                  <span className="aura-stat-icon"><CheckCircle2 size={21}/></span>
                  <div><small>APROBADOS</small><strong>{approved.length}</strong><span>En tu cartera</span></div>
                </article>
                <article className="aura-stat-card">
                  <span className="aura-stat-icon"><Users size={21}/></span>
                  <div><small>CLIENTES</small><strong>{clients.length}</strong><span>En tu cartera</span></div>
                </article>
              </section>

              <section className="aura-dashboard-main">
                <div className="aura-dashboard-section">
                  <div className="aura-section-heading">
                    <div><span className="aura-overline">ACTIVIDAD RECIENTE</span><h2>Últimos diagnósticos</h2></div>
                    <button className="aura-text-action" onClick={() => setPage('Historial')}>Ver historial <ArrowRight size={16}/></button>
                  </div>
                  {historyLoading ? (
                    <div className="aura-recent-list"><div className="aura-recent-skeleton"/><div className="aura-recent-skeleton"/></div>
                  ) : diagnoses.length === 0 ? (
                    <div className="aura-dashboard-empty">
                      <span><FileText size={23}/></span>
                      <div><b>Tu espacio está listo</b><p>Creá tu primer diagnóstico para empezar.</p></div>
                      <button onClick={newDiagnosis}>Comenzar <ArrowRight size={15}/></button>
                    </div>
                  ) : (
                    <div className="aura-recent-list">
                      {diagnoses.slice(0,4).map(item => (
                        <button className="aura-recent-item" key={item.id} onClick={() => openDiagnosis(item)}>
                          <span className="aura-recent-file"><FileText size={19}/></span>
                          <span className="aura-recent-copy"><b>{item.company_name}</b><small>{item.industry || 'Sin industria'} · {new Date(item.created_at).toLocaleDateString('es-AR')}</small></span>
                          <span className={`aura-state aura-state-${item.status || 'pending'}`}>{statusLabel(item.status)}</span>
                          <ArrowRight className="aura-recent-arrow" size={17}/>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <aside className="aura-dashboard-rail">
                  <div className="aura-start-card">
                    <span className="aura-start-icon"><Layers3 size={23}/></span>
                    <span className="aura-overline">BUSINESS TO TECHNOLOGY</span>
                    <h2>De una necesidad a un plan de acción.</h2>
                    <p>Convertí un desafío empresarial en un diagnóstico estructurado.</p>
                    <button className="primary" onClick={newDiagnosis}>Iniciar diagnóstico <ArrowRight size={16}/></button>
                  </div>
                  <div className="aura-shortcuts">
                    <span className="aura-overline">ACCESOS DIRECTOS</span>
                    <button onClick={() => setPage('Clientes y proyectos')}><Users size={18}/> Clientes y proyectos <ArrowRight size={15}/></button>
                    <button onClick={() => setPage('Cartera de aprobados')}><Archive size={18}/> Cartera de aprobados <ArrowRight size={15}/></button>
                    <button onClick={() => setPage('Datos y análisis')}><Database size={18}/> Datos y análisis <ArrowRight size={15}/></button>
                  </div>
                </aside>
              </section>
            </div>
          )}

          {page === 'Historial' && (
            <>
              <div className="eyebrow">GESTIÓN DE CONSULTORÍA</div>
              <h1>Historial de <em>diagnósticos.</em></h1>
              <p className="lead">Todos tus diagnósticos, sus estados y las observaciones registradas.</p>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, margin: '25px 0' }}>
                <b>{diagnoses.length} diagnósticos registrados</b>
                <button className="primary" onClick={newDiagnosis}>Nuevo diagnóstico <ArrowRight size={16} /></button>
              </div>

              {error && <p className="error" role="alert">{error}</p>}

              {historyLoading ? <div className="panel"><div className="skeleton" /><div className="skeleton" /></div> :
                diagnoses.length === 0 ? <Empty icon={FileText} title="Tu historial está vacío" text="Cuando generes tu primer diagnóstico, aparecerá acá." /> :
                  <div className="aura-record-grid" style={{ display: 'grid', gap: 14 }}>
                    {diagnoses.map(item => (
                      <article className="panel aura-record-card" key={item.id}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                          <div>
                            <small>{item.industry || 'Industria no especificada'}</small>
                            <h3 style={{ margin: '8px 0' }}>{item.company_name}</h3>
                            <p style={{ fontSize: 13, color: '#77838a' }}>{new Date(item.created_at).toLocaleString('es-AR')}</p>
                          </div>
                          <span className="status">{statusLabel(item.status)}</span>
                        </div>
                        <p>{item.challenge}</p>
                        <p style={{ fontSize: 13 }}>Cliente: {clientName(item.client_id)} · Proyecto: {projectName(item.project_id)}</p>
                        {item.correction_notes && (
                          <div className="human"><AlertCircle /><span><b>Observaciones:</b> {item.correction_notes}</span></div>
                        )}
                        <button onClick={() => openDiagnosis(item)}>Abrir diagnóstico <ArrowRight size={16} /></button>
                      </article>
                    ))}
                  </div>
              }
            </>
          )}

          {page === 'Cartera de aprobados' && (
            <>
              <div className="eyebrow">PORTAFOLIO VALIDADO</div>
              <h1>Cartera de <em>aprobados.</em></h1>
              <p className="lead">Diagnósticos que completaron la revisión y fueron aprobados por el consultor.</p>

              <div className="panel" style={{ margin: '25px 0' }}>
                <small>PROYECTOS VALIDADOS</small>
                <h2>{approved.length} diagnósticos aprobados</h2>
              </div>

              {historyLoading ? <div className="panel"><div className="skeleton" /></div> :
                approved.length === 0 ? <Empty icon={Archive} title="Todavía no hay aprobados" text="Cuando apruebes un diagnóstico, aparecerá en esta cartera." /> :
                  <div style={{ display: 'grid', gap: 14 }}>
                    {approved.map(item => (
                      <article className="panel aura-approved-card" key={item.id}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                          <div>
                            <small>{item.industry}</small>
                            <h3>{item.company_name}</h3>
                          </div>
                          <span className="status"><CheckCircle2 size={15} /> Aprobado</span>
                        </div>
                        <p>{item.challenge}</p>
                        <p style={{ fontSize: 13 }}>Cliente: {clientName(item.client_id)} · Proyecto: {projectName(item.project_id)}</p>
                        <p style={{ fontSize: 12, color: '#77838a' }}>
                          Aprobado: {item.approved_at ? new Date(item.approved_at).toLocaleDateString('es-AR') : 'Fecha no disponible'}
                        </p>
                        <button onClick={() => openDiagnosis(item)}>Consultar diagnóstico <ArrowRight size={16} /></button>
                      </article>
                    ))}
                  </div>
              }
            </>
          )}

          {page === 'Clientes y proyectos' && (
            <>
              <div className="eyebrow">GESTIÓN COMERCIAL Y OPERATIVA</div>
              <h1>Clientes y <em>proyectos.</em></h1>
              <p className="lead">Organizá tu cartera, administrá proyectos y vinculá cada diagnóstico con su contexto empresarial.</p>

              {error && <p className="error" role="alert">{error}</p>}

              <div className="steps aura-metrics" style={{ marginTop: 25 }}>
                <article>
                  <Users />
                  <small>CLIENTES</small>
                  <h3>{clients.length}</h3>
                  <p>Clientes registrados</p>
                </article>
                <article>
                  <FolderKanban />
                  <small>PROYECTOS</small>
                  <h3>{projects.length}</h3>
                  <p>Proyectos registrados</p>
                </article>
                <article>
                  <FileText />
                  <small>DIAGNÓSTICOS VINCULADOS</small>
                  <h3>{diagnoses.filter(d => d.client_id || d.project_id).length}</h3>
                  <p>Con cliente o proyecto asociado</p>
                </article>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', margin: '30px 0 18px' }}>
                <div>
                  <h2 style={{ marginBottom: 5 }}>Clientes</h2>
                  <p style={{ margin: 0 }}>Empresas y organizaciones de tu cartera.</p>
                </div>
                <button className="primary" onClick={startNewClient}><Plus size={16} /> Nuevo cliente</button>
              </div>

              {clientFormOpen && (
                <div className="panel" style={{ marginBottom: 20 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3>{editingClientId ? 'Editar cliente' : 'Registrar cliente'}</h3>
                    <button onClick={() => setClientFormOpen(false)}><X size={16} /></button>
                  </div>

                  <label>Nombre de la empresa o cliente *
                    <input value={clientForm.name} onChange={e => setClientForm({ ...clientForm, name: e.target.value })} placeholder="Ej. Empresa Argentina S.A." />
                  </label>
                  <label>Industria o sector
                    <input value={clientForm.industry} onChange={e => setClientForm({ ...clientForm, industry: e.target.value })} placeholder="Ej. Comercio, salud, industria..." />
                  </label>
                  <label>Correo electrónico
                    <input type="email" value={clientForm.email} onChange={e => setClientForm({ ...clientForm, email: e.target.value })} placeholder="contacto@empresa.com" />
                  </label>
                  <label>Notas
                    <textarea rows={3} value={clientForm.notes} onChange={e => setClientForm({ ...clientForm, notes: e.target.value })} placeholder="Información adicional sobre el cliente..." />
                  </label>

                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 15 }}>
                    <button className="primary" onClick={saveClient} disabled={savingClient || !clientForm.name.trim()}>
                      <Save size={16} />{savingClient ? 'Guardando...' : 'Guardar cliente'}
                    </button>
                    <button onClick={() => setClientFormOpen(false)}>Cancelar</button>
                  </div>
                </div>
              )}

              {clientsLoading ? <div className="panel"><div className="skeleton" /><div className="skeleton" /></div> :
                clients.length === 0 ? (
                  <Empty icon={Users} title="Todavía no hay clientes" text="Registrá tu primer cliente para empezar a organizar tu cartera." />
                ) : (
                  <div className="aura-client-grid" style={{ display: 'grid', gap: 14 }}>
                    {clients.map(client => {
                      const clientProjects = projects.filter(p => p.client_id === client.id);
                      const clientDiagnoses = diagnoses.filter(d => d.client_id === client.id);

                      return (
                        <article className="panel aura-client-card" key={client.id}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                            <div>
                              <small>{client.industry || 'Industria no especificada'}</small>
                              <h3 style={{ margin: '7px 0' }}>{client.name}</h3>
                              {client.email && <p style={{ margin: '5px 0' }}>{client.email}</p>}
                            </div>
                            <span className="status">{clientProjects.length} proyectos</span>
                          </div>

                          {client.notes && <p style={{ whiteSpace: 'pre-wrap' }}>{client.notes}</p>}

                          <p style={{ fontSize: 13, color: '#77838a' }}>{clientDiagnoses.length} diagnósticos asociados</p>

                          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
                            <button onClick={() => startNewProject(client.id)}><Plus size={15} /> Crear proyecto</button>
                            <button onClick={() => startEditClient(client)}><Pencil size={15} /> Editar</button>
                            <button onClick={() => deleteClient(client)} disabled={deletingItem === client.id}>
                              <Trash2 size={15} />{deletingItem === client.id ? 'Eliminando...' : 'Eliminar'}
                            </button>
                          </div>

                          {clientProjects.length > 0 && (
                            <div style={{ marginTop: 18, paddingTop: 15, borderTop: '1px solid #35434d' }}>
                              <small>PROYECTOS DEL CLIENTE</small>
                              {clientProjects.map(project => (
                                <div key={project.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center', flexWrap: 'wrap', padding: '10px 0' }}>
                                  <div>
                                    <b>{project.name}</b>
                                    <p style={{ fontSize: 12, margin: '4px 0' }}>{projectStatusLabel(project.status)}</p>
                                  </div>
                                  <div style={{ display: 'flex', gap: 7 }}>
                                    <button onClick={() => startEditProject(project)}><Pencil size={14} /> Editar</button>
                                    <button onClick={() => deleteProject(project)} disabled={deletingItem === project.id}><Trash2 size={14} /></button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', margin: '35px 0 18px' }}>
                <div>
                  <h2 style={{ marginBottom: 5 }}>Proyectos</h2>
                  <p style={{ margin: 0 }}>Seguimiento de los trabajos y sus estados.</p>
                </div>
                <button className="primary" onClick={() => startNewProject()}><Plus size={16} /> Nuevo proyecto</button>
              </div>

              {projectFormOpen && (
                <div
                  ref={projectFormRef}
                  className="panel"
                  style={{ marginBottom: 20 }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3>{editingProjectId ? 'Editar proyecto' : 'Crear proyecto'}</h3>
                    <button onClick={() => setProjectFormOpen(false)}><X size={16} /></button>
                  </div>

                  <label>Nombre del proyecto *
                    <input value={projectForm.name} onChange={e => setProjectForm({ ...projectForm, name: e.target.value })} placeholder="Ej. Análisis de ventas" />
                  </label>
                  <label>Cliente asociado
                    <select value={projectForm.client_id} onChange={e => setProjectForm({ ...projectForm, client_id: e.target.value })}>
                      <option value="">Sin cliente asociado</option>
                      {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </label>
                  <label>Descripción
                    <textarea rows={3} value={projectForm.description} onChange={e => setProjectForm({ ...projectForm, description: e.target.value })} placeholder="Objetivo y alcance del proyecto..." />
                  </label>
                  <label>Estado
                    <select value={projectForm.status} onChange={e => setProjectForm({ ...projectForm, status: e.target.value })}>
                      {PROJECT_STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                    </select>
                  </label>

                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 15 }}>
                    <button className="primary" onClick={saveProject} disabled={savingProject || !projectForm.name.trim()}>
                      <Save size={16} />{savingProject ? 'Guardando...' : 'Guardar proyecto'}
                    </button>
                    <button onClick={() => setProjectFormOpen(false)}>Cancelar</button>
                  </div>
                </div>
              )}

              {projects.length === 0 ? (
                <Empty icon={FolderKanban} title="Todavía no hay proyectos" text="Creá un proyecto y, si corresponde, vinculalo con uno de tus clientes." />
              ) : (
                <div className="aura-project-grid" style={{ display: 'grid', gap: 14 }}>
                  {projects.map(project => (
                    <article className="panel aura-project-card" key={project.id}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                        <div>
                          <small>PROYECTO</small>
                          <h3 style={{ margin: '7px 0' }}>{project.name}</h3>
                          <p style={{ fontSize: 13 }}>Cliente: {clientName(project.client_id)}</p>
                        </div>
                        <span className="status">{projectStatusLabel(project.status)}</span>
                      </div>
                      {project.description && <p style={{ whiteSpace: 'pre-wrap' }}>{project.description}</p>}
                      <p style={{ fontSize: 13, color: '#77838a' }}>
                        {diagnoses.filter(d => d.project_id === project.id).length} diagnósticos asociados
                      </p>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button onClick={() => startEditProject(project)}><Pencil size={15} /> Editar</button>
                        <button onClick={() => deleteProject(project)} disabled={deletingItem === project.id}>
                          <Trash2 size={15} />{deletingItem === project.id ? 'Eliminando...' : 'Eliminar'}
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </>
          )}

          {page === 'Business-to-Technology' && (
            <>
              <div className="eyebrow">MÓDULO PRINCIPAL · BUSINESS-TO-TECHNOLOGY TRANSLATION</div>
              <h1>Entendamos el <em>desafío.</em></h1>
              <p className="lead">Primero el negocio. Después, la tecnología adecuada.</p>

              {!result && (
                <div className="columns">
                  <section className="panel aura-diagnosis-form">
                    <div className="aura-form-step"><span>01</span><div><small>ETAPA 01 / DESCUBRIMIENTO</small><b>Definición del contexto</b></div></div>
                    <h2>Contexto empresarial</h2>
                    <label>Empresa o proyecto
                      <input value={company} onChange={e => setCompany(e.target.value)} />
                    </label>
                    <label>Industria o sector
                      <input value={industry} onChange={e => setIndustry(e.target.value)} />
                    </label>
                    <label>¿Qué problema enfrenta?
                      <textarea rows={4} value={challenge} onChange={e => setChallenge(e.target.value)} />
                    </label>
                    <label>¿Qué resultado busca?
                      <textarea rows={3} value={outcome} onChange={e => setOutcome(e.target.value)} />
                    </label>

                    {error && <p className="error" role="alert">{error}</p>}

                    <button className="primary wide"
                      disabled={loading || challenge.length < 20 || outcome.length < 10 || !company.trim() || !industry.trim()}
                      onClick={run}>
                      {loading ? 'Preparando traducción…' : 'Generar traducción inicial'} <ArrowRight size={16} />
                    </button>
                  </section>

                  <section className="explain aura-method-card">
                    <Layers3 />
                    <small>BUSINESS-TO-TECHNOLOGY</small>
                    <h2>El puente entre lo que el negocio necesita y lo que la tecnología puede resolver.</h2>
                    <p>AURA transforma desafíos empresariales en problemas estructurados, preguntas analíticas y requisitos tecnológicos.</p>
                    <div className="example">
                      <small>NECESIDAD DEL CLIENTE</small>
                      <b>“Vendemos más, pero ganamos menos.”</b>
                      <ArrowRight />
                      <small>TRADUCCIÓN AURA</small>
                      <b>Investigar margen por producto, canal, cliente y evolución temporal.</b>
                    </div>
                  </section>
                </div>
              )}

              {loading && (
                <div className="panel" role="status">
                  <b>AURA está analizando el desafío...</b>
                  <div className="skeleton" /><div className="skeleton" /><div className="skeleton short" />
                </div>
              )}

              {result && (
                <section ref={resultRef} className="panel results aura-diagnosis-result">
                  {reviewStatus === 'approved' && !editing ? (
                    <div style={{ textAlign: 'center', padding: '35px 15px' }}>
                      <div style={{ width: 64, height: 64, borderRadius: '50%', margin: '0 auto 20px', display: 'grid', placeItems: 'center', background: '#e1f1e8', color: '#24734b' }}>
                        <Check size={32} />
                      </div>
                      <small>VALIDACIÓN COMPLETADA</small>
                      <h2>Diagnóstico aprobado</h2>
                      <p>El diagnóstico de <b>{company}</b> ya forma parte de tu cartera de aprobados.</p>
                      <button className="primary" onClick={() => setPage('Cartera de aprobados')}>Ir a cartera <ArrowRight size={16} /></button>
                      <button onClick={newDiagnosis}>Crear otro diagnóstico</button>
                    </div>
                  ) : (
                    <>
                      {selectedDiagnosis && <div className="human"><History /><span><b>Diagnóstico recuperado.</b> Registro guardado en Supabase.</span></div>}

                      {reviewStatus === 'corrections_requested' && (
                        <div className="human" style={{ marginBottom: 20 }}>
                          <AlertCircle />
                          <span><b>Correcciones solicitadas.</b> Revisá las observaciones y realizá los cambios necesarios.</span>
                        </div>
                      )}

                      {correctionNotes && reviewStatus === 'corrections_requested' && (
                        <div className="panel" style={{ marginBottom: 20 }}>
                          <small>OBSERVACIONES DEL CONSULTOR</small>
                          <p style={{ whiteSpace: 'pre-wrap' }}>{correctionNotes}</p>
                        </div>
                      )}

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                        <div>
                          <small>{editing ? 'MODO DE EDICIÓN' : 'DIAGNÓSTICO · REVISIÓN HUMANA'}</small>
                          <h2>Diagnóstico y traducción empresarial</h2>
                        </div>
                        {!editing && <button onClick={startEditing}><Pencil size={16} /> Editar diagnóstico</button>}
                      </div>

                      {!editing ? (
                        <>
                          <h3>1. Comprensión del negocio</h3>
                          <p>{result.business_summary}</p>
                          <h3>2. Problema estructurado</h3>
                          <p>{result.problem_statement}</p>
                          <h3>3. Objetivos identificados</h3>
                          <ul>{result.objectives?.map((item: string, i: number) => <li key={i}>{item}</li>)}</ul>

                          <div className="columns">
                            <div>
                              <h3>4. Preguntas analíticas</h3>
                              <ul>{result.analytical_questions?.map((item: string, i: number) => <li key={i}>{item}</li>)}</ul>
                            </div>
                            <div>
                              <h3>5. Datos necesarios</h3>
                              <ul>{result.data_requirements?.map((item: string, i: number) => <li key={i}>{item}</li>)}</ul>
                            </div>
                          </div>

                          <h3>6. Propuesta de trabajo</h3>
                          {Array.isArray(result.proposed_approach) && result.proposed_approach.map((step: any, i: number) => (
                            <article className="requirement" key={i} style={{ marginTop: 18, marginBottom: 22, padding: 22, borderRadius: 12 }}>
                              <small style={{ color: '#a17d3e' }}>ETAPA {String(i + 1).padStart(2, '0')}</small>
                              <h3>{step.title || `Etapa ${i + 1}`}</h3>
                              <h4><Target size={17} /> Objetivo</h4>
                              <p>{step.objective}</p>
                              <h4><ClipboardList size={17} /> Actividades y tareas</h4>
                              <ul>{step.activities?.map((item: string, j: number) => <li key={j}>{item}</li>)}</ul>
                              <h4><PackageCheck size={17} /> Entregables</h4>
                              <ul>{step.deliverables?.map((item: string, j: number) => <li key={j}>{item}</li>)}</ul>
                              <h4><Wrench size={17} /> Herramientas y tecnologías</h4>
                              <ul>{step.tools?.map((item: string, j: number) => <li key={j}>{item}</li>)}</ul>
                              <h4><Lightbulb size={17} /> Resultado esperado</h4>
                              <p>{step.expected_result}</p>
                              <h4><CircleCheck size={17} /> Criterio de validación</h4>
                              <p>{step.validation_criteria}</p>
                            </article>
                          ))}

                          <h3>7. Supuestos y brechas</h3>
                          <ul>{result.assumptions_and_gaps?.map((item: any, i: number) => <li key={i}>{typeof item === 'string' ? item : item.description || item.assumption || JSON.stringify(item)}</li>)}</ul>

                          <h3>8. Requisitos identificados</h3>
                          {result.requirements?.map((item: any, i: number) => (
                            <article className="requirement" key={item.id || i}>
                              <small>{item.id} · {item.category} · Prioridad: {item.priority || 'Por definir'}</small>
                              <b>{item.title}</b><p>{item.description}</p>
                            </article>
                          ))}

                          <div className="panel" style={{ marginTop: 25 }}>
                            <small>ASOCIACIÓN COMERCIAL</small>
                            <h3>Cliente y proyecto</h3>
                            <p>Vinculá este diagnóstico con un cliente y un proyecto de tu cartera.</p>

                            <label>Cliente
                              <select value={selectedClientId} onChange={e => {
                                setSelectedClientId(e.target.value);
                                setSelectedProjectId('');
                              }}>
                                <option value="">Sin cliente asociado</option>
                                {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                              </select>
                            </label>

                            <label>Proyecto
                              <select value={selectedProjectId} onChange={e => setSelectedProjectId(e.target.value)} disabled={!selectedClientId}>
                                <option value="">Sin proyecto asociado</option>
                                {projects.filter(p => p.client_id === selectedClientId).map(p => (
                                  <option key={p.id} value={p.id}>{p.name}</option>
                                ))}
                              </select>
                            </label>

                            {!selectedClientId && projects.some(p => !p.client_id) && (
                              <p style={{ fontSize: 12 }}>Los proyectos sin cliente asociado se administran desde Clientes y proyectos.</p>
                            )}

                            <button className="primary" onClick={saveDiagnosisLinks} disabled={linkingDiagnosis || !diagnosisId}>
                              <Save size={16} />{linkingDiagnosis ? 'Guardando vínculo...' : 'Guardar asociación'}
                            </button>
                          </div>

                          <div className="panel" style={{ marginTop: 25 }}>
                            <small>VALIDACIÓN DEL CONSULTOR</small>
                            <h3>Revisión humana</h3>
                            <p>{result.disclaimer || 'Este diagnóstico requiere revisión y aprobación del consultor.'}</p>

                            {reviewStatus !== 'approved' && (
                              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 20 }}>
                                <button className="primary" onClick={approveDiagnosis}><Check size={16} /> Aprobar diagnóstico</button>
                                <button onClick={() => { setShowCorrectionForm(!showCorrectionForm); setError(''); }}>
                                  <AlertCircle size={16} /> Solicitar correcciones
                                </button>
                              </div>
                            )}

                            {showCorrectionForm && (
                              <div className="panel" style={{ marginTop: 20 }}>
                                <small>NUEVA SOLICITUD DE CORRECCIONES</small>
                                <h3>¿Qué necesita corregirse?</h3>
                                <p>Detallá los puntos que deben revisarse. Estas observaciones quedarán guardadas en el diagnóstico y en su historial.</p>
                                <textarea rows={5} value={correctionNotes} onChange={e => setCorrectionNotes(e.target.value)} placeholder="Ejemplo: revisar los objetivos, ampliar el análisis de rentabilidad y justificar la selección de herramientas..." />
                                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 15 }}>
                                  <button className="primary" onClick={requestCorrections} disabled={savingCorrection || !correctionNotes.trim()}>
                                    <AlertCircle size={16} />{savingCorrection ? 'Registrando...' : 'Registrar solicitud'}
                                  </button>
                                  <button onClick={() => setShowCorrectionForm(false)}><X size={16} /> Cancelar</button>
                                </div>
                              </div>
                            )}

                            {error && <p className="error" role="alert">{error}</p>}
                          </div>

                          <div style={{ marginTop: 20 }}>
                            <button onClick={() => diagnosisId && loadVersions(diagnosisId)}><History size={16} /> Consultar historial de versiones</button>
                          </div>

                          {showVersions && (
                            <div className="panel" style={{ marginTop: 20 }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <h3><History size={17} /> Historial de versiones</h3>
                                <button onClick={() => setShowVersions(false)}><X size={16} /></button>
                              </div>

                              {versionsLoading ? <p>Cargando versiones...</p> :
                                versions.length === 0 ? <p>No hay versiones registradas.</p> :
                                  <div style={{ display: 'grid', gap: 12 }}>
                                    {versions.map(v => (
                                      <article className="requirement" key={v.id}>
                                        <small>VERSIÓN {v.version_number} · {v.action === 'created' ? 'Creación' : v.action === 'approved' ? 'Aprobación' : v.action === 'corrections_requested' ? 'Correcciones solicitadas' : 'Edición o restauración'}</small>
                                        <p style={{ whiteSpace: 'pre-wrap' }}>{v.notes || 'Sin observaciones.'}</p>
                                        <p style={{ fontSize: 12, color: '#77838a' }}>{new Date(v.created_at).toLocaleString('es-AR')}</p>
                                        <button onClick={() => restoreVersion(v)} disabled={restoringVersion !== null} style={{ marginTop: 8 }}>
                                          {restoringVersion === v.id ? <RefreshCw size={15} /> : <History size={15} />}
                                          {restoringVersion === v.id ? 'Restaurando...' : `Restaurar versión ${v.version_number}`}
                                        </button>
                                      </article>
                                    ))}
                                  </div>
                              }
                            </div>
                          )}
                        </>
                      ) : (
                        <div style={{ marginTop: 20 }}>
                          <div className="human"><Pencil /><span><b>Edición del diagnóstico.</b> Los cambios se guardarán como una nueva versión.</span></div>

                          <label>Empresa o proyecto
                            <input value={editCompany} onChange={e => setEditCompany(e.target.value)} />
                          </label>
                          <label>Industria
                            <input value={editIndustry} onChange={e => setEditIndustry(e.target.value)} />
                          </label>
                          <label>Problema empresarial
                            <textarea rows={4} value={editChallenge} onChange={e => setEditChallenge(e.target.value)} />
                          </label>
                          <label>Resultado buscado
                            <textarea rows={3} value={editOutcome} onChange={e => setEditOutcome(e.target.value)} />
                          </label>

                          <h3>Contenido del diagnóstico</h3>

                          <label>Comprensión del negocio
                            <textarea rows={4} value={editResult.business_summary || ''} onChange={e => setEditResult({ ...editResult, business_summary: e.target.value })} />
                          </label>
                          <label>Problema estructurado
                            <textarea rows={4} value={editResult.problem_statement || ''} onChange={e => setEditResult({ ...editResult, problem_statement: e.target.value })} />
                          </label>
                          <label>Objetivos (uno por línea)
                            <textarea rows={5} value={(editResult.objectives || []).join('\n')} onChange={e => setEditResult({ ...editResult, objectives: e.target.value.split('\n') })} />
                          </label>
                          <label>Preguntas analíticas (una por línea)
                            <textarea rows={5} value={(editResult.analytical_questions || []).join('\n')} onChange={e => setEditResult({ ...editResult, analytical_questions: e.target.value.split('\n') })} />
                          </label>
                          <label>Datos necesarios (uno por línea)
                            <textarea rows={5} value={(editResult.data_requirements || []).join('\n')} onChange={e => setEditResult({ ...editResult, data_requirements: e.target.value.split('\n') })} />
                          </label>
                          <label>Observaciones de esta edición
                            <textarea rows={3} value={editNotes} onChange={e => setEditNotes(e.target.value)} placeholder="Describí los cambios realizados..." />
                          </label>

                          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 20 }}>
                            <button className="primary" onClick={saveEdit} disabled={savingEdit}>
                              <Save size={16} />{savingEdit ? 'Guardando...' : 'Guardar nueva versión'}
                            </button>
                            <button onClick={cancelEditing}><X size={16} /> Cancelar</button>
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  {error && <p className="error" role="alert">{error}</p>}
                </section>
              )}
            </>
          )}

          {page === 'Privacidad y cuenta' && (
            <PrivacySettings user={user} onAccountDeleted={async () => {
              await supabase.auth.signOut({ scope: 'local' });
              setUser(null);
              setPage('Inicio');
            }} />
          )}

          {page === 'Datos y análisis' && (
            <Suspense fallback={<div role="status" aria-live="polite" style={{ padding: 24 }}>Cargando el módulo de análisis...</div>}>
              <DataAnalysis user={user} />
            </Suspense>
          )}

          <footer>
            AURA · BUSINESS INTELLIGENCE CONSULTANT
            <span>BUILD 0.8.0 · DEVELOPMENT PREVIEW</span>
          </footer>
        </section>
      </main>
    </div>
  );
}

function Empty({ icon: Icon, title, text }: any) {
  return (
    <div className="empty">
      <Icon />
      <h2>{title}</h2>
      <p>{text}</p>
      <small>ÁREA DE TRABAJO</small>
    </div>
  );
}
