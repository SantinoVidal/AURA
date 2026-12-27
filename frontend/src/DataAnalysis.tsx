
import { useEffect, useMemo, useRef, useState } from 'react';
import type * as XLSXTypes from 'xlsx';
import {
  Activity, AlertCircle, CheckCircle2, Database, Download,
  FileSpreadsheet, History, RefreshCw, Save, Search, Sparkles,
  Table2, Trash2, Upload, X
} from 'lucide-react';
import { supabase } from './lib/supabase';

type DataRow = Record<string, unknown>;

const ROW_NUMBER_FIELD = '__aura_row_number';

type ColumnProfile = {
  name: string;
  type: string;
  missing: number;
  unique: number;
  numeric?: {
    min: number;
    max: number;
    average: number;
    median: number;
    sum: number;
  };
  categories?: { value: string; count: number }[];
};

type Finding = {
  title: string;
  description: string;
  evidence: string;
  importance: string;
};

type Recommendation = {
  title: string;
  description: string;
  priority: string;
};

type AnalysisResult = {
  executive_summary?: string;
  summary?: string;
  key_findings?: Finding[];
  insights?: string[];
  patterns?: string[];
  anomalies?: string[];
  data_quality?: string[];
  opportunities?: string[];
  recommendations?: (Recommendation | string)[];
  limitations?: string[];
  next_steps?: string[];
  ai_provider?: string;
  ai_model?: string;
  disclaimer?: string;
  [key: string]: unknown;
};

type ValidationFinding = {
  id: string;
  title: string;
  description: string;
  rows: string;
  columns: string;
  evidence: string;
  impact: string;
  action: string;
  severity: 'high' | 'medium' | 'info';
};

type Props = {
  user: any;
};

function parseCSV(text: string): DataRow[] {
  const firstLine = text.split(/\r?\n/)[0] || '';
  const commaCount = (firstLine.match(/,/g) || []).length;
  const semicolonCount = (firstLine.match(/;/g) || []).length;
  const delimiter = semicolonCount > commaCount ? ';' : ',';

  const records: { values: string[]; line: number }[] = [];
  let currentRow: string[] = [];
  let currentValue = '';
  let insideQuotes = false;
  let physicalLine = 1;
  let rowStartLine = 1;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];

    if (char === '"') {
      if (insideQuotes && text[i + 1] === '"') {
        currentValue += '"';
        i++;
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (char === delimiter && !insideQuotes) {
      currentRow.push(currentValue);
      currentValue = '';
    } else if (char === '\n' || char === '\r') {
      const isCRLF = char === '\r' && text[i + 1] === '\n';

      if (insideQuotes) {
        currentValue += char;

        if (isCRLF) {
          currentValue += '\n';
          i++;
        }

        physicalLine++;
      } else {
        currentRow.push(currentValue);

        if (currentRow.some(value => value.trim() !== '')) {
          records.push({
            values: currentRow,
            line: rowStartLine
          });
        }

        currentRow = [];
        currentValue = '';

        if (isCRLF) i++;

        physicalLine++;
        rowStartLine = physicalLine;
      }
    } else {
      currentValue += char;
    }
  }

  currentRow.push(currentValue);

  if (currentRow.some(value => value.trim() !== '')) {
    records.push({
      values: currentRow,
      line: rowStartLine
    });
  }

  if (records.length < 2) return [];

  const headers = records[0].values.map((header, index) =>
    header.trim() || `Columna ${index + 1}`
  );

  return records.slice(1).map(record => {
    const item: DataRow = {};

    headers.forEach((header, index) => {
      item[header] = record.values[index]?.trim() ?? '';
    });

    item[ROW_NUMBER_FIELD] = record.line;

    return item;
  });
}

function parseWorksheet(sheet: XLSXTypes.WorkSheet, xlsx: typeof import('xlsx')): DataRow[] {
  if (!sheet['!ref']) return [];

  const range = xlsx.utils.decode_range(sheet['!ref']);

  const matrix = xlsx.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    blankrows: true,
    raw: false
  });

  if (!matrix.length) return [];

  const headers = matrix[0].map((header, index) =>
    String(header ?? '').trim() || `Columna ${index + 1}`
  );

  return matrix.slice(1).map((values, index) => {
    const item: DataRow = {};

    headers.forEach((header, columnIndex) => {
      item[header] = values[columnIndex] ?? '';
    });

    item[ROW_NUMBER_FIELD] = range.s.r + index + 2;

    return item;
  }).filter(row =>
    Object.entries(row).some(([key, value]) =>
      key !== ROW_NUMBER_FIELD && !isMissing(value)
    )
  );
}

function getValueType(values: unknown[]): string {
  const present = values.filter(
    value => value !== null && value !== undefined && String(value).trim() !== ''
  );

  if (!present.length) return 'Vacío';

  const numeric = present.filter(value =>
    !Number.isNaN(Number(String(value).replace(',', '.')))
  ).length;

  const dates = present.filter(value =>
    !Number.isNaN(Date.parse(String(value)))
  ).length;

  if (numeric / present.length >= 0.8) return 'Numérico';
  if (dates / present.length >= 0.8) return 'Fecha';
  return 'Texto / categoría';
}

function profileData(rows: DataRow[]): ColumnProfile[] {
  if (!rows.length) return [];

  const columns = Object.keys(rows[0]).filter(
    name => name !== ROW_NUMBER_FIELD
  );

  return columns.map(name => {
    const values = rows.map(row => row[name]);
    const present = values.filter(
      value => value !== null && value !== undefined && String(value).trim() !== ''
    );
    const type = getValueType(values);

    const profile: ColumnProfile = {
      name,
      type,
      missing: values.length - present.length,
      unique: new Set(present.map(value => String(value))).size
    };

    if (type === 'Numérico') {
      const numbers = present
        .map(value => Number(String(value).replace(',', '.')))
        .filter(value => Number.isFinite(value))
        .sort((a, b) => a - b);

      const sum = numbers.reduce((total, value) => total + value, 0);

      profile.numeric = {
        min: numbers[0] ?? 0,
        max: numbers[numbers.length - 1] ?? 0,
        average: numbers.length ? sum / numbers.length : 0,
        median: numbers.length
          ? numbers.length % 2
            ? numbers[Math.floor(numbers.length / 2)]
            : (numbers[numbers.length / 2 - 1] + numbers[numbers.length / 2]) / 2
          : 0,
        sum
      };
    } else if (type === 'Texto / categoría') {
      const counts = new Map<string, number>();

      present.forEach(value => {
        const key = String(value);
        counts.set(key, (counts.get(key) || 0) + 1);
      });

      profile.categories = Array.from(counts.entries())
        .map(([value, count]) => ({ value, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8);
    }

    return profile;
  });
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat('es-AR', {
    maximumFractionDigits: 2
  }).format(value);
}

function downloadFile(content: string, fileName: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = fileName;
  link.click();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function priorityLabel(value: unknown): string {
  if (value === 'high') return 'Alta';
  if (value === 'medium') return 'Media';
  return 'Baja';
}

function safeArray(value: unknown): any[] {
  return Array.isArray(value) ? value : [];
}

function isMissing(value: unknown): boolean {
  return value === null || value === undefined || String(value).trim() === '';
}

function getOriginalRowNumber(row: DataRow, index: number): number {
  const value = Number(row[ROW_NUMBER_FIELD]);

  return Number.isFinite(value) && value > 0
    ? value
    : index + 2;
}

function normalizeColumnName(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export default function DataAnalysis({ user }: Props) {
  const [rows, setRows] = useState<DataRow[]>([]);
  const [fileName, setFileName] = useState('');
  const [fileType, setFileType] = useState('');
  const [sheets, setSheets] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState('');
  const [workbook, setWorkbook] = useState<XLSXTypes.WorkBook | null>(null);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState('Vista previa');
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [loadingAnalysis, setLoadingAnalysis] = useState(false);
  const [aiDataConsent, setAiDataConsent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [history, setHistory] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [analysisName, setAnalysisName] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const workAreaRef = useRef<HTMLDivElement>(null);

  const profiles = useMemo(() => profileData(rows), [rows]);

  const columns = useMemo(
    () => rows.length
      ? Object.keys(rows[0]).filter(name => name !== ROW_NUMBER_FIELD)
      : [],
    [rows]
  );

  const missingTotal = useMemo(
    () => profiles.reduce((total, column) => total + column.missing, 0),
    [profiles]
  );

  const duplicateCount = useMemo(() => {
    const seen = new Set<string>();
    let duplicates = 0;

    rows.forEach(row => {
      const key = JSON.stringify(
        columns.map(column => row[column] ?? '')
      );

      if (seen.has(key)) duplicates++;
      else seen.add(key);
    });

    return duplicates;
  }, [rows, columns]);

  const filteredRows = useMemo(() => {
    if (!search.trim()) return rows;

    const query = search.toLowerCase();

    return rows.filter(row =>
      columns.some(column =>
        String(row[column] ?? '').toLowerCase().includes(query)
      )
    );
  }, [rows, columns, search]);

  // VALIDACIONES AUTOMÁTICAS SOBRE LOS DATOS ORIGINALES
  const validationFindings = useMemo<ValidationFinding[]>(() => {
    if (!rows.length || !columns.length) return [];

    const findings: ValidationFinding[] = [];

    // 1. Duplicados exactos: compara todas las columnas reales.
    const duplicateGroups = new Map<string, number[]>();

    rows.forEach((row, index) => {
      const key = JSON.stringify(
        columns.map(column => row[column] ?? '')
      );

      const positions = duplicateGroups.get(key) || [];
      positions.push(getOriginalRowNumber(row, index));
      duplicateGroups.set(key, positions);
    });

    duplicateGroups.forEach(positions => {
      if (positions.length < 2) return;

      findings.push({
        id: `duplicate-${positions.join('-')}`,
        title: 'Filas duplicadas exactas',
        description: 'Se encontraron registros que tienen los mismos valores en todas las columnas.',
        rows: positions.slice(0, 50).join(', ') +
          (positions.length > 50 ? ' y otras filas' : ''),
        columns: columns.join(', '),
        evidence: `${positions.length} apariciones idénticas.`,
        impact: 'Puede inflar cantidades, totales y métricas agregadas si los registros se contabilizan más de una vez.',
        action: 'Revisar los registros originales y confirmar si son duplicaciones accidentales antes de realizar cualquier eliminación.',
        severity: 'high'
      });
    });

    // 2. Valores faltantes por columna.
    profiles.forEach(profile => {
      if (!profile.missing) return;

      const affectedRows = rows
        .map((row, index) =>
          isMissing(row[profile.name])
            ? getOriginalRowNumber(row, index)
            : null
        )
        .filter((value): value is number => value !== null);

      findings.push({
        id: `missing-${profile.name}`,
        title: `Valores faltantes en ${profile.name}`,
        description: `La columna contiene ${profile.missing} registros sin información.`,
        rows: affectedRows.slice(0, 50).join(', ') +
          (affectedRows.length > 50 ? ' y otras filas' : ''),
        columns: profile.name,
        evidence: `${profile.missing} de ${rows.length} registros incompletos (${formatNumber(profile.missing / rows.length * 100)}%).`,
        impact: 'Puede reducir la precisión de cálculos, comparaciones y análisis que dependan de esta columna.',
        action: 'Revisar el origen de los datos y completar los valores cuando exista información confiable. No reemplazar automáticamente sin criterio.',
        severity: profile.missing / rows.length >= 0.2 ? 'high' : 'medium'
      });
    });

    // 3. Identificadores repetidos.
    // Se informan como observaciones, no como errores automáticos.
    const idColumns = columns.filter(column => {
      const normalized = normalizeColumnName(column);

      return (
        /(^|[\s_-])(id|identificador|codigo|nro|numero|num)([\s_-]|$)/.test(normalized) ||
        /^(id|codigo|nro|numero|num)[\s_-]/.test(normalized) ||
        /^(venta|factura|pedido|transaccion)[\s_-]?(id|codigo|nro|numero)$/.test(normalized)
      );
    });

    idColumns.forEach(column => {
      const counts = new Map<string, number[]>();

      rows.forEach((row, index) => {
        const value = String(row[column] ?? '').trim();
        if (!value) return;

        const positions = counts.get(value) || [];
        positions.push(getOriginalRowNumber(row, index));
        counts.set(value, positions);
      });

      const repeated = Array.from(counts.entries())
        .filter(([, positions]) => positions.length > 1);

      if (!repeated.length) return;

      const examples = repeated.slice(0, 8);

      findings.push({
        id: `repeated-${column}`,
        title: `Identificadores repetidos en ${column}`,
        description: `Se encontraron ${repeated.length} identificadores con más de una aparición.`,
        rows: examples.map(([value, positions]) =>
          `${value}: filas ${positions.join(', ')}`
        ).join(' | '),
        columns: column,
        evidence: examples.map(([value, positions]) =>
          `${value} (${positions.length} apariciones)`
        ).join(', '),
        impact: 'La repetición puede ser legítima cuando un cliente realiza varias operaciones o una venta contiene varias líneas de productos. También puede indicar inconsistencias si el identificador debería ser único.',
        action: 'Comprobar el modelo de datos y determinar si el identificador representa una operación completa o una línea individual antes de tratarlo como error.',
        severity: 'info'
      });
    });

    return findings;
  }, [rows, columns, profiles]);

  useEffect(() => {
    if (rows.length) {
      workAreaRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      });
    }
  }, [rows.length]);

  useEffect(() => {
    loadHistory();
  }, [user?.id]);

  async function loadHistory() {
    if (!user?.id) return;

    setLoadingHistory(true);

    try {
      const { data, error } = await supabase
        .from('data_analyses')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) {
        console.error(error);
      } else {
        setHistory(data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingHistory(false);
    }
  }

  async function handleFile(file?: File) {
    if (!file) return;

    setError('');
    setMessage('');
    setAnalysis(null);
    setAiDataConsent(false);
    setSearch('');
    setWorkbook(null);
    setSheets([]);
    setSelectedSheet('');
    setRows([]);
    setFileName('');
    setFileType('');

    if (file.size > 20 * 1024 * 1024) {
      setError('El archivo supera el límite de 20 MB.');
      return;
    }

    try {
      const extension = file.name.split('.').pop()?.toLowerCase() || '';

      setFileName(file.name);
      setFileType(extension);

      if (extension === 'csv' || extension === 'txt') {
        const text = await file.text();
        const parsed = parseCSV(text);

        if (!parsed.length) {
          setError('No se encontraron datos. Revisá el formato del archivo.');
          setFileName('');
          return;
        }

        setRows(parsed);
        setAnalysisName(file.name.replace(/\.[^/.]+$/, ''));
        setActiveTab('Vista previa');
      } else if (extension === 'xlsx' || extension === 'xls') {
        const XLSX = await import('xlsx');
        const buffer = await file.arrayBuffer();
        const parsedWorkbook = XLSX.read(buffer, { type: 'array' });
        const sheetNames = parsedWorkbook.SheetNames;

        if (!sheetNames.length) {
          setError('El archivo Excel no contiene hojas.');
          setFileName('');
          return;
        }

        setWorkbook(parsedWorkbook);
        setSheets(sheetNames);
        setSelectedSheet(sheetNames[0]);

        const sheet = parsedWorkbook.Sheets[sheetNames[0]];
        const parsed = parseWorksheet(sheet, XLSX);

        if (!parsed.length) {
          setError('La hoja seleccionada no contiene datos.');
          setFileName('');
          return;
        }

        setRows(parsed);
        setAnalysisName(file.name.replace(/\.[^/.]+$/, ''));
        setActiveTab('Vista previa');
      } else {
        setError('Formato no compatible. Usá CSV, XLSX o XLS.');
        setFileName('');
      }
    } catch (err) {
      console.error(err);
      setError('No se pudo leer el archivo. Revisá que no esté dañado.');
      setRows([]);
      setFileName('');
    }
  }

  async function changeSheet(name: string) {
    if (!workbook) return;

    const XLSX = await import('xlsx');
    const sheet = workbook.Sheets[name];
    const parsed = parseWorksheet(sheet, XLSX);

    setSelectedSheet(name);
    setRows(parsed);
    setAnalysis(null);
    setAiDataConsent(false);
    setSearch('');
    setMessage('');
    setError('');
  }

  async function runAnalysis() {
    if (!aiDataConsent) {
      setError('Confirmá que autorizás el envío de la muestra a Google Gemini antes de ejecutar el análisis.');
      return;
    }

    if (!rows.length) {
      setError('Primero tenés que cargar un archivo con datos.');
      return;
    }

    setLoadingAnalysis(true);
    setError('');
    setMessage('');
    setAnalysis(null);

    try {
      const { data: sessionData, error: sessionError } =
        await supabase.auth.getSession();

      if (sessionError) {
        throw new Error('No se pudo verificar tu sesión.');
      }

      const token = sessionData.session?.access_token;

      if (!token) {
        throw new Error('Tu sesión expiró. Volvé a iniciar sesión.');
      }

      const sample = rows.slice(0, 100);

      const response = await fetch('/.netlify/functions/data-analysis', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          dataset: sample,
          metadata: {
            file_name: fileName,
            row_count: rows.length,
            column_count: columns.length,
            columns: profiles
          }
        })
      });

      let result: any;

      try {
        result = await response.json();
      } catch {
        throw new Error('El servidor devolvió una respuesta que no se pudo interpretar.');
      }

      if (!response.ok) {
        throw new Error(result?.error || 'No se pudo completar el análisis.');
      }

      const receivedAnalysis = result?.analysis || result;

      if (
        !receivedAnalysis ||
        typeof receivedAnalysis !== 'object' ||
        Array.isArray(receivedAnalysis)
      ) {
        throw new Error('La IA devolvió un resultado con formato incorrecto.');
      }

      setAnalysis(receivedAnalysis);
      setActiveTab('Análisis IA');
      setMessage('Análisis generado correctamente.');
    } catch (err: any) {
      console.error('Error en análisis AURA:', err);
      setError(err?.message || 'Ocurrió un error al analizar los datos.');
    } finally {
      setLoadingAnalysis(false);
    }
  }

  async function saveAnalysis() {
    if (!rows.length || !user?.id) {
      setError('No hay datos o no se pudo identificar tu usuario.');
      return;
    }

    setSaving(true);
    setError('');
    setMessage('');

    try {
      const payload = {
        user_id: user.id,
        name: analysisName.trim() || fileName,
        file_name: fileName,
        file_type: fileType,
        row_count: rows.length,
        column_count: columns.length,
        analysis: {
          result: analysis,
          profiles,
          missingTotal,
          duplicateCount,
          validationFindings,
          sample: rows.slice(0, 100)
        }
      };

      const { error } = await supabase
        .from('data_analyses')
        .insert(payload);

      if (error) {
        throw new Error(error.message);
      }

      setMessage('Análisis guardado en tu historial.');
      await loadHistory();
    } catch (err: any) {
      setError(`No se pudo guardar: ${err?.message || 'Error desconocido.'}`);
    } finally {
      setSaving(false);
    }
  }

  async function deleteHistoryItem(id: string) {
    const confirmed = window.confirm('¿Querés eliminar este análisis del historial?');

    if (!confirmed) return;

    try {
      const { error } = await supabase
        .from('data_analyses')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id);

      if (error) throw error;

      setHistory(current => current.filter(item => item.id !== id));
      setMessage('Análisis eliminado.');
    } catch (err) {
      console.error(err);
      setError('No se pudo eliminar el análisis.');
    }
  }

  function openHistoryItem(item: any) {
    const saved = item.analysis || {};

    setFileName(item.file_name || '');
    setFileType(item.file_type || '');
    setAnalysisName(item.name || '');
    setRows(saved.sample || []);
    setAnalysis(saved.result || null);
    setActiveTab(saved.result ? 'Análisis IA' : 'Calidad');
    setError('');
    setMessage('Análisis recuperado del historial.');

    setTimeout(() => {
      workAreaRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      });
    }, 100);
  }

  function exportCSV() {
    if (!rows.length) return;

    const escapeCSV = (value: unknown) => {
      const text = String(value ?? '');
      return `"${text.replace(/"/g, '""')}"`;
    };

    const content = [
      columns.map(escapeCSV).join(','),
      ...rows.map(row =>
        columns.map(column => escapeCSV(row[column])).join(',')
      )
    ].join('\n');

    downloadFile(
      '\uFEFF' + content,
      'datos_exportados.csv',
      'text/csv;charset=utf-8'
    );
  }

  function exportReport() {
    if (!rows.length) return;

    const findings = safeArray(analysis?.key_findings);
    const recommendations = safeArray(analysis?.recommendations);

    const report = [
      'INFORME DE ANÁLISIS DE DATOS - AURA',
      `Archivo: ${fileName}`,
      `Fecha: ${new Date().toLocaleString('es-AR')}`,
      '',
      'RESUMEN DE LOS DATOS',
      `Filas: ${rows.length}`,
      `Columnas: ${columns.length}`,
      `Valores faltantes: ${missingTotal}`,
      `Filas duplicadas exactas: ${duplicateCount}`,
      '',
      'VALIDACIONES AUTOMÁTICAS',
      ...validationFindings.map((item, index) =>
        `${index + 1}. ${item.title}\n${item.description}\nFilas: ${item.rows}\nColumnas: ${item.columns}\nEvidencia: ${item.evidence}\nImpacto: ${item.impact}\nAcción recomendada: ${item.action}\nSeveridad: ${item.severity}`
      ),
      '',
      'PERFIL DE COLUMNAS',
      ...profiles.map(profile =>
        `${profile.name} | Tipo: ${profile.type} | Faltantes: ${profile.missing} | Valores únicos: ${profile.unique}` +
        (profile.numeric
          ? ` | Mínimo: ${formatNumber(profile.numeric.min)} | Máximo: ${formatNumber(profile.numeric.max)} | Promedio: ${formatNumber(profile.numeric.average)}`
          : '')
      ),
      '',
      'RESUMEN EJECUTIVO',
      String(analysis?.executive_summary || analysis?.summary || 'No se ejecutó un análisis con IA.'),
      '',
      'HALLAZGOS PRINCIPALES',
      ...findings.map((item: any, index: number) =>
        `${index + 1}. ${item?.title || 'Hallazgo'}\n${item?.description || ''}\nEvidencia: ${item?.evidence || 'No especificada'}\nImportancia: ${priorityLabel(item?.importance)}`
      ),
      '',
      'PATRONES IDENTIFICADOS',
      ...safeArray(analysis?.patterns).map((item: any) =>
        `- ${typeof item === 'string' ? item : JSON.stringify(item)}`
      ),
      '',
      'ANOMALÍAS DETECTADAS',
      ...safeArray(analysis?.anomalies).map((item: any) =>
        `- ${typeof item === 'string' ? item : JSON.stringify(item)}`
      ),
      '',
      'CALIDAD DE LOS DATOS',
      ...safeArray(analysis?.data_quality).map((item: any) =>
        `- ${typeof item === 'string' ? item : JSON.stringify(item)}`
      ),
      '',
      'OPORTUNIDADES',
      ...safeArray(analysis?.opportunities).map((item: any) =>
        `- ${typeof item === 'string' ? item : JSON.stringify(item)}`
      ),
      '',
      'RECOMENDACIONES',
      ...recommendations.map((item: any, index: number) =>
        `${index + 1}. ${typeof item === 'string' ? item : item?.title || 'Recomendación'}\n${typeof item === 'string' ? '' : item?.description || ''}\nPrioridad: ${typeof item === 'string' ? 'No especificada' : priorityLabel(item?.priority)}`
      ),
      '',
      'LIMITACIONES',
      ...safeArray(analysis?.limitations).map((item: any) =>
        `- ${typeof item === 'string' ? item : JSON.stringify(item)}`
      ),
      '',
      'PRÓXIMOS PASOS',
      ...safeArray(analysis?.next_steps).map((item: any) =>
        `- ${typeof item === 'string' ? item : JSON.stringify(item)}`
      ),
      '',
      String(analysis?.disclaimer || 'Análisis generado mediante IA. Validá los resultados antes de tomar decisiones empresariales.')
    ].join('\n');

    downloadFile(
      report,
      'informe_aura.txt',
      'text/plain;charset=utf-8'
    );
  }

  const tabs = [
    'Vista previa',
    'Calidad',
    'Estadísticas',
    'Análisis IA'
  ];

  const analysisSections = [
    { key: 'patterns', title: 'Patrones identificados', icon: Activity },
    { key: 'anomalies', title: 'Anomalías detectadas', icon: AlertCircle },
    { key: 'data_quality', title: 'Calidad de los datos', icon: CheckCircle2 },
    { key: 'opportunities', title: 'Oportunidades identificadas', icon: Sparkles },
    { key: 'limitations', title: 'Limitaciones del análisis', icon: Database },
    { key: 'next_steps', title: 'Próximos pasos', icon: History }
  ];

  return (
    <div className="aura-analysis aura-data-workspace space-y-6 text-slate-100">
      <div className="aura-analysis-heading flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-violet-400 mb-2">
            <Database size={18} />
            <span className="text-xs font-bold uppercase tracking-widest">
              AURA · Data Intelligence
            </span>
          </div>

          <h1 className="text-2xl md:text-3xl font-bold">
            Datos y análisis
          </h1>

          <p className="text-sm text-slate-400 mt-2">
            Explorá, evaluá y analizá tus datos con asistencia de inteligencia artificial.
          </p>
        </div>

        <button
          onClick={() => setActiveTab('Historial')}
          className="flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-2.5 text-sm hover:bg-slate-800"
        >
          <History size={17} />
          Historial
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
          <AlertCircle size={18} className="shrink-0 mt-0.5" />
          <span>{error}</span>
          <button onClick={() => setError('')} className="ml-auto">
            <X size={16} />
          </button>
        </div>
      )}

      {message && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300">
          <CheckCircle2 size={18} />
          <span>{message}</span>
          <button onClick={() => setMessage('')} className="ml-auto">
            <X size={16} />
          </button>
        </div>
      )}

      <div className="aura-upload-card rounded-2xl border border-slate-800 bg-slate-900/60 p-5 md:p-6">
        <div className="aura-upload-heading flex items-center gap-3 mb-4">
          <div className="rounded-xl bg-violet-500/15 p-3 text-violet-400">
            <Upload size={22} />
          </div>
          <div>
            <h2 className="font-semibold">Cargar conjunto de datos</h2>
            <p className="text-xs text-slate-400">
              Archivos CSV y Excel · Máximo 20 MB
            </p>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.txt,.xlsx,.xls"
          className="hidden"
          onChange={event => {
            handleFile(event.target.files?.[0]);
            event.target.value = '';
          }}
        />

        <button
          onClick={() => fileInputRef.current?.click()}
          className="aura-dropzone w-full rounded-xl border-2 border-dashed border-slate-700 bg-slate-950/50 px-5 py-10 text-center transition hover:border-violet-500/60 hover:bg-violet-500/5"
        >
          <FileSpreadsheet size={34} className="mx-auto mb-3 text-violet-400" />
          <span className="block font-semibold">
            Seleccionar archivo para analizar
          </span>
          <span className="block text-xs text-slate-500 mt-2">
            CSV, XLSX o XLS
          </span>
        </button>

        {fileName && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-950 p-3">
            <div className="flex items-center gap-3 min-w-0">
              <FileSpreadsheet size={20} className="text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-medium truncate">{fileName}</p>
                <p className="text-xs text-slate-500">
                  {rows.length.toLocaleString('es-AR')} filas · {columns.length} columnas
                </p>
              </div>
            </div>

            {sheets.length > 1 && (
              <select
                value={selectedSheet}
                onChange={event => changeSheet(event.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm"
              >
                {sheets.map(sheet => (
                  <option key={sheet} value={sheet}>{sheet}</option>
                ))}
              </select>
            )}

            <button
              onClick={() => {
                setRows([]);
                setFileName('');
                setFileType('');
                setAnalysis(null);
                setAiDataConsent(false);
                setWorkbook(null);
                setSheets([]);
                setSelectedSheet('');
                setMessage('');
                setError('');
              }}
              className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-red-400"
              title="Quitar archivo"
            >
              <Trash2 size={17} />
            </button>
          </div>
        )}
      </div>

      {rows.length > 0 && (
        <div ref={workAreaRef} className="space-y-5 scroll-mt-6">
          <div className="aura-analysis-metrics grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: 'Filas', value: rows.length, icon: Table2 },
              { label: 'Columnas', value: columns.length, icon: Database },
              { label: 'Valores faltantes', value: missingTotal, icon: AlertCircle },
              { label: 'Duplicados exactos', value: duplicateCount, icon: RefreshCw }
            ].map(item => (
              <div key={item.label} className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                <div className="flex items-center justify-between text-slate-400">
                  <span className="text-xs">{item.label}</span>
                  <item.icon size={17} />
                </div>
                <p className="text-2xl font-bold mt-2">
                  {item.value.toLocaleString('es-AR')}
                </p>
              </div>
            ))}
          </div>

          <div className="aura-analysis-toolbar flex flex-wrap items-center justify-between gap-3">
            <div className="aura-analysis-tabs flex flex-wrap gap-2" role="tablist" aria-label="Secciones del análisis">
              {tabs.map(tab => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  role="tab"
                  aria-selected={activeTab === tab}
                  className={`rounded-lg px-3 py-2 text-sm transition ${
                    activeTab === tab
                      ? 'bg-violet-600 text-white'
                      : 'bg-slate-900 text-slate-400 hover:bg-slate-800'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={exportCSV}
                className="flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs hover:bg-slate-800"
              >
                <Download size={15} /> CSV
              </button>

              <button
                onClick={exportReport}
                className="flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs hover:bg-slate-800"
              >
                <Download size={15} /> Informe
              </button>
            </div>
          </div>

          {activeTab === 'Vista previa' && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-b border-slate-800">
                <div>
                  <h2 className="font-semibold">Explorador de datos</h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Mostrando {filteredRows.length} de {rows.length} registros
                  </p>
                </div>

                <div className="relative">
                  <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    value={search}
                    onChange={event => setSearch(event.target.value)}
                    placeholder="Buscar en los datos..."
                    className="rounded-lg border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-sm outline-none focus:border-violet-500"
                  />
                </div>
              </div>

              <div className="overflow-x-auto max-h-[480px]">
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 bg-slate-950">
                    <tr>
                      <th className="whitespace-nowrap border-b border-slate-800 px-4 py-3 font-semibold text-slate-300">
                        Fila original
                      </th>
                      {columns.map(column => (
                        <th key={column} className="whitespace-nowrap border-b border-slate-800 px-4 py-3 font-semibold text-slate-300">
                          {column}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody>
                    {filteredRows.slice(0, 200).map((row, index) => (
                      <tr key={`${getOriginalRowNumber(row, index)}-${index}`} className="border-b border-slate-800/60 hover:bg-slate-800/40">
                        <td className="whitespace-nowrap px-4 py-3 text-slate-500">
                          {getOriginalRowNumber(row, rows.indexOf(row))}
                        </td>
                        {columns.map(column => (
                          <td key={column} className="max-w-[240px] truncate px-4 py-3 text-slate-400">
                            {String(row[column] ?? '') || (
                              <span className="text-slate-600 italic">Vacío</span>
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {filteredRows.length > 200 && (
                <p className="p-3 text-center text-xs text-slate-500">
                  Vista limitada a 200 filas para mejorar el rendimiento.
                </p>
              )}
            </div>
          )}

          {activeTab === 'Calidad' && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
              <h2 className="font-semibold mb-1">Evaluación de calidad</h2>
              <p className="text-xs text-slate-500 mb-5">
                Indicadores automáticos sobre integridad y consistencia.
              </p>

              <div className="grid md:grid-cols-2 gap-4 mb-6">
                <div className="rounded-xl bg-slate-950 p-4">
                  <p className="text-xs text-slate-400">Completitud general</p>
                  <p className="text-2xl font-bold mt-2">
                    {columns.length && rows.length
                      ? formatNumber(100 * (1 - missingTotal / (rows.length * columns.length)))
                      : '0'}%
                  </p>
                </div>

                <div className="rounded-xl bg-slate-950 p-4">
                  <p className="text-xs text-slate-400">Registros duplicados exactos</p>
                  <p className="text-2xl font-bold mt-2">{duplicateCount}</p>
                </div>
              </div>

              <div className="space-y-3">
                {profiles.map(profile => {
                  const completeness = rows.length
                    ? ((rows.length - profile.missing) / rows.length) * 100
                    : 0;

                  return (
                    <div key={profile.name} className="rounded-xl bg-slate-950 p-4">
                      <div className="flex flex-wrap justify-between gap-2 mb-2">
                        <span className="text-sm font-medium">{profile.name}</span>
                        <span className="text-xs text-slate-400">
                          {profile.missing} faltantes · {formatNumber(completeness)}% completo
                        </span>
                      </div>

                      <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-violet-500"
                          style={{ width: `${completeness}%` }}
                        />
                      </div>

                      <p className="text-xs text-slate-500 mt-2">
                        Tipo detectado: {profile.type} · {profile.unique} valores únicos
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="mt-7 space-y-3">
                <div>
                  <h3 className="font-semibold">Hallazgos y validación automática</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Controles calculados directamente sobre los registros cargados.
                    Las filas indicadas corresponden al archivo original, contando el encabezado como fila 1.
                  </p>
                </div>

                {validationFindings.length === 0 ? (
                  <div className="rounded-xl bg-slate-950 p-4 text-sm text-slate-400">
                    No se detectaron problemas mediante las validaciones automáticas disponibles.
                  </div>
                ) : (
                  validationFindings.map(item => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-slate-800 bg-slate-950 p-4 space-y-3"
                    >
                      <div className="flex flex-wrap justify-between gap-2">
                        <h4 className="font-semibold text-slate-200">{item.title}</h4>
                        <span className={`rounded-full px-3 py-1 text-xs ${
                          item.severity === 'high'
                            ? 'bg-red-500/10 text-red-300'
                            : item.severity === 'medium'
                              ? 'bg-amber-500/10 text-amber-300'
                              : 'bg-blue-500/10 text-blue-300'
                        }`}>
                          {item.severity === 'high'
                            ? 'Prioridad alta'
                            : item.severity === 'medium'
                              ? 'Revisar'
                              : 'Informativo'}
                        </span>
                      </div>

                      <p className="text-sm text-slate-300">{item.description}</p>

                      <div className="grid md:grid-cols-2 gap-3">
                        <div className="rounded-lg bg-slate-900 p-3">
                          <p className="text-xs font-semibold text-slate-500 mb-1">Filas afectadas</p>
                          <p className="text-sm text-slate-300 break-words">{item.rows || 'No identificadas'}</p>
                        </div>
                        <div className="rounded-lg bg-slate-900 p-3">
                          <p className="text-xs font-semibold text-slate-500 mb-1">Columnas afectadas</p>
                          <p className="text-sm text-slate-300 break-words">{item.columns || 'No identificadas'}</p>
                        </div>
                      </div>

                      <div className="space-y-2 text-sm">
                        <p><span className="font-semibold text-slate-400">Evidencia: </span><span className="text-slate-300">{item.evidence}</span></p>
                        <p><span className="font-semibold text-slate-400">Impacto: </span><span className="text-slate-300">{item.impact}</span></p>
                        <p><span className="font-semibold text-slate-400">Acción recomendada: </span><span className="text-slate-300">{item.action}</span></p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'Estadísticas' && (
            <div className="space-y-4">
              {profiles.map(profile => (
                <div key={profile.name} className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
                  <div className="flex flex-wrap justify-between gap-2 mb-4">
                    <h3 className="font-semibold">{profile.name}</h3>
                    <span className="rounded-full bg-slate-800 px-3 py-1 text-xs text-slate-400">
                      {profile.type}
                    </span>
                  </div>

                  {profile.numeric && (
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      {[
                        ['Mínimo', profile.numeric.min],
                        ['Máximo', profile.numeric.max],
                        ['Promedio', profile.numeric.average],
                        ['Mediana', profile.numeric.median]
                      ].map(([label, value]) => (
                        <div key={String(label)} className="rounded-lg bg-slate-950 p-3">
                          <p className="text-xs text-slate-500">{label}</p>
                          <p className="text-lg font-semibold mt-1">
                            {formatNumber(Number(value))}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {profile.categories && (
                    <div className="space-y-3">
                      {profile.categories.map(category => {
                        const max = profile.categories?.[0]?.count || 1;

                        return (
                          <div key={category.value}>
                            <div className="flex justify-between gap-3 text-xs mb-1">
                              <span className="truncate text-slate-300">{category.value}</span>
                              <span className="text-slate-500">{category.count}</span>
                            </div>

                            <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-cyan-500"
                                style={{ width: `${(category.count / max) * 100}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {profile.type === 'Fecha' && (
                    <p className="text-sm text-slate-400">
                      Se detectaron valores con formato de fecha. Podés profundizar su comportamiento con el análisis de IA.
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          {activeTab === 'Análisis IA' && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 md:p-6">
              <div className="mb-5 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
                <label className="flex items-start gap-3 text-sm text-slate-300">
                  <input
                    type="checkbox"
                    checked={aiDataConsent}
                    onChange={event => setAiDataConsent(event.target.checked)}
                    className="mt-1 accent-violet-500"
                  />
                  <span>
                    Entiendo que, al ejecutar el análisis, se enviará a Google Gemini una muestra de hasta 100 filas y los perfiles de columnas para generar el resultado. No incluiré datos personales sensibles ni información que no tenga autorización para procesar. El archivo completo se procesa en este navegador; la muestra se guarda en mi historial únicamente si elijo guardar el análisis.
                  </span>
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-violet-500/15 p-3 text-violet-400">
                    <Sparkles size={22} />
                  </div>

                  <div>
                    <h2 className="font-semibold">Inteligencia artificial</h2>
                    <p className="text-xs text-slate-500">
                      Análisis asistido por Gemini
                    </p>
                  </div>
                </div>

                <button
                  onClick={runAnalysis}
                  disabled={loadingAnalysis || !aiDataConsent}
                  className="flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold hover:bg-violet-500 disabled:opacity-50"
                >
                  {loadingAnalysis
                    ? <RefreshCw size={16} className="animate-spin" />
                    : <Sparkles size={16} />}
                  {loadingAnalysis ? 'Analizando...' : 'Ejecutar análisis'}
                </button>
              </div>

              {!analysis && !loadingAnalysis && (
                <div className="rounded-xl border border-dashed border-slate-700 bg-slate-950/50 p-8 text-center">
                  <Activity size={32} className="mx-auto mb-3 text-violet-400" />
                  <h3 className="font-semibold">Todavía no hay un análisis de IA</h3>
                  <p className="mx-auto mt-2 max-w-lg text-sm text-slate-500">
                    AURA evaluará los datos disponibles para identificar patrones, tendencias, oportunidades y posibles problemas.
                  </p>
                </div>
              )}

              {loadingAnalysis && (
                <div className="py-10 text-center">
                  <RefreshCw size={30} className="mx-auto mb-3 animate-spin text-violet-400" />
                  <p className="font-medium">Analizando el conjunto de datos...</p>
                  <p className="text-xs text-slate-500 mt-2">
                    La IA está evaluando la muestra y los indicadores disponibles.
                  </p>
                </div>
              )}

              {analysis && (
                <div className="space-y-6">
                  <section className="rounded-xl border border-violet-500/20 bg-violet-500/5 p-5">
                    <div className="flex items-center gap-2 mb-3">
                      <Sparkles size={19} className="text-violet-400" />
                      <h3 className="font-semibold text-lg">Resumen ejecutivo</h3>
                    </div>

                    <p className="text-sm leading-relaxed text-slate-300 whitespace-pre-wrap">
                      {String(analysis.executive_summary || analysis.summary || 'No se generó un resumen ejecutivo.')}
                    </p>
                  </section>

                  {safeArray(analysis.key_findings).length > 0 && (
                    <section>
                      <h3 className="font-semibold mb-3 flex items-center gap-2">
                        <Activity size={18} className="text-violet-400" />
                        Hallazgos principales
                      </h3>

                      <div className="grid gap-3">
                        {safeArray(analysis.key_findings).map((item: any, index: number) => (
                          <div key={index} className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                              <h4 className="font-semibold text-slate-200">
                                {String(item?.title || `Hallazgo ${index + 1}`)}
                              </h4>

                              <span className="rounded-full bg-violet-500/10 px-3 py-1 text-xs text-violet-300">
                                Importancia: {priorityLabel(item?.importance)}
                              </span>
                            </div>

                            <p className="text-sm leading-relaxed text-slate-300">
                              {String(item?.description || '')}
                            </p>

                            {item?.evidence && (
                              <div className="mt-3 rounded-lg bg-slate-900 p-3">
                                <p className="text-xs font-semibold text-slate-400 mb-1">
                                  Evidencia encontrada
                                </p>
                                <p className="text-sm text-slate-400">
                                  {String(item.evidence)}
                                </p>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  <section>
                    <h3 className="font-semibold mb-3 flex items-center gap-2">
                      <CheckCircle2 size={18} className="text-emerald-400" />
                      Hallazgos y validación automática
                    </h3>

                    <p className="text-xs text-slate-500 mb-3">
                      Evidencia comprobada directamente sobre los registros cargados, independiente de la interpretación de la IA.
                    </p>

                    {validationFindings.length === 0 ? (
                      <div className="rounded-xl bg-slate-950 p-4 text-sm text-slate-400">
                        No se detectaron problemas mediante las validaciones automáticas disponibles.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {validationFindings.map(item => (
                          <div key={item.id} className="rounded-xl border border-slate-800 bg-slate-950 p-4 space-y-3">
                            <div className="flex flex-wrap justify-between gap-2">
                              <h4 className="font-semibold text-slate-200">{item.title}</h4>
                              <span className={`rounded-full px-3 py-1 text-xs ${
                                item.severity === 'high'
                                  ? 'bg-red-500/10 text-red-300'
                                  : item.severity === 'medium'
                                    ? 'bg-amber-500/10 text-amber-300'
                                    : 'bg-blue-500/10 text-blue-300'
                              }`}>
                                {item.severity === 'high' ? 'Prioridad alta' : item.severity === 'medium' ? 'Revisar' : 'Informativo'}
                              </span>
                            </div>

                            <p className="text-sm text-slate-300">{item.description}</p>

                            <div className="grid md:grid-cols-2 gap-3">
                              <div className="rounded-lg bg-slate-900 p-3">
                                <p className="text-xs font-semibold text-slate-500 mb-1">Filas afectadas</p>
                                <p className="text-sm text-slate-300 break-words">{item.rows || 'No identificadas'}</p>
                              </div>
                              <div className="rounded-lg bg-slate-900 p-3">
                                <p className="text-xs font-semibold text-slate-500 mb-1">Columnas afectadas</p>
                                <p className="text-sm text-slate-300 break-words">{item.columns || 'No identificadas'}</p>
                              </div>
                            </div>

                            <div className="space-y-2 text-sm">
                              <p><span className="font-semibold text-slate-400">Evidencia: </span><span className="text-slate-300">{item.evidence}</span></p>
                              <p><span className="font-semibold text-slate-400">Impacto: </span><span className="text-slate-300">{item.impact}</span></p>
                              <p><span className="font-semibold text-slate-400">Acción recomendada: </span><span className="text-slate-300">{item.action}</span></p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  {analysisSections.map(section => {
                    const items = safeArray(analysis[section.key]);

                    if (!items.length) return null;

                    return (
                      <section key={section.key}>
                        <h3 className="font-semibold mb-3 flex items-center gap-2">
                          <section.icon size={19} className="aura-result-section-icon" />
                          {section.title}
                        </h3>

                        <div className="space-y-2">
                          {items.map((item: any, index: number) => (
                            <div key={index} className="flex gap-3 rounded-xl bg-slate-950 p-4">
                              <span className="text-violet-400 font-bold">{index + 1}.</span>
                              <p className="text-sm leading-relaxed text-slate-300">
                                {typeof item === 'string'
                                  ? item
                                  : String(item?.description || item?.title || JSON.stringify(item))}
                              </p>
                            </div>
                          ))}
                        </div>
                      </section>
                    );
                  })}

                  {safeArray(analysis.recommendations).length > 0 && (
                    <section>
                      <h3 className="font-semibold mb-3 flex items-center gap-2">
                        <CheckCircle2 size={18} className="text-emerald-400" />
                        Recomendaciones estratégicas
                      </h3>

                      <div className="space-y-3">
                        {safeArray(analysis.recommendations).map((item: any, index: number) => (
                          <div key={index} className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                            <div className="flex flex-wrap justify-between items-center gap-2 mb-2">
                              <h4 className="font-semibold text-slate-200">
                                {typeof item === 'string'
                                  ? `Recomendación ${index + 1}`
                                  : item?.title || `Recomendación ${index + 1}`}
                              </h4>

                              {typeof item !== 'string' && (
                                <span className={`rounded-full px-3 py-1 text-xs ${
                                  item?.priority === 'high'
                                    ? 'bg-red-500/10 text-red-300'
                                    : item?.priority === 'medium'
                                      ? 'bg-amber-500/10 text-amber-300'
                                      : 'bg-emerald-500/10 text-emerald-300'
                                }`}>
                                  Prioridad {priorityLabel(item?.priority)}
                                </span>
                              )}
                            </div>

                            <p className="text-sm leading-relaxed text-slate-300">
                              {typeof item === 'string'
                                ? item
                                : String(item?.description || '')}
                            </p>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                    <p className="text-xs leading-relaxed text-slate-500">
                      {String(analysis.disclaimer || 'Análisis generado mediante inteligencia artificial. Validá los resultados antes de tomar decisiones empresariales.')}
                    </p>

                    {analysis.ai_model && (
                      <p className="mt-2 text-xs text-slate-600">
                        Modelo utilizado: {String(analysis.ai_model)}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-semibold">Guardar análisis</h2>
                <p className="text-xs text-slate-500 mt-1">
                  Conservá los indicadores y resultados en tu historial.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <input
                  value={analysisName}
                  onChange={event => setAnalysisName(event.target.value)}
                  placeholder="Nombre del análisis"
                  className="min-w-[180px] rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-violet-500"
                />

                <button
                  onClick={saveAnalysis}
                  disabled={saving}
                  className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold hover:bg-emerald-500 disabled:opacity-50"
                >
                  <Save size={16} />
                  {saving ? 'Guardando...' : 'Guardar'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'Historial' && (
        <div className="aura-history-panel rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
          <div className="flex items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="font-semibold">Historial de análisis</h2>
              <p className="text-xs text-slate-500 mt-1">
                Tus análisis guardados anteriormente.
              </p>
            </div>

            <button
              onClick={loadHistory}
              className="rounded-lg border border-slate-700 p-2 hover:bg-slate-800"
              title="Actualizar historial"
            >
              <RefreshCw size={16} />
            </button>
          </div>

          {loadingHistory ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Cargando historial...
            </p>
          ) : history.length === 0 ? (
            <div className="py-10 text-center">
              <History size={30} className="mx-auto mb-3 text-slate-600" />
              <p className="font-medium">Todavía no guardaste análisis</p>
              <p className="text-xs text-slate-500 mt-2">
                Cuando guardes tu primer análisis, aparecerá acá.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {history.map(item => (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-950 p-4">
                  <div className="min-w-0">
                    <p className="font-medium truncate">{item.name}</p>
                    <p className="text-xs text-slate-500 mt-1">
                      {item.file_name} · {item.row_count} filas · {item.column_count} columnas
                    </p>
                    <p className="text-xs text-slate-600 mt-1">
                      {new Date(item.created_at).toLocaleString('es-AR')}
                    </p>
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => openHistoryItem(item)}
                      className="rounded-lg border border-slate-700 px-3 py-2 text-xs hover:bg-slate-800"
                    >
                      Abrir
                    </button>

                    <button
                      onClick={() => deleteHistoryItem(item.id)}
                      className="rounded-lg border border-red-500/20 p-2 text-red-400 hover:bg-red-500/10"
                      title="Eliminar"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
