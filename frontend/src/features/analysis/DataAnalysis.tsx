import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type * as XLSXTypes from 'xlsx';
import { Download, FileSpreadsheet, History, RefreshCw, Save, Sparkles, Trash2, Upload } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useWorkspace } from '../../data/workspace';
import { errorText } from '../../data/types';
import { useFeedback } from '../../ui/feedback';
import { Button, EmptyState, ErrorState, PageHeader, Panel, Select, Skeleton, Stats, Tabs, TextInput } from '../../ui';
import {
  buildReport, downloadFile, getOriginalRowNumber, parseCSV, parseWorksheet, profileData, validateData,
  ROW_NUMBER_FIELD, type AnalysisResult, type DataRow, type Summary
} from './logic';
import { AiReport, Quality, Statistics } from './Results';
import { useI18n } from '../../i18n';

const TABS = ['Vista previa', 'Calidad', 'Estadísticas', 'Análisis IA'] as const;
type Tab = (typeof TABS)[number];

export default function DataAnalysis() {
  const { user } = useWorkspace();
  const { language } = useI18n();
  const { success, failure, confirm } = useFeedback();
  const [view, setView] = useState<'Archivo actual' | 'Historial'>('Archivo actual');
  const [rows, setRows] = useState<DataRow[]>([]);
  const [fileName, setFileName] = useState('');
  const [fileType, setFileType] = useState('');
  const [sheets, setSheets] = useState<string[]>([]);
  const [sheet, setSheet] = useState('');
  const [workbook, setWorkbook] = useState<XLSXTypes.WorkBook | null>(null);
  const [saved, setSaved] = useState<Summary | null>(null); // resumen de un análisis reabierto
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<Tab>('Vista previa');
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [consent, setConsent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reading, setReading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');
  const [history, setHistory] = useState<any[] | null>(null);
  const [historyError, setHistoryError] = useState('');
  const [name, setName] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);

  const columns = useMemo(() => rows.length ? Object.keys(rows[0]).filter(c => c !== ROW_NUMBER_FIELD) : [], [rows]);
  const computed = useMemo<Summary>(() => {
    const profiles = profileData(rows);
    const seen = new Set(rows.map(row => JSON.stringify(columns.map(c => row[c] ?? ''))));
    return {
      rowCount: rows.length, columnCount: columns.length,
      missingTotal: profiles.reduce((total, p) => total + p.missing, 0),
      duplicateCount: rows.length - seen.size,
      profiles, validationFindings: validateData(rows, columns, profiles)
    };
  }, [rows, columns]);
  const summary = saved || computed;
  const partial = !!saved && saved.rowCount > rows.length;

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return query ? rows.filter(row => columns.some(c => String(row[c] ?? '').toLowerCase().includes(query))) : rows;
  }, [rows, columns, search]);

  const loadHistory = useCallback(async () => {
    setHistoryError('');
    const { data, error } = await supabase.from('data_analyses').select('*').eq('user_id', user.id).order('created_at', { ascending: false });
    if (error) setHistoryError('No se pudo cargar el historial.');
    else setHistory(data || []);
  }, [user.id]);
  useEffect(() => { loadHistory(); }, [loadHistory]);

  function reset() {
    setRows([]); setFileName(''); setFileType(''); setAnalysis(null); setConsent(false); setSaved(null);
    setWorkbook(null); setSheets([]); setSheet(''); setSearch(''); setError(''); setName(''); setTab('Vista previa');
  }

  function load(parsed: DataRow[], file: File, extension: string) {
    setRows(parsed);
    setFileName(file.name);
    setFileType(extension);
    setName(file.name.replace(/\.[^/.]+$/, ''));
  }

  async function handleFile(file?: File) {
    if (!file) return;
    reset();
    if (file.size > 20 * 1024 * 1024) return setError('El archivo supera el límite de 20 MB.');
    const extension = file.name.split('.').pop()?.toLowerCase() || '';
    setReading(true);
    try {
      if (extension === 'csv' || extension === 'txt') {
        const parsed = parseCSV(await file.text());
        if (!parsed.length) return setError('No se encontraron datos. Revisá el formato del archivo.');
        load(parsed, file, extension);
      } else if (extension === 'xlsx' || extension === 'xls') {
        const XLSX = await import('xlsx');
        const book = XLSX.read(await file.arrayBuffer(), { type: 'array' });
        if (!book.SheetNames.length) return setError('El archivo Excel no contiene hojas.');
        const parsed = parseWorksheet(book.Sheets[book.SheetNames[0]], XLSX);
        // Se conserva el libro para poder elegir otra hoja si la primera está vacía.
        setWorkbook(book);
        setSheets(book.SheetNames);
        setSheet(book.SheetNames[0]);
        load(parsed, file, extension);
        if (!parsed.length) setError('La hoja seleccionada no contiene datos.');
      } else {
        setError('Formato no compatible. Usá CSV, XLSX o XLS.');
      }
    } catch (e) {
      console.error(e);
      setError('No se pudo leer el archivo. Revisá que no esté dañado.');
    } finally {
      setReading(false);
    }
  }

  async function changeSheet(next: string) {
    if (!workbook) return;
    const XLSX = await import('xlsx');
    const parsed = parseWorksheet(workbook.Sheets[next], XLSX);
    setSheet(next); setRows(parsed); setAnalysis(null); setConsent(false); setSearch('');
    setError(parsed.length ? '' : 'La hoja seleccionada no contiene datos.');
  }

  async function runAnalysis() {
    if (!consent || !rows.length) return;
    setAnalyzing(true);
    setError('');
    setAnalysis(null);
    try {
      const { data: session, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw new Error('No se pudo verificar tu sesión.');
      const token = session.session?.access_token;
      if (!token) throw new Error('Tu sesión expiró. Volvé a iniciar sesión.');
      const response = await fetch('/.netlify/functions/data-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          dataset: rows.slice(0, 100),
          metadata: { file_name: fileName, row_count: summary.rowCount, column_count: summary.columnCount, columns: summary.profiles },
          language
        })
      });
      const result: any = await response.json().catch(() => { throw new Error('El servidor devolvió una respuesta que no se pudo interpretar.'); });
      if (!response.ok) throw new Error(result?.error || 'No se pudo completar el análisis.');
      const received = result?.analysis || result;
      if (!received || typeof received !== 'object' || Array.isArray(received)) throw new Error('La IA devolvió un resultado con formato incorrecto.');
      setAnalysis(received);
      success('Análisis generado.');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setAnalyzing(false);
    }
  }

  async function save() {
    setSaving(true);
    const { rowCount, columnCount, ...indicators } = computed;
    const { error } = await supabase.from('data_analyses').insert({
      user_id: user.id, name: name.trim() || fileName, file_name: fileName, file_type: fileType,
      row_count: rowCount, column_count: columnCount,
      analysis: { result: analysis, ...indicators, sample: rows.slice(0, 100) }
    });
    setSaving(false);
    if (error) return failure('No se pudo guardar: ' + error.message);
    success('Análisis guardado en tu historial.');
    loadHistory();
  }

  async function remove(item: any) {
    if (!await confirm({ title: 'Eliminar análisis', message: `Se elimina "${item.name}" de tu historial.`, confirmLabel: 'Eliminar', destructive: true })) return;
    const { error } = await supabase.from('data_analyses').delete().eq('id', item.id).eq('user_id', user.id);
    if (error) return failure('No se pudo eliminar el análisis.');
    success('Análisis eliminado.');
    setHistory(current => (current || []).filter(h => h.id !== item.id));
  }

  function open(item: any) {
    const stored = item.analysis || {};
    const sample: DataRow[] = stored.sample || [];
    reset();
    setRows(sample);
    setFileName(item.file_name || '');
    setFileType(item.file_type || '');
    setName(item.name || '');
    setAnalysis(stored.result || null);
    // Los totales guardados corresponden al archivo completo; la muestra solo sirve para la vista previa.
    if (stored.profiles) {
      setSaved({
        rowCount: item.row_count, columnCount: item.column_count,
        missingTotal: stored.missingTotal ?? 0, duplicateCount: stored.duplicateCount ?? 0,
        profiles: stored.profiles, validationFindings: stored.validationFindings || []
      });
    }
    setTab(stored.result ? 'Análisis IA' : 'Calidad');
    setView('Archivo actual');
  }

  function exportCSV() {
    const escape = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const content = [columns.map(escape).join(','), ...rows.map(row => columns.map(c => escape(row[c])).join(','))].join('\n');
    downloadFile('\uFEFF' + content, partial ? 'muestra_exportada.csv' : 'datos_exportados.csv', 'text/csv;charset=utf-8');
  }

  const loaded = !!fileName;

  return (
    <>
      <PageHeader title={language === "en" ? "Data & analysis" : "Datos y análisis"} description={language === "en" ? "Upload a file, review its quality, and request an assisted analysis." : "Cargá un archivo, revisá su calidad y pedí una lectura asistida."}
        actions={loaded && view === 'Archivo actual' && <Button icon={Upload} onClick={() => fileInput.current?.click()}>{language === "en" ? "Upload another file" : "Cargar otro archivo"}</Button>} />

      <Tabs label={language === 'en' ? 'Module view' : 'Vista del módulo'} tabs={['Archivo actual', 'Historial'] as const} value={view} onChange={setView} />

      <input ref={fileInput} type="file" accept=".csv,.txt,.xlsx,.xls" hidden
        onChange={e => { handleFile(e.target.files?.[0]); e.target.value = ''; setView('Archivo actual'); }} />

      {error && <ErrorState message={error} />}

      {view === 'Historial' ? (
        <Panel flush title={language === "en" ? "Analysis history" : "Historial de análisis"} actions={<Button compact variant="tertiary" icon={RefreshCw} onClick={loadHistory}>{language === "en" ? "Refresh" : "Actualizar"}</Button>}>
          {historyError ? <ErrorState message={historyError} onRetry={loadHistory} />
            : !history ? <Skeleton />
            : !history.length ? <EmptyState icon={History} title={language === "en" ? "No saved analyses yet" : "Todavía no guardaste análisis"} text={language === "en" ? "Saved analyses will appear here." : "Cuando guardes uno, aparecerá acá."} />
            : <table className="table table-stack">
                <thead><tr><th>{language === "en" ? "Analysis" : "Análisis"}</th><th>{language === "en" ? "Size" : "Tamaño"}</th><th>{language === "en" ? "Saved" : "Guardado"}</th><th><span className="sr-only">{language === "en" ? "Actions" : "Acciones"}</span></th></tr></thead>
                <tbody>{history.map(item => (
                  <tr key={item.id}>
                    <td data-label="Análisis"><b className="cell-title">{item.name}</b><small>{item.file_name}</small></td>
                    <td data-label="Tamaño" className="num">{item.row_count} {language === 'en' ? 'rows' : 'filas'}, {item.column_count} {language === 'en' ? 'columns' : 'columnas'}</td>
                    <td data-label="Guardado" className="num">{new Date(item.created_at).toLocaleString(language === 'en' ? 'en-US' : 'es-AR')}</td>
                    <td className="cell-actions">
                      <Button compact onClick={() => open(item)}>{language === "en" ? "Open" : "Abrir"}</Button>
                      <Button compact variant="tertiary" icon={Trash2} aria-label={`${language === "en" ? "Delete" : "Eliminar"} ${item.name}`} onClick={() => remove(item)} />
                    </td>
                  </tr>
                ))}</tbody>
              </table>}
        </Panel>
      ) : !loaded ? (
        reading ? <Panel title={language === "en" ? "Reading file" : "Leyendo el archivo"}><Skeleton /></Panel> : (
          <button type="button" className={`dropzone ${dragging ? 'is-over' : ''}`} onClick={() => fileInput.current?.click()}
            onDragOver={e => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)}
            onDrop={e => { e.preventDefault(); setDragging(false); handleFile(e.dataTransfer.files[0]); }}>
            <FileSpreadsheet size={36} aria-hidden />
            <b>{language === "en" ? "Select or drag a file" : "Seleccioná o arrastrá un archivo"}</b>
            <span>{language === "en" ? "CSV, XLSX or XLS, up to 20 MB" : "CSV, XLSX o XLS, hasta 20 MB"}</span>
          </button>
        )
      ) : (
        <>
          <div className="file-bar">
            <FileSpreadsheet size={22} aria-hidden />
            <b>{fileName}</b>
            {sheets.length > 1 && !saved && (
              <Select label={language === "en" ? "Sheet" : "Hoja"} value={sheet} onChange={e => changeSheet(e.target.value)}>
                {sheets.map(s => <option key={s}>{s}</option>)}
              </Select>
            )}
            <Button compact variant="tertiary" icon={Trash2} onClick={reset}>{language === "en" ? "Remove" : "Quitar"}</Button>
          </div>

          {saved && (
            <div className="alert alert-warning">
              <span>{language === "en" ? `Analysis restored from history.${partial ? ` Indicators refer to the full file, but the table and CSV contain only the ${rows.length} saved sample rows.` : ""}` : `Análisis recuperado del historial.${partial ? ` Los indicadores son del archivo completo, pero la tabla y el CSV solo tienen las ${rows.length} filas de muestra guardadas.` : ""}`}</span>
            </div>
          )}

          <Stats items={[
            { label: 'Filas', value: summary.rowCount.toLocaleString(language === 'en' ? 'en-US' : 'es-AR') },
            { label: 'Columnas', value: summary.columnCount },
            { label: 'Valores faltantes', value: summary.missingTotal.toLocaleString(language === 'en' ? 'en-US' : 'es-AR') },
            { label: 'Duplicados exactos', value: summary.duplicateCount.toLocaleString(language === 'en' ? 'en-US' : 'es-AR') }
          ]} />

          <div className="toolbar">
            <Tabs label={language === 'en' ? 'Analysis sections' : 'Secciones del análisis'} tabs={TABS} value={tab} onChange={setTab} />
            <div className="row">
              <Button compact icon={Download} disabled={!rows.length} onClick={exportCSV}>{partial ? (language === 'en' ? 'CSV (sample)' : 'CSV (muestra)') : 'CSV'}</Button>
              <Button compact icon={Download} disabled={!rows.length}
                onClick={() => downloadFile(buildReport(fileName, analysis, summary), 'informe_aura.txt', 'text/plain;charset=utf-8')}>{language === 'en' ? 'Report' : 'Informe'}</Button>
            </div>
          </div>

          {tab === 'Vista previa' && (
            <Panel flush title={language === "en" ? "Data explorer" : "Explorador de datos"} description={language === 'en' ? `Showing ${Math.min(filtered.length, 200)} of ${rows.length} records` : `Mostrando ${Math.min(filtered.length, 200)} de ${rows.length} registros`}
              actions={<TextInput label={language === "en" ? "Search data" : "Buscar en los datos"} type="search" value={search} onChange={e => setSearch(e.target.value)} />}>
              <div className="scroll-x data-grid" tabIndex={0} role="region" aria-label={language === "en" ? "Data table" : "Tabla de datos"}>
                <table className="table">
                  <thead><tr><th>{language === "en" ? "Row" : "Fila"}</th>{columns.map(c => <th key={c}>{c}</th>)}</tr></thead>
                  <tbody>{filtered.slice(0, 200).map((row, i) => (
                    <tr key={`${getOriginalRowNumber(row, i)}-${i}`}>
                      <td className="num muted">{getOriginalRowNumber(row, rows.indexOf(row))}</td>
                      {columns.map(c => <td key={c}>{String(row[c] ?? '') || <span className="muted">{language === "en" ? "Empty" : "Vacío"}</span>}</td>)}
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            </Panel>
          )}
          {tab === 'Calidad' && <Quality summary={summary} />}
          {tab === 'Estadísticas' && <Statistics summary={summary} />}
          {tab === 'Análisis IA' && (
            <Panel title={language === "en" ? "Gemini-assisted analysis" : "Análisis asistido por Gemini"}>
              <label className="consent">
                <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />
                <span>{language === 'en' ? 'I understand that running this analysis will send Google Gemini a sample of up to 100 rows and column profiles to generate the result. I will not include sensitive personal data or information I am not authorized to process. The full file is processed in this browser; the sample is saved to my history only if I choose to save the analysis.' : 'Entiendo que, al ejecutar el análisis, se enviará a Google Gemini una muestra de hasta 100 filas y los perfiles de columnas para generar el resultado. No incluiré datos personales sensibles ni información que no tenga autorización para procesar. El archivo completo se procesa en este navegador; la muestra se guarda en mi historial únicamente si elijo guardar el análisis.'}</span>
              </label>
              <Button variant="primary" icon={Sparkles} onClick={runAnalysis} disabled={!consent || !rows.length} loading={analyzing}>
                {analyzing ? (language === 'en' ? 'Analyzing' : 'Analizando') : (language === 'en' ? 'Run analysis' : 'Ejecutar análisis')}
              </Button>
              {analyzing ? <Skeleton rows={5} /> : analysis ? <AiReport analysis={analysis} />
                : <p className="muted">{language === "en" ? "There is no AI analysis for this file yet." : "Todavía no hay un análisis de IA para este archivo."}</p>}
            </Panel>
          )}

          {!saved && rows.length > 0 && (
            <Panel title={language === "en" ? "Save to history" : "Guardar en el historial"} description={language === "en" ? "Indicators, results, and a sample of up to 100 rows are saved." : "Se guardan los indicadores, el resultado y una muestra de hasta 100 filas."}>
              <div className="save-row">
                <TextInput label={language === "en" ? "Analysis name" : "Nombre del análisis"} value={name} onChange={e => setName(e.target.value)} />
                <Button icon={Save} onClick={save} loading={saving}>{language === 'en' ? 'Save' : 'Guardar'}</Button>
              </div>
            </Panel>
          )}
        </>
      )}
    </>
  );
}
