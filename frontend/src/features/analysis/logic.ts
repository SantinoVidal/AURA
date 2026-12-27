import type * as XLSXTypes from 'xlsx';

export type DataRow = Record<string, unknown>;

export const ROW_NUMBER_FIELD = '__aura_row_number';

export type ColumnProfile = {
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

export type Finding = {
  title: string;
  description: string;
  evidence: string;
  importance: string;
};

export type Recommendation = {
  title: string;
  description: string;
  priority: string;
};

export type AnalysisResult = {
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

export type ValidationFinding = {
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


export function parseCSV(text: string): DataRow[] {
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

export function parseWorksheet(sheet: XLSXTypes.WorkSheet, xlsx: typeof import('xlsx')): DataRow[] {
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

export function profileData(rows: DataRow[]): ColumnProfile[] {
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

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('es-AR', {
    maximumFractionDigits: 2
  }).format(value);
}

export function downloadFile(content: string, fileName: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = fileName;
  link.click();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function priorityLabel(value: unknown): string {
  if (value === 'high') return 'Alta';
  if (value === 'medium') return 'Media';
  return 'Baja';
}

export function safeArray(value: unknown): any[] {
  return Array.isArray(value) ? value : [];
}

export function isMissing(value: unknown): boolean {
  return value === null || value === undefined || String(value).trim() === '';
}

export function getOriginalRowNumber(row: DataRow, index: number): number {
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

// VALIDACIONES AUTOMÁTICAS SOBRE LOS DATOS ORIGINALES
export function validateData(rows: DataRow[], columns: string[], profiles: ColumnProfile[]): ValidationFinding[] {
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
}

export type Summary = {
  rowCount: number; columnCount: number; missingTotal: number; duplicateCount: number;
  profiles: ColumnProfile[]; validationFindings: ValidationFinding[];
};

export function buildReport(fileName: string, analysis: AnalysisResult | null, summary: Summary): string {
  const { rowCount, columnCount, missingTotal, duplicateCount, profiles, validationFindings } = summary;
  const findings = safeArray(analysis?.key_findings);
  const recommendations = safeArray(analysis?.recommendations);

    const report = [
      'INFORME DE ANÁLISIS DE DATOS - AURA',
      `Archivo: ${fileName}`,
      `Fecha: ${new Date().toLocaleString('es-AR')}`,
      '',
      'RESUMEN DE LOS DATOS',
      `Filas: ${rowCount}`,
      `Columnas: ${columnCount}`,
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
  return report;
}
