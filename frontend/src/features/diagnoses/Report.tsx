import { Panel } from '../../ui';
import { useI18n } from '../../i18n';

const text = (item: any) => typeof item === 'string' ? item : item.description || item.assumption || JSON.stringify(item);
const Items = ({ items }: { items?: any[] }) => {
  const { language } = useI18n();
  return items?.length ? <ul>{items.map((item, i) => <li key={i}>{text(item)}</li>)}</ul> : <p className="muted">{language === 'en' ? 'No data.' : 'Sin datos.'}</p>;
};

export const SECTIONS = [
  ['negocio', 'Negocio y problema'], ['preguntas', 'Preguntas y datos'], ['propuesta', 'Propuesta de trabajo'],
  ['requisitos', 'Supuestos y requisitos']
] as const;

export default function Report({ result }: { result: any }) {
  const { language } = useI18n();
  const t = (es: string, en: string) => language === 'en' ? en : es;
  return (
    <div className="report">
      <Panel className="anchor" title={<span id="negocio">{t('Negocio y problema','Business and problem')}</span>}>
        <h3>{t('Comprensión del negocio','Business understanding')}</h3><p>{result.business_summary}</p>
        <h3>{t('Problema estructurado','Structured problem')}</h3><p>{result.problem_statement}</p>
        <h3>{t('Objetivos','Objectives')}</h3><Items items={result.objectives} />
      </Panel>
      <Panel className="anchor" title={<span id="preguntas">{t('Preguntas y datos','Questions and data')}</span>}>
        <div className="form-grid">
          <div><h3>{t('Preguntas analíticas','Analytical questions')}</h3><Items items={result.analytical_questions} /></div>
          <div><h3>{t('Datos necesarios','Required data')}</h3><Items items={result.data_requirements} /></div>
        </div>
      </Panel>
      <Panel className="anchor" title={<span id="propuesta">{t('Propuesta de trabajo','Proposed approach')}</span>}>
        {Array.isArray(result.proposed_approach) && result.proposed_approach.map((step: any, i: number) => (
          <details className="stage" key={i} open={i === 0}>
            <summary><span className="stage-number">{i + 1}</span>{step.title || (language === 'en' ? `Stage ${i + 1}` : `Etapa ${i + 1}`)}</summary>
            <h4>{t('Objetivo','Objective')}</h4><p>{step.objective}</p>
            <h4>{t('Actividades','Activities')}</h4><Items items={step.activities} />
            <h4>{t('Entregables','Deliverables')}</h4><Items items={step.deliverables} />
            <h4>{t('Herramientas','Tools')}</h4><Items items={step.tools} />
            <h4>{t('Resultado esperado','Expected outcome')}</h4><p>{step.expected_result}</p>
            <h4>{t('Criterio de validación','Validation criteria')}</h4><p>{step.validation_criteria}</p>
          </details>
        ))}
      </Panel>
      <Panel className="anchor" title={<span id="requisitos">{t('Supuestos y requisitos','Assumptions and requirements')}</span>}>
        <h3>{t('Supuestos y brechas','Assumptions and gaps')}</h3><Items items={result.assumptions_and_gaps} />
        <h3>{t('Requisitos identificados','Identified requirements')}</h3>
        {result.requirements?.map((item: any, i: number) => (
          <article className="requirement" key={item.id || i}>
            <b>{item.title}</b>
            <p>{item.description}</p>
            <small>{[item.id, item.category, (language === 'en' ? `Priority: ${item.priority || 'to be defined'}` : `Prioridad: ${item.priority || 'por definir'}`)].filter(Boolean).join(' · ')}</small>
          </article>
        ))}
      </Panel>
    </div>
  );
}
