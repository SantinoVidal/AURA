
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Database, Upload, FileSpreadsheet, FileText, RefreshCw,
  Search, BarChart3, Sparkles, Download, History, Trash2,
  AlertCircle, CheckCircle2, Table2, Activity, X, Eye,
  ChevronDown, Save, FileCheck2
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { supabase } from './lib/supabase';

type RowData = Record<string, any>;

type Props = {
  user: any;
};

const colors = {
  gold: '#d5b77a',
  muted: '#9eabb3',
  border: '#35434d',
  surface: '#192630',
  background: '#101820',
  green: '#69b995',
  red: '#e58c83'
};

function parseCSV(text: string): string[][] {
  const result: string[][] = [];
  let row: string[] = [];
  let value = '';
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const next = text[i + 1];

    if (char === '"' && quoted && next === '"') {
      value += '"';
      i++;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === ',' && !quoted) {
      row.push(value);
      value = '';
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && next === '\n') i++;
      row.push(value);
      if (row.some(cell => cell.trim() !== '')) result.push(row);
      row = [];
      value = '';
    } else {
      value += char;
    }
  }

  row.push(value);
  if (row.some(cell => cell.trim() !== '')) result.push(row);

  if (result.length > 0) {
    const first = result[0];
    const commaCount = (text.match(/,/g) || []).length;
    const semicolonCount = (text.match(/;/g) || []).length;

    if (semicolonCount > commaCount) {
      return parseDelimited(text, ';');
    }

    if (first.length === 1 && text.includes('\t')) {
      return parseDelimited(text, '\t');
    }
  }

  return result;
}

function parseDelimited(text: string, delimiter: string): string[][] {
  const result: string[][] = [];
  let row: string[] = [];
  let value = '';
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const next = text[i + 1];

    if (char === '"' && quoted && next === '"') {
      value += '"';
      i++;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === delimiter && !quoted) {
      row.push(value);
      value = '';
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && next === '\n') i++;
      row.push(value);
      if (row.some(cell => cell.trim() !== '')) result.push(row);
      row = [];
      value = '';
    } else {
      value += char;
    }
  }

  row.push(value);
  if (row.some(cell => cell.trim() !== '')) result.push(row);
  return result;
}

function isEmpty(value: any): boolean {
  return value === null || value === undefined ||
    (typeof value === 'string' && value.trim() === '');
}

function numericValue(value: any): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value !== 'string' || !value.trim()) return null;

  const normalized = value.trim().replace(/\s/g, '');
  const parsed = Number(normalized.replace(',', '.'));

  return Number.isFinite(parsed) ? parsed : null;
}

function inferType(values: any[]): string {
  const present = values.filter(value => !isEmpty(value));
  if (!present.length) return 'Vacía';

  const numbers = present.filter(value => numericValue(value) !== null);
  if (numbers.length / present.length >= 0.85) return 'Numérico';

  const dates = present.filter(value =>
    typeof value === 'string' &&
    !Number.isNaN(Date.parse(value)) &&
    /\d{1,4}[-/]\d{1,2}[-/]\d{1,4}/.test(value)
  );

  if (dates.length / present.length >= 0.85) return 'Fecha';

  const unique = new Set(present.map(value => String(value))).size;
  if (unique <= Math.min(20, Math.max(3, present.length * 0.15))) {
    return 'Categórico';
  }

  return 'Texto';
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat('es-AR', {
    maximumFractionDigits: 2
  }).format(value);
}

function downloadFile(name: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
}

export default function DataAnalysis({ user }: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const reportRef = useRef<HTMLDivElement>(null);

  const [rows, setRows] = useState<RowData[]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const [fileName, setFileName] = useState('');
  const [fileType, setFileType] = useState('');
  const [fileLoading, setFileLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [search, setSearch] = useState('');
  const [selectedColumn, setSelectedColumn] = useState('');
  const [activeTab, setActiveTab] = useState('overview');

  const [aiLoading, setAiLoading] = useState(false);
  const [report, setReport] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  const [history, setHistory] = useState<any[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [selectedHistory, setSelectedHistory] = useState<string>('');

  const profile = useMemo(() => {
    if (!rows.length || !headers.length) return null;

    const columns = headers.map(name => {
      const values = rows.map(row => row[name]);
      const present = values.filter(value => !isEmpty(value));
      const missing = values.length - present.length;
      const unique = new Set(present.map(value => String(value))).size;
      const type = inferType(values);
      const numbers = present
        .map(numericValue)
        .filter((value): value is number => value !== null);

      return {
        name,
        type,
        missing,
        missingPercent: values.length ? (missing / values.length) * 100 : 0,
        unique,
        numbers,
        min: numbers.length ? Math.min(...numbers) : null,
        max: numbers.length ? Math.max(...numbers) : null,
        average: numbers.length
          ? numbers.reduce((sum, value) => sum + value, 0) / numbers.length
          : null
      };
    });

    const seen = new Set<string>();
    let duplicates = 0;

    rows.forEach(row => {
      const key = JSON.stringify(headers.map(header => row[header] ?? null));
      if (seen.has(key)) duplicates++;
      else seen.add(key);
    });

    const missingCells = columns.reduce((sum, column) => sum + column.missing, 0);
    const totalCells = rows.length * headers.length;

    return {
      rowCount: rows.length,
      columnCount: headers.length,
      columns,
      duplicates,
      missingCells,
      totalCells,
      completeness: totalCells
        ? ((totalCells - missingCells) / totalCells) * 100
        : 100
    };
  }, [rows, headers]);

  const filteredRows = useMemo(() => {
    let result = rows;

    if (selectedColumn) {
      result = result.filter(row =>
        String(row[selectedColumn] ?? '').toLowerCase().includes(search.toLowerCase())
      );
    } else if (search.trim()) {
      result = result.filter(row =>
        headers.some(header =>
          String(row[header] ?? '').toLowerCase().includes(search.toLowerCase())
        )
      );
    }

    return result;
  }, [rows, headers, search, selectedColumn]);

  const numericColumns = profile?.columns.filter(column =>
    column.type === 'Numérico'
  ) || [];

  const categoricalColumns = profile?.columns.filter(column =>
    column.type === 'Categórico' || column.type === 'Texto'
  ) || [];

  const [chartColumn, setChartColumn] = useState('');

  const chartData = useMemo(() => {
    if (!chartColumn) return [];

    const column = profile?.columns.find(item => item.name === chartColumn);
    if (!column) return [];

    if (column.type === 'Numérico') {
      const values = rows
        .map(row => numericValue(row[chartColumn]))
        .filter((value): value is number => value !== null);

      if (!values.length) return [];

      const min = Math.min(...values);
      const max = Math.max(...values);

      if (min === max) {
        return [{ label: formatNumber(min), value: values.length }];
      }

      const bucketCount = 8;
      const width = (max - min) / bucketCount;
      const buckets = Array.from({ length: bucketCount }, (_, index) => ({
        label: `${formatNumber(min + width * index)}–${formatNumber(
          index === bucketCount - 1 ? max : min + width * (index + 1)
        )}`,
        value: 0
      }));

      values.forEach(value => {
        const index = Math.min(
          bucketCount - 1,
          Math.floor((value - min) / width)
        );
        buckets[index].value++;
      });

      return buckets;
    }

    const counts = new Map<string, number>();

    rows.forEach(row => {
      const value = String(row[chartColumn] ?? '').trim() || '(Vacío)';
      counts.set(value, (counts.get(value) || 0) + 1);
    });

    return Array.from(counts.entries())
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10);
  }, [rows, chartColumn, profile]);

  useEffect(() => {
    loadHistory();
  }, [user?.id]);

  useEffect(() => {
    if (success) {
      const timeout = setTimeout(() => setSuccess(''), 3500);
      return () => clearTimeout(timeout);
    }
  }, [success]);

  async function loadHistory() {
    if (!user?.id) return;

    setHistoryLoading(true);

    const { data, error } = await supabase
      .from('data_analyses')
      .select('id,name,file_name,file_type,row_count,column_count,analysis,created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      setError('No se pudo cargar el historial: ' + error.message);
    } else {
      setHistory(data || []);
    }

    setHistoryLoading(false);
  }

  async function handleFile(file?: File) {
    if (!file) return;

    setError('');
    setSuccess('');
    setReport(null);
    setRows([]);
    setHeaders([]);
    setFileLoading(true);
    setSelectedHistory('');

    try {
      if (file.size > 15 * 1024 * 1024) {
        throw new Error('El archivo supera el límite de 15 MB.');
      }

      const extension = file.name.split('.').pop()?.toLowerCase();

      let matrix: any[][] = [];

      if (extension === 'csv' || extension === 'txt') {
        const text = await file.text();
        matrix = parseCSV(text);
      } else if (extension === 'xlsx' || extension === 'xls') {
        const buffer = await file.arrayBuffer();
        const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
        const firstSheet = workbook.Sheets[workbook.SheetNames[0]];

        if (!firstSheet) throw new Error('El archivo no contiene hojas de cálculo.');

        matrix = XLSX.utils.sheet_to_json(firstSheet, {
          header: 1,
          defval: null,
          raw: false
        }) as any[][];
      } else {
        throw new Error('Formato no compatible. Usá CSV, XLS o XLSX.');
      }

      if (matrix.length < 2) {
        throw new Error('El archivo debe tener encabezados y al menos un registro.');
      }

      const rawHeaders = matrix[0].map((value, index) =>
        String(value ?? '').trim() || `Columna ${index + 1}`
      );

      const uniqueHeaders = rawHeaders.map((name, index) => {
        const occurrences = rawHeaders.slice(0, index).filter(item => item === name).length;
        return occurrences ? `${name}_${occurrences + 1}` : name;
      });

      const parsedRows = matrix.slice(1)
        .filter(row => row.some((value: any) => !isEmpty(value)))
        .map(row => {
          const record: RowData = {};
          uniqueHeaders.forEach((header, index) => {
            record[header] = row[index] ?? null;
          });
          return record;
        });

      if (!parsedRows.length) {
        throw new Error('No se encontraron registros para analizar.');
      }

      if (uniqueHeaders.length > 100) {
        throw new Error('El archivo tiene más de 100 columnas. Reducí las columnas e intentá nuevamente.');
      }

      setRows(parsedRows);
      setHeaders(uniqueHeaders);
      setFileName(file.name);
      setFileType(extension || 'archivo');
      setChartColumn('');

      setTimeout(() => {
        workspaceRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'start'
        });
      }, 180);

      setSuccess(`Archivo cargado correctamente: ${parsedRows.length} registros.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo procesar el archivo.');
    } finally {
      setFileLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function runAIAnalysis() {
    if (!rows.length || !profile) return;

    setAiLoading(true);
    setError('');
    setReport(null);

    try {
      const sample = rows.slice(0, 100).map(row => {
        const reduced: RowData = {};
        headers.slice(0, 30).forEach(header => {
          const value = row[header];
          reduced[header] = typeof value === 'string'
            ? value.slice(0, 300)
            : value;
        });
        return reduced;
      });

      const response = await fetch('/.netlify/functions/data-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          metadata: {
            file_name: fileName,
            columns: headers.slice(0, 30)
          },
          dataset: sample
        })
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || `Error ${response.status}`);
      }

      setReport(data);
      setActiveTab('ai');

      setTimeout(() => {
        reportRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'start'
        });
      }, 180);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo realizar el análisis.');
    } finally {
      setAiLoading(false);
    }
  }

  async function saveAnalysis() {
    if (!user?.id || !profile) return;

    setSaving(true);
    setError('');

    const analysis = {
      profile,
      report,
      headers,
      sample: rows.slice(0, 20),
      saved_at: new Date().toISOString()
    };

    try {
      const { error } = await supabase
        .from('data_analyses')
        .insert({
          user_id: user.id,
          name: fileName.replace(/\.[^.]+$/, ''),
          file_name: fileName,
          file_type: fileType,
          row_count: rows.length,
          column_count: headers.length,
          analysis
        });

      if (error) throw error;

      setSuccess('Análisis guardado correctamente en tu historial.');
      await loadHistory();
    } catch (e) {
      setError('No se pudo guardar el análisis: ' +
        (e instanceof Error ? e.message : 'Error inesperado'));
    } finally {
      setSaving(false);
    }
  }

  function openSavedAnalysis(item: any) {
    const saved = item.analysis || {};

    setRows(Array.isArray(saved.sample) ? saved.sample : []);
    setHeaders(Array.isArray(saved.headers) ? saved.headers : []);
    setReport(saved.report || null);
    setFileName(item.file_name || item.name || 'Análisis guardado');
    setFileType(item.file_type || '');
    setSelectedHistory(item.id);
    setSearch('');
    setSelectedColumn('');
    setActiveTab('overview');

    setTimeout(() => {
      workspaceRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      });
    }, 180);
  }

  async function deleteSavedAnalysis(item: any) {
    if (!window.confirm(`¿Eliminar el análisis "${item.name}" del historial?`)) return;

    const { error } = await supabase
      .from('data_analyses')
      .delete()
      .eq('id', item.id)
      .eq('user_id', user.id);

    if (error) {
      setError('No se pudo eliminar el análisis: ' + error.message);
    } else {
      setHistory(previous => previous.filter(entry => entry.id !== item.id));
      if (selectedHistory === item.id) setSelectedHistory('');
      setSuccess('Análisis eliminado del historial.');
    }
  }

  function exportCSV() {
    if (!rows.length) return;

    const escape = (value: any) => {
      const text = String(value ?? '');
      return `"${text.replace(/"/g, '""')}"`;
    };

    const content = [
      headers.map(escape).join(','),
      ...rows.map(row => headers.map(header => escape(row[header])).join(','))
    ].join('\n');

    downloadFile(
      `${fileName.replace(/\.[^.]+$/, '') || 'datos'}_exportado.csv`,
      '\uFEFF' + content,
      'text/csv;charset=utf-8'
    );
  }

  function exportReport() {
    if (!report) return;

    const lines = [
      '# Informe de análisis AURA',
      '',
      `Archivo: ${fileName}`,
      `Fecha: ${new Date().toLocaleString('es-AR')}`,
      '',
      '## Resumen ejecutivo',
      report.executive_summary || '',
      '',
      '## Hallazgos principales',
      ...(report.key_findings || []).map((item: any) =>
        `### ${item.title}\n${item.description}\nEvidencia: ${item.evidence}\nImportancia: ${item.importance}`
      ),
      '',
      '## Patrones',
      ...(report.patterns || []).map((item: string) => `- ${item}`),
      '',
      '## Anomalías',
      ...(report.anomalies || []).map((item: string) => `- ${item}`),
      '',
      '## Calidad de datos',
      ...(report.data_quality || []).map((item: string) => `- ${item}`),
      '',
      '## Oportunidades',
      ...(report.opportunities || []).map((item: string) => `- ${item}`),
      '',
      '## Recomendaciones',
      ...(report.recommendations || []).map((item: any) =>
        `### ${item.title}\n${item.description}\nPrioridad: ${item.priority}`
      ),
      '',
      '## Limitaciones',
      ...(report.limitations || []).map((item: string) => `- ${item}`),
      '',
      '## Próximos pasos',
      ...(report.next_steps || []).map((item: string) => `- ${item}`),
      '',
      report.disclaimer || ''
    ];

    downloadFile(
      `${fileName.replace(/\.[^.]+$/, '') || 'analisis'}_informe.md`,
      lines.join('\n'),
      'text/markdown;charset=utf-8'
    );
  }

  const tabs = [
    { id: 'overview', label: 'Resumen', icon: Activity },
    { id: 'columns', label: 'Columnas', icon: Table2 },
    { id: 'quality', label: 'Calidad', icon: ShieldCheckIcon },
    { id: 'charts', label: 'Gráficos', icon: BarChart3 },
    { id: 'ai', label: 'Análisis IA', icon: Sparkles }
  ];

  return (
    <div>
      <div className="eyebrow">DATA INTELLIGENCE · EXPLORACIÓN Y ANÁLISIS</div>
      <h1>Datos y <em>análisis.</em></h1>
      <p className="lead">
        Convertí archivos empresariales en información estructurada,
        indicadores y conclusiones útiles para tomar decisiones.
      </p>

      {error && (
        <div className="human" role="alert" style={{ margin: '20px 0', color: colors.red }}>
          <AlertCircle />
          <span>{error}</span>
          <button onClick={() => setError('')}><X size={15} /></button>
        </div>
      )}

      {success && (
        <div className="human" role="status" style={{ margin: '20px 0', color: colors.green }}>
          <CheckCircle2 />
          <span>{success}</span>
        </div>
      )}

      <section className="panel" style={{ marginTop: 25 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            width: 44, height: 44, display: 'grid', placeItems: 'center',
            borderRadius: 10, background: '#283a43', color: colors.gold
          }}>
            <Upload size={21} />
          </div>
          <div>
            <small>ETAPA 01 · INGESTA DE INFORMACIÓN</small>
            <h2 style={{ margin: '5px 0' }}>Cargar conjunto de datos</h2>
          </div>
        </div>

        <p>
          Importá una base en formato CSV o Excel. AURA analizará su estructura
          y preparará una vista exploratoria.
        </p>

        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.txt,.xls,.xlsx"
          style={{ display: 'none' }}
          onChange={event => handleFile(event.target.files?.[0])}
        />

        <button
          className="primary"
          onClick={() => fileInputRef.current?.click()}
          disabled={fileLoading}
        >
          {fileLoading
            ? <><RefreshCw size={17} /> Procesando archivo...</>
            : <><Upload size={17} /> Seleccionar archivo</>}
        </button>

        <p style={{ fontSize: 12, color: colors.muted, marginTop: 12 }}>
          Formatos admitidos: CSV, XLS y XLSX · Tamaño máximo: 15 MB.
          Se utiliza la primera hoja del libro Excel.
        </p>
      </section>

      <section className="panel" style={{ marginTop: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <History size={19} color={colors.gold} />
          <div>
            <small>REGISTROS ANTERIORES</small>
            <h3 style={{ margin: '4px 0' }}>Historial de análisis</h3>
          </div>
        </div>

        {historyLoading ? (
          <p>Cargando historial...</p>
        ) : history.length === 0 ? (
          <p style={{ color: colors.muted, fontSize: 13 }}>
            Todavía no guardaste análisis.
          </p>
        ) : (
          <div style={{ display: 'grid', gap: 10, marginTop: 15 }}>
            {history.map(item => (
              <div key={item.id} style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                flexWrap: 'wrap', gap: 12, padding: 12,
                border: `1px solid ${colors.border}`, borderRadius: 9
              }}>
                <div style={{ minWidth: 180 }}>
                  <b>{item.name}</b>
                  <p style={{ fontSize: 12, color: colors.muted, margin: '5px 0' }}>
                    {item.row_count} registros · {item.column_count} columnas ·{' '}
                    {new Date(item.created_at).toLocaleDateString('es-AR')}
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 7 }}>
                  <button onClick={() => openSavedAnalysis(item)}>
                    <Eye size={14} /> Abrir
                  </button>
                  <button onClick={() => deleteSavedAnalysis(item)}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {rows.length > 0 && profile && (
        <div ref={workspaceRef} style={{ scrollMarginTop: 25, marginTop: 30 }}>
          <div style={{
            display: 'flex', justifyContent: 'space-between',
            alignItems: 'center', flexWrap: 'wrap', gap: 12
          }}>
            <div>
              <div className="eyebrow">ETAPA 02 · EXPLORACIÓN</div>
              <h2 style={{ margin: '8px 0' }}>Espacio de análisis</h2>
              <p style={{ margin: 0, fontSize: 13, color: colors.muted }}>
                <FileSpreadsheet size={14} style={{ verticalAlign: 'middle' }} />{' '}
                {fileName} · {formatNumber(rows.length)} registros
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button onClick={exportCSV}><Download size={15} /> Exportar CSV</button>
              <button onClick={() => fileInputRef.current?.click()}>
                <RefreshCw size={15} /> Cambiar archivo
              </button>
            </div>
          </div>

          <div className="steps" style={{ marginTop: 22 }}>
            <article>
              <Database />
              <small>REGISTROS</small>
              <h3>{formatNumber(profile.rowCount)}</h3>
              <p>Filas detectadas</p>
            </article>
            <article>
              <Table2 />
              <small>VARIABLES</small>
              <h3>{profile.columnCount}</h3>
              <p>Columnas identificadas</p>
            </article>
            <article>
              <CheckCircle2 />
              <small>INTEGRIDAD</small>
              <h3>{formatNumber(profile.completeness)}%</h3>
              <p>Celdas completas</p>
            </article>
          </div>

          <div style={{
            display: 'flex', gap: 7, flexWrap: 'wrap',
            margin: '25px 0 15px'
          }}>
            {tabs.map(tab => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  style={{
                    background: activeTab === tab.id ? '#d5b77a' : 'transparent',
                    color: activeTab === tab.id ? '#17232b' : 'inherit',
                    borderColor: activeTab === tab.id ? '#d5b77a' : colors.border
                  }}
                >
                  <Icon size={15} /> {tab.label}
                </button>
              );
            })}
          </div>

          {activeTab === 'overview' && (
            <>
              <section className="panel">
                <small>PERFIL GENERAL</small>
                <h3>Estado del conjunto de datos</h3>
                <div style={{
                  display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(145px,1fr))',
                  gap: 12, marginTop: 15
                }}>
                  <Metric label="Celdas vacías" value={formatNumber(profile.missingCells)} />
                  <Metric label="Filas duplicadas" value={formatNumber(profile.duplicates)} />
                  <Metric label="Columnas numéricas" value={String(numericColumns.length)} />
                  <Metric label="Columnas categóricas" value={String(categoricalColumns.length)} />
                </div>
              </section>

              <section className="panel" style={{ marginTop: 15 }}>
                <small>VISTA PREVIA</small>
                <h3>Primeros registros</h3>
                <div style={{ overflowX: 'auto', marginTop: 12 }}>
                  <DataTable headers={headers} rows={rows.slice(0, 10)} />
                </div>
                <p style={{ fontSize: 12, color: colors.muted }}>
                  Se muestran hasta 10 filas de la base cargada.
                </p>
              </section>
            </>
          )}

          {activeTab === 'columns' && (
            <section className="panel">
              <small>PERFILADO AUTOMÁTICO</small>
              <h3>Exploración de variables</h3>
              <div style={{ overflowX: 'auto', marginTop: 15 }}>
                <table style={tableStyle}>
                  <thead>
                    <tr>
                      {['Columna', 'Tipo detectado', 'Vacíos', 'Únicos', 'Mínimo', 'Máximo', 'Promedio'].map(item => (
                        <th style={thStyle} key={item}>{item}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {profile.columns.map(column => (
                      <tr key={column.name}>
                        <td style={tdStyle}><b>{column.name}</b></td>
                        <td style={tdStyle}>{column.type}</td>
                        <td style={tdStyle}>{column.missing} ({formatNumber(column.missingPercent)}%)</td>
                        <td style={tdStyle}>{column.unique}</td>
                        <td style={tdStyle}>{column.min === null ? '—' : formatNumber(column.min)}</td>
                        <td style={tdStyle}>{column.max === null ? '—' : formatNumber(column.max)}</td>
                        <td style={tdStyle}>{column.average === null ? '—' : formatNumber(column.average)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {activeTab === 'quality' && (
            <section className="panel">
              <small>DATA QUALITY</small>
              <h3>Calidad y consistencia</h3>
              <div style={{ display: 'grid', gap: 12, marginTop: 18 }}>
                <QualityRow
                  title="Completitud"
                  detail={`${formatNumber(profile.completeness)}% de las celdas contienen información.`}
                  good={profile.completeness >= 95}
                />
                <QualityRow
                  title="Valores faltantes"
                  detail={`${formatNumber(profile.missingCells)} celdas vacías sobre ${formatNumber(profile.totalCells)}.`}
                  good={profile.missingCells === 0}
                />
                <QualityRow
                  title="Registros duplicados"
                  detail={`${formatNumber(profile.duplicates)} filas repetidas detectadas.`}
                  good={profile.duplicates === 0}
                />
                {profile.columns.filter(column => column.missing > 0).map(column => (
                  <QualityRow
                    key={column.name}
                    title={`Vacíos en ${column.name}`}
                    detail={`${column.missing} valores ausentes (${formatNumber(column.missingPercent)}%).`}
                    good={false}
                  />
                ))}
              </div>
              <p style={{ fontSize: 12, color: colors.muted, marginTop: 18 }}>
                La detección de duplicados compara filas completas. La clasificación
                de tipos es automática y debe verificarse en bases heterogéneas.
              </p>
            </section>
          )}

          {activeTab === 'charts' && (
            <section className="panel">
              <small>EXPLORACIÓN VISUAL</small>
              <h3>Distribución de variables</h3>
              <label style={{ display: 'block', marginTop: 15 }}>
                Seleccioná una columna
                <select value={chartColumn} onChange={event => setChartColumn(event.target.value)}>
                  <option value="">Seleccionar variable</option>
                  {headers.map(header => (
                    <option key={header} value={header}>{header}</option>
                  ))}
                </select>
              </label>

              {!chartColumn ? (
                <p style={{ color: colors.muted }}>Elegí una variable para visualizar su distribución.</p>
              ) : chartData.length === 0 ? (
                <p>No hay valores suficientes para construir el gráfico.</p>
              ) : (
                <div style={{ marginTop: 25 }}>
                  <b>{chartColumn}</b>
                  <p style={{ fontSize: 12, color: colors.muted }}>
                    {numericColumns.some(column => column.name === chartColumn)
                      ? 'Distribución por intervalos numéricos.'
                      : 'Frecuencia de las principales categorías.'}
                  </p>
                  <div style={{ display: 'grid', gap: 13, marginTop: 18 }}>
                    {chartData.map((item, index) => {
                      const maximum = Math.max(...chartData.map(value => value.value), 1);
                      const width = (item.value / maximum) * 100;
                      return (
                        <div key={index}>
                          <div style={{
                            display: 'flex', justifyContent: 'space-between',
                            gap: 12, fontSize: 12, marginBottom: 5
                          }}>
                            <span style={{ overflowWrap: 'anywhere' }}>{item.label}</span>
                            <b>{formatNumber(item.value)}</b>
                          </div>
                          <div style={{ height: 10, background: '#2a3941', borderRadius: 8, overflow: 'hidden' }}>
                            <div style={{
                              height: '100%', width: `${width}%`,
                              background: colors.gold, borderRadius: 8
                            }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          )}

          {activeTab === 'ai' && (
            <section className="panel" ref={reportRef}>
              <small>ETAPA 03 · INTELIGENCIA ARTIFICIAL</small>
              <h3>Interpretación con Gemini</h3>
              {!report ? (
                <>
                  <p>
                    AURA enviará una muestra de hasta 100 registros y 30 columnas
                    a Gemini para identificar hallazgos, patrones, anomalías y
                    oportunidades. No se envía automáticamente el archivo completo.
                  </p>
                  <button className="primary" onClick={runAIAnalysis} disabled={aiLoading}>
                    <Sparkles size={16} />
                    {aiLoading ? 'Analizando datos...' : 'Analizar con Gemini'}
                  </button>
                  {aiLoading && (
                    <div style={{ marginTop: 20 }}>
                      <div className="skeleton" />
                      <div className="skeleton" />
                      <div className="skeleton short" />
                    </div>
                  )}
                </>
              ) : (
                <AIReport report={report} />
              )}
            </section>
          )}

          {report && (
            <div className="panel" style={{ marginTop: 16 }}>
              <small>GESTIÓN DEL ANÁLISIS</small>
              <div style={{ display: 'flex', gap: 9, flexWrap: 'wrap', marginTop: 12 }}>
                <button className="primary" onClick={saveAnalysis} disabled={saving}>
                  <Save size={15} /> {saving ? 'Guardando...' : 'Guardar en historial'}
                </button>
                <button onClick={exportReport}><Download size={15} /> Exportar informe</button>
                <button onClick={runAIAnalysis} disabled={aiLoading}>
                  <RefreshCw size={15} /> Volver a analizar
                </button>
              </div>
            </div>
          )}

          <section className="panel" style={{ marginTop: 16 }}>
            <small>EXPLORACIÓN DE REGISTROS</small>
            <h3>Filtrar información</h3>
            <div style={{
              display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))',
              gap: 10, marginTop: 15
            }}>
              <label>
                Buscar
                <div style={{ position: 'relative' }}>
                  <Search size={15} style={{ position: 'absolute', left: 11, top: 13, color: colors.muted }} />
                  <input
                    value={search}
                    onChange={event => setSearch(event.target.value)}
                    placeholder="Buscar un valor..."
                    style={{ paddingLeft: 34 }}
                  />
                </div>
              </label>
              <label>
                Columna específica
                <select value={selectedColumn} onChange={event => setSelectedColumn(event.target.value)}>
                  <option value="">Todas las columnas</option>
                  {headers.map(header => <option key={header} value={header}>{header}</option>)}
                </select>
              </label>
            </div>
            <p style={{ fontSize: 12, color: colors.muted }}>
              {filteredRows.length} de {rows.length} registros encontrados.
            </p>
            <div style={{ overflowX: 'auto', marginTop: 12 }}>
              <DataTable headers={headers} rows={filteredRows.slice(0, 100)} />
            </div>
            {filteredRows.length > 100 && (
              <p style={{ fontSize: 12, color: colors.muted }}>
                Se muestran los primeros 100 resultados. Exportá el CSV para consultar todos.
              </p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

const tableStyle: React.CSSProperties = {
  width: '100%', borderCollapse: 'collapse', fontSize: 12, minWidth: 650
};

const thStyle: React.CSSProperties = {
  textAlign: 'left', padding: 11, borderBottom: '1px solid #35434d',
  color: '#d5b77a', whiteSpace: 'nowrap'
};

const tdStyle: React.CSSProperties = {
  padding: 11, borderBottom: '1px solid #293840', verticalAlign: 'top'
};

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div style={{
      padding: 15, background: '#22333d', borderRadius: 9,
      border: '1px solid #35434d'
    }}>
      <small style={{ color: '#9eabb3' }}>{label}</small>
      <h3 style={{ margin: '8px 0 0', fontSize: 23 }}>{value}</h3>
    </div>
  );
}

function QualityRow({ title, detail, good }: {
  title: string;
  detail: string;
  good: boolean;
}) {
  return (
    <div style={{
      display: 'flex', gap: 12, alignItems: 'flex-start',
      padding: 13, borderRadius: 9, background: '#22333d'
    }}>
      {good
        ? <CheckCircle2 color="#69b995" size={19} />
        : <AlertCircle color="#d5b77a" size={19} />}
      <div>
        <b>{title}</b>
        <p style={{ margin: '5px 0 0', fontSize: 13, color: '#aab6bd' }}>{detail}</p>
      </div>
    </div>
  );
}

function DataTable({ headers, rows }: {
  headers: string[];
  rows: RowData[];
}) {
  if (!rows.length) return <p>No hay registros para mostrar.</p>;

  return (
    <table style={tableStyle}>
      <thead>
        <tr>
          {headers.map(header => (
            <th key={header} style={thStyle}>{header}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={index}>
            {headers.map(header => (
              <td key={header} style={tdStyle}>
                {String(row[header] ?? '—').slice(0, 180)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function AIReport({ report }: { report: any }) {
  const section = (title: string, items: any[], render: (item: any, index: number) => any) => (
    <div style={{ marginTop: 22 }}>
      <h3>{title}</h3>
      {items?.length
        ? <div style={{ display: 'grid', gap: 10 }}>{items.map(render)}</div>
        : <p style={{ color: '#9eabb3' }}>No se identificaron elementos para esta sección.</p>}
    </div>
  );

  return (
    <div>
      <div style={{
        marginTop: 15, padding: 18, borderRadius: 10,
        background: '#22333d', borderLeft: '3px solid #d5b77a'
      }}>
        <small>RESUMEN EJECUTIVO</small>
        <p style={{ lineHeight: 1.8 }}>{report.executive_summary}</p>
      </div>

      {section('Hallazgos principales', report.key_findings, (item, index) => (
        <article className="requirement" key={index}>
          <small>IMPORTANCIA: {item.importance || 'No especificada'}</small>
          <b>{item.title}</b>
          <p>{item.description}</p>
          <p style={{ fontSize: 12, color: '#aab6bd' }}>Evidencia: {item.evidence}</p>
        </article>
      ))}

      {section('Patrones observados', report.patterns, (item, index) => (
        <div className="human" key={index}><Activity /><span>{item}</span></div>
      ))}

      {section('Anomalías detectadas', report.anomalies, (item, index) => (
        <div className="human" key={index}><AlertCircle /><span>{item}</span></div>
      ))}

      {section('Calidad de datos', report.data_quality, (item, index) => (
        <div className="human" key={index}><Database /><span>{item}</span></div>
      ))}

      {section('Oportunidades', report.opportunities, (item, index) => (
        <div className="human" key={index}><Lightbulb /><span>{item}</span></div>
      ))}

      {section('Recomendaciones', report.recommendations, (item, index) => (
        <article className="requirement" key={index}>
          <small>PRIORIDAD: {item.priority || 'No especificada'}</small>
          <b>{item.title}</b>
          <p>{item.description}</p>
        </article>
      ))}

      {section('Limitaciones', report.limitations, (item, index) => (
        <div className="human" key={index}><AlertCircle /><span>{item}</span></div>
      ))}

      {section('Próximos pasos', report.next_steps, (item, index) => (
        <div className="human" key={index}><ArrowRight /><span>{item}</span></div>
      ))}

      <p style={{ fontSize: 12, color: '#9eabb3', marginTop: 25 }}>
        {report.disclaimer}
      </p>
      <p style={{ fontSize: 11, color: '#9eabb3' }}>
        Proveedor: {report.ai_provider || 'Google Gemini'} · Modelo: {report.ai_model || 'Gemini'}
      </p>
    </div>
  );
}

function ShieldCheckIcon() {
  return <CheckCircle2 size={15} />;
}
