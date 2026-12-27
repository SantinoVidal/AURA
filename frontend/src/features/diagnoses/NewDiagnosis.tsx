import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useWorkspace } from '../../data/workspace';
import { createDiagnosis } from '../../data/diagnoses';
import { errorText } from '../../data/types';
import { useFeedback } from '../../ui/feedback';
import { Button, ErrorState, PageHeader, Panel, Skeleton, TextArea, TextInput } from '../../ui';
import { useI18n } from '../../i18n';

export default function NewDiagnosis() {
  const { user, reload } = useWorkspace();
  const { language } = useI18n();
  const { success, failure } = useFeedback();
  const navigate = useNavigate();
  const [form, setForm] = useState({ company_name: '', industry: '', challenge: '', desired_outcome: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const ready = form.challenge.length >= 20 && form.desired_outcome.length >= 10 && !!form.company_name.trim() && !!form.industry.trim();
  const bind = (key: keyof typeof form) => ({
    value: form[key], disabled: loading,
    onChange: (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value })
  });

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!ready || loading) return;
    setLoading(true);
    setError('');
    try {
      const { id, warning } = await createDiagnosis(user.id, form, language);
      await reload();
      if (warning) failure(warning); else success('Diagnóstico generado y guardado.');
      navigate(`/diagnosticos/${id}`);
    } catch (e) {
      setError(errorText(e));
      setLoading(false);
    }
  }

  return (
    <>
      <PageHeader title={language === 'en' ? 'New diagnosis' : 'Nuevo diagnóstico'} description={language === 'en' ? 'Business first. Then the right technology.' : 'Primero el negocio. Después, la tecnología adecuada.'} />
      <div className="split">
        <Panel title="Contexto empresarial">
          <form onSubmit={submit} className="form">
            <div className="form-grid">
              <TextInput label={language === 'en' ? 'Company or project' : 'Empresa o proyecto'} required {...bind('company_name')} />
              <TextInput label={language === 'en' ? 'Industry or sector' : 'Industria o sector'} required {...bind('industry')} />
            </div>
            <TextArea label={language === 'en' ? 'What problem are you facing?' : '¿Qué problema enfrenta?'} required hint="Al menos 20 caracteres." {...bind('challenge')} />
            <TextArea label={language === 'en' ? 'What outcome are you looking for?' : '¿Qué resultado busca?'} required rows={3} hint="Al menos 10 caracteres." {...bind('desired_outcome')} />
            {error && <ErrorState message={error} />}
            {loading && <div><p role="status">AURA está analizando el desafío.</p><Skeleton rows={3} /></div>}
            <Button type="submit" variant="primary" icon={ArrowRight} disabled={!ready} loading={loading}>{language === 'en' ? 'Generate diagnosis' : 'Generar diagnóstico'}</Button>
          </form>
        </Panel>
        <Panel title="Qué vas a recibir">
          <ol className="steps">
            <li><b>Problema estructurado</b><span>Comprensión del negocio y objetivos.</span></li>
            <li><b>Preguntas y datos</b><span>Qué analizar y con qué información.</span></li>
            <li><b>Propuesta por etapas</b><span>Actividades, entregables y criterios de validación.</span></li>
            <li><b>Revisión humana</b><span>Editás, pedís correcciones o aprobás.</span></li>
          </ol>
        </Panel>
      </div>
    </>
  );
}
