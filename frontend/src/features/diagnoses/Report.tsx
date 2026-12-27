import { Panel } from '../../ui';

const text = (item: any) => typeof item === 'string' ? item : item.description || item.assumption || JSON.stringify(item);
const Items = ({ items }: { items?: any[] }) =>
  items?.length ? <ul>{items.map((item, i) => <li key={i}>{text(item)}</li>)}</ul> : <p className="muted">Sin datos.</p>;

export const SECTIONS = [
  ['negocio', 'Negocio y problema'], ['preguntas', 'Preguntas y datos'], ['propuesta', 'Propuesta de trabajo'],
  ['requisitos', 'Supuestos y requisitos']
] as const;

export default function Report({ result }: { result: any }) {
  return (
    <div className="report">
      <Panel className="anchor" title={<span id="negocio">Negocio y problema</span>}>
        <h3>Comprensión del negocio</h3><p>{result.business_summary}</p>
        <h3>Problema estructurado</h3><p>{result.problem_statement}</p>
        <h3>Objetivos</h3><Items items={result.objectives} />
      </Panel>
      <Panel className="anchor" title={<span id="preguntas">Preguntas y datos</span>}>
        <div className="form-grid">
          <div><h3>Preguntas analíticas</h3><Items items={result.analytical_questions} /></div>
          <div><h3>Datos necesarios</h3><Items items={result.data_requirements} /></div>
        </div>
      </Panel>
      <Panel className="anchor" title={<span id="propuesta">Propuesta de trabajo</span>}>
        {Array.isArray(result.proposed_approach) && result.proposed_approach.map((step: any, i: number) => (
          <details className="stage" key={i} open={i === 0}>
            <summary><span className="stage-number">{i + 1}</span>{step.title || `Etapa ${i + 1}`}</summary>
            <h4>Objetivo</h4><p>{step.objective}</p>
            <h4>Actividades</h4><Items items={step.activities} />
            <h4>Entregables</h4><Items items={step.deliverables} />
            <h4>Herramientas</h4><Items items={step.tools} />
            <h4>Resultado esperado</h4><p>{step.expected_result}</p>
            <h4>Criterio de validación</h4><p>{step.validation_criteria}</p>
          </details>
        ))}
      </Panel>
      <Panel className="anchor" title={<span id="requisitos">Supuestos y requisitos</span>}>
        <h3>Supuestos y brechas</h3><Items items={result.assumptions_and_gaps} />
        <h3>Requisitos identificados</h3>
        {result.requirements?.map((item: any, i: number) => (
          <article className="requirement" key={item.id || i}>
            <b>{item.title}</b>
            <p>{item.description}</p>
            <small>{[item.id, item.category, `Prioridad: ${item.priority || 'por definir'}`].filter(Boolean).join(' · ')}</small>
          </article>
        ))}
      </Panel>
    </div>
  );
}
