import { CheckCircle2 } from 'lucide-react';
import { useI18n } from '../../i18n';
import { Badge, Meter, Panel, Tone } from '../../ui';
import { formatNumber, priorityLabel, safeArray, type AnalysisResult, type Summary, type ValidationFinding } from './logic';

const SEVERITY: Record<ValidationFinding['severity'], [Tone, string]> = {
  high: ['danger', 'Prioridad alta'], medium: ['warning', 'Revisar'], info: ['info', 'Informativo']
};
const PRIORITY: Record<string, Tone> = { high: 'danger', medium: 'warning' };

export function Findings({ items }: { items: ValidationFinding[] }) {
  const { language } = useI18n();
  if (!items.length) return <p className="muted"><CheckCircle2 size={18} aria-hidden /> {language === 'en' ? 'No issues were detected by automatic validation.' : 'No se detectaron problemas con las validaciones automáticas.'}</p>;
  return (
    <div className="findings">
      {items.map(item => (
        <details key={item.id} open={item.severity === 'high'}>
          <summary><Badge tone={SEVERITY[item.severity][0]}>{SEVERITY[item.severity][1]}</Badge>{item.title}</summary>
          <p>{item.description}</p>
          <dl className="facts">
            <dt>{language === 'en' ? 'Affected rows' : 'Filas afectadas'}</dt><dd>{item.rows || (language === 'en' ? 'Not identified' : 'No identificadas')}</dd>
            <dt>{language === 'en' ? 'Columns' : 'Columnas'}</dt><dd>{item.columns || (language === 'en' ? 'Not identified' : 'No identificadas')}</dd>
            <dt>{language === 'en' ? 'Evidence' : 'Evidencia'}</dt><dd>{item.evidence}</dd>
            <dt>{language === 'en' ? 'Impact' : 'Impacto'}</dt><dd>{item.impact}</dd>
            <dt>{language === 'en' ? 'Recommended action' : 'Acción recomendada'}</dt><dd>{item.action}</dd>
          </dl>
        </details>
      ))}
    </div>
  );
}

export function Quality({ summary }: { summary: Summary }) {
  const { language } = useI18n();
  const { rowCount, columnCount, missingTotal, profiles, validationFindings } = summary;
  const cells = rowCount * columnCount;
  return (
    <>
      <Panel title={language === "en" ? "Completeness by column" : "Completitud por columna"} description={`${language === "en" ? "Overall completeness" : "Completitud general"}: ${cells ? formatNumber(100 * (1 - missingTotal / cells)) : 0}%`}>
        {profiles.map(p => (
          <Meter key={p.name} label={p.name} value={rowCount - p.missing} max={rowCount}
            detail={`${formatNumber(rowCount ? 100 * (rowCount - p.missing) / rowCount : 0)}% · ${p.missing} ${language === 'en' ? 'missing' : 'faltantes'}`} />
        ))}
      </Panel>
      <Panel title={language === "en" ? "Findings and automatic validation" : "Hallazgos y validación automática"}
        description={language === "en" ? "The listed rows refer to the original file, counting the header as row 1." : "Las filas indicadas corresponden al archivo original, contando el encabezado como fila 1."}>
        <Findings items={validationFindings} />
      </Panel>
    </>
  );
}

export function Statistics({ summary }: { summary: Summary }) {
  const { language } = useI18n();
  const numeric = summary.profiles.filter(p => p.numeric);
  const others = summary.profiles.filter(p => !p.numeric);
  return (
    <>
      {numeric.length > 0 && (
        <Panel flush title={language === "en" ? "Numeric columns" : "Columnas numéricas"}>
          <div className="scroll-x">
            <table className="table">
              <thead><tr><th>{language === 'en' ? 'Column' : 'Columna'}</th>{(language === 'en' ? ['Minimum', 'Maximum', 'Average', 'Median', 'Sum'] : ['Mínimo', 'Máximo', 'Promedio', 'Mediana', 'Suma']).map(h => <th key={h} className="num">{h}</th>)}</tr></thead>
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
          <Panel key={p.name} title={p.name} description={`${p.type} · ${p.unique} ${language === 'en' ? 'unique values' : 'valores únicos'}`}>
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
  const { language } = useI18n();
  return (
    <div className="report">
      <h3>{language === 'en' ? 'Executive summary' : 'Resumen ejecutivo'}</h3>
      <p className="pre">{String(analysis.executive_summary || analysis.summary || (language === 'en' ? 'No executive summary was generated.' : 'No se generó un resumen ejecutivo.'))}</p>

      {safeArray(analysis.key_findings).length > 0 && <h3>{language === 'en' ? 'Key findings' : 'Hallazgos principales'}</h3>}
      {safeArray(analysis.key_findings).map((item, i) => (
        <article className="requirement" key={i}>
          <b>{String(item?.title || (language === 'en' ? `Finding ${i + 1}` : `Hallazgo ${i + 1}`))}</b> <Badge tone={PRIORITY[item?.importance]}>{language === 'en' ? 'Importance:' : 'Importancia:'} {priorityLabel(item?.importance)}</Badge>
          <p>{String(item?.description || '')}</p>
          {item?.evidence && <small>{language === 'en' ? 'Evidence:' : 'Evidencia:'} {String(item.evidence)}</small>}
        </article>
      ))}

      {safeArray(analysis.recommendations).length > 0 && <h3>{language === 'en' ? 'Recommendations' : 'Recomendaciones'}</h3>}
      {safeArray(analysis.recommendations).map((item, i) => (
        <article className="requirement" key={i}>
          <b>{typeof item === 'string' ? (language === 'en' ? `Recommendation ${i + 1}` : `Recomendación ${i + 1}`) : item?.title || `Recomendación ${i + 1}`}</b>{' '}
          {typeof item !== 'string' && <Badge tone={PRIORITY[item?.priority] || 'success'}>{language === 'en' ? 'Priority' : 'Prioridad'} {priorityLabel(item?.priority)}</Badge>}
          <p>{typeof item === 'string' ? item : String(item?.description || '')}</p>
        </article>
      ))}

      {LISTS.map(([key, title]) => {
        const items = safeArray(analysis[key]);
        return items.length > 0 && (
          <section key={key}>
            <h3>{language === 'en' ? (title === 'Patrones identificados' ? 'Identified patterns' : title === 'Anomalías detectadas' ? 'Detected anomalies' : title === 'Calidad de los datos' ? 'Data quality' : title === 'Oportunidades' ? 'Opportunities' : title === 'Limitaciones' ? 'Limitations' : title === 'Próximos pasos' ? 'Next steps' : title) : title}</h3>
            <ul>{items.map((item, i) => <li key={i}>{typeof item === 'string' ? item : String(item?.description || item?.title || JSON.stringify(item))}</li>)}</ul>
          </section>
        );
      })}

      <p className="muted">{String(analysis.disclaimer || (language === 'en' ? 'Analysis generated with artificial intelligence. Validate the results before making business decisions.' : 'Análisis generado mediante inteligencia artificial. Validá los resultados antes de tomar decisiones empresariales.'))}</p>
      {analysis.ai_model && <p className="muted">{language === 'en' ? 'Model used:' : 'Modelo utilizado:'} {String(analysis.ai_model)}</p>}
    </div>
  );
}
