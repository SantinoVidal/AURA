import { CheckCircle2 } from 'lucide-react';
import { Badge, Meter, Panel, Tone } from '../../ui';
import { formatNumber, priorityLabel, safeArray, type AnalysisResult, type Summary, type ValidationFinding } from './logic';

const SEVERITY: Record<ValidationFinding['severity'], [Tone, string]> = {
  high: ['danger', 'Prioridad alta'], medium: ['warning', 'Revisar'], info: ['info', 'Informativo']
};
const PRIORITY: Record<string, Tone> = { high: 'danger', medium: 'warning' };

export function Findings({ items }: { items: ValidationFinding[] }) {
  if (!items.length) return <p className="muted"><CheckCircle2 size={18} aria-hidden /> No se detectaron problemas con las validaciones automáticas.</p>;
  return (
    <div className="findings">
      {items.map(item => (
        <details key={item.id} open={item.severity === 'high'}>
          <summary><Badge tone={SEVERITY[item.severity][0]}>{SEVERITY[item.severity][1]}</Badge>{item.title}</summary>
          <p>{item.description}</p>
          <dl className="facts">
            <dt>Filas afectadas</dt><dd>{item.rows || 'No identificadas'}</dd>
            <dt>Columnas</dt><dd>{item.columns || 'No identificadas'}</dd>
            <dt>Evidencia</dt><dd>{item.evidence}</dd>
            <dt>Impacto</dt><dd>{item.impact}</dd>
            <dt>Acción recomendada</dt><dd>{item.action}</dd>
          </dl>
        </details>
      ))}
    </div>
  );
}

export function Quality({ summary }: { summary: Summary }) {
  const { rowCount, columnCount, missingTotal, profiles, validationFindings } = summary;
  const cells = rowCount * columnCount;
  return (
    <>
      <Panel title="Completitud por columna" description={`Completitud general: ${cells ? formatNumber(100 * (1 - missingTotal / cells)) : 0}%`}>
        {profiles.map(p => (
          <Meter key={p.name} label={p.name} value={rowCount - p.missing} max={rowCount}
            detail={`${formatNumber(rowCount ? 100 * (rowCount - p.missing) / rowCount : 0)}% · ${p.missing} faltantes`} />
        ))}
      </Panel>
      <Panel title="Hallazgos y validación automática"
        description="Las filas indicadas corresponden al archivo original, contando el encabezado como fila 1.">
        <Findings items={validationFindings} />
      </Panel>
    </>
  );
}

export function Statistics({ summary }: { summary: Summary }) {
  const numeric = summary.profiles.filter(p => p.numeric);
  const others = summary.profiles.filter(p => !p.numeric);
  return (
    <>
      {numeric.length > 0 && (
        <Panel flush title="Columnas numéricas">
          <div className="scroll-x">
            <table className="table">
              <thead><tr><th>Columna</th>{['Mínimo', 'Máximo', 'Promedio', 'Mediana', 'Suma'].map(h => <th key={h} className="num">{h}</th>)}</tr></thead>
              <tbody>{numeric.map(p => (
                <tr key={p.name}><th scope="row">{p.name}</th>
                  {[p.numeric!.min, p.numeric!.max, p.numeric!.average, p.numeric!.median, p.numeric!.sum].map((v, i) => <td key={i} className="num">{formatNumber(v)}</td>)}
                </tr>
              ))}</tbody>
            </table>
          </div>
        </Panel>
      )}
      <div className="columns-auto">
        {others.map(p => (
          <Panel key={p.name} title={p.name} description={`${p.type} · ${p.unique} valores únicos`}>
            {p.categories?.map(c => <Meter key={c.value} label={c.value} value={c.count} max={p.categories![0].count} detail={formatNumber(c.count)} />)}
          </Panel>
        ))}
      </div>
    </>
  );
}

const LISTS = [
  ['patterns', 'Patrones identificados'], ['anomalies', 'Anomalías detectadas'], ['data_quality', 'Calidad de los datos'],
  ['opportunities', 'Oportunidades'], ['limitations', 'Limitaciones'], ['next_steps', 'Próximos pasos']
] as const;

export function AiReport({ analysis }: { analysis: AnalysisResult }) {
  return (
    <div className="report">
      <h3>Resumen ejecutivo</h3>
      <p className="pre">{String(analysis.executive_summary || analysis.summary || 'No se generó un resumen ejecutivo.')}</p>

      {safeArray(analysis.key_findings).length > 0 && <h3>Hallazgos principales</h3>}
      {safeArray(analysis.key_findings).map((item, i) => (
        <article className="requirement" key={i}>
          <b>{String(item?.title || `Hallazgo ${i + 1}`)}</b> <Badge tone={PRIORITY[item?.importance]}>Importancia: {priorityLabel(item?.importance)}</Badge>
          <p>{String(item?.description || '')}</p>
          {item?.evidence && <small>Evidencia: {String(item.evidence)}</small>}
        </article>
      ))}

      {safeArray(analysis.recommendations).length > 0 && <h3>Recomendaciones</h3>}
      {safeArray(analysis.recommendations).map((item, i) => (
        <article className="requirement" key={i}>
          <b>{typeof item === 'string' ? `Recomendación ${i + 1}` : item?.title || `Recomendación ${i + 1}`}</b>{' '}
          {typeof item !== 'string' && <Badge tone={PRIORITY[item?.priority] || 'success'}>Prioridad {priorityLabel(item?.priority)}</Badge>}
          <p>{typeof item === 'string' ? item : String(item?.description || '')}</p>
        </article>
      ))}

      {LISTS.map(([key, title]) => {
        const items = safeArray(analysis[key]);
        return items.length > 0 && (
          <section key={key}>
            <h3>{title}</h3>
            <ul>{items.map((item, i) => <li key={i}>{typeof item === 'string' ? item : String(item?.description || item?.title || JSON.stringify(item))}</li>)}</ul>
          </section>
        );
      })}

      <p className="muted">{String(analysis.disclaimer || 'Análisis generado mediante inteligencia artificial. Validá los resultados antes de tomar decisiones empresariales.')}</p>
      {analysis.ai_model && <p className="muted">Modelo utilizado: {String(analysis.ai_model)}</p>}
    </div>
  );
}
