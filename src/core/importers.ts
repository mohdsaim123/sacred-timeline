import { LIFE_CATEGORIES, LifeCategory, LifeRecord } from './types';
import { createId } from './timelineMath';

function normalizeCategory(raw: string): LifeCategory {
  const lower = (raw || '').toLowerCase();
  if (/award|achievement|honor|prize|win/.test(lower)) return 'Achievements & Awards';
  if (/event|host|organiz|conference|summit|meetup/.test(lower)) return 'Events Hosted / Organized';
  if (/cert|license|credential/.test(lower)) return 'Certifications & Licenses';
  if (/edu|school|university|degree|academic|college|b\.s|m\.s|ph\.d/.test(lower)) return 'Academic Records & Education';
  if (/work|job|intern|position|experience|engineer|designer|manager/.test(lower)) return 'Work Experience & Internships';
  if (/project|pub|paper|book|article|research|patent/.test(lower)) return 'Projects & Publications';
  if (/skill|proficienc|language|tool/.test(lower)) return 'Skills';
  if (/volunteer|community|charity|nonprofit/.test(lower)) return 'Volunteering';
  const exact = LIFE_CATEGORIES.find((c) => c.toLowerCase() === lower);
  return exact || 'Custom Personal Milestones';
}

function normalizeDate(raw: string | undefined): string {
  if (!raw) return new Date().toISOString().slice(0, 10);
  const cleaned = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) return cleaned;
  if (/^\d{4}-\d{2}$/.test(cleaned)) return `${cleaned}-01`;
  if (/^\d{4}$/.test(cleaned)) return `${cleaned}-01-01`;
  const parsed = Date.parse(cleaned);
  if (!Number.isNaN(parsed)) {
    return new Date(parsed).toISOString().slice(0, 10);
  }
  return new Date().toISOString().slice(0, 10);
}

/**
 * Simple RFC-4180 compliant CSV parser handling quoted fields and commas.
 */
export function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    const next = csvText[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && next === '\n') i++;
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);
  return rows;
}

/**
 * Parses standard Sacred Timeline CSV exports or LinkedIn CSV exports
 * (Positions.csv, Education.csv, Certifications.csv, Projects.csv, Honors.csv, Volunteering.csv).
 */
export function parseLifeRecordsFromCsv(csvText: string, hintCategory?: LifeCategory): LifeRecord[] {
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) return [];

  const headers = rows[0].map((h) => h.toLowerCase().trim());
  const col = (...names: string[]) => {
    for (const name of names) {
      const idx = headers.findIndex((h) => h === name || h.includes(name));
      if (idx !== -1) return idx;
    }
    return -1;
  };

  const titleIdx = col('title', 'degree', 'name', 'role', 'position');
  const orgIdx = col('organization', 'company name', 'school name', 'authority', 'company', 'institution', 'issuer');
  const catIdx = col('category', 'type');
  const startIdx = col('startdate', 'started on', 'start date', 'date', 'issued on');
  const endIdx = col('enddate', 'finished on', 'end date');
  const descIdx = col('description', 'notes', 'summary');
  const impactIdx = col('impact', 'metrics', 'activities');
  const linkIdx = col('link', 'url');

  const inferredCategory: LifeCategory =
    hintCategory ||
    (headers.includes('school name')
      ? 'Academic Records & Education'
      : headers.includes('company name')
      ? 'Work Experience & Internships'
      : headers.includes('authority')
      ? 'Certifications & Licenses'
      : 'Custom Personal Milestones');

  return rows.slice(1).map((cells) => {
    const title = (titleIdx >= 0 ? cells[titleIdx] : cells[0]) || 'Untitled Milestone';
    const organization = (orgIdx >= 0 ? cells[orgIdx] : '') || 'Independent';
    const category = catIdx >= 0 && cells[catIdx] ? normalizeCategory(cells[catIdx]) : inferredCategory;
    const startDate = normalizeDate(startIdx >= 0 ? cells[startIdx] : undefined);
    const endDateRaw = endIdx >= 0 ? cells[endIdx] : '';
    const endDate = endDateRaw ? normalizeDate(endDateRaw) : undefined;
    const description = (descIdx >= 0 ? cells[descIdx] : '') || '';
    const impact = (impactIdx >= 0 ? cells[impactIdx] : '') || undefined;
    const link = (linkIdx >= 0 ? cells[linkIdx] : '') || undefined;

    return {
      id: createId('life'),
      title,
      category,
      organization,
      startDate,
      endDate,
      description,
      impact,
      link,
    };
  });
}

export function parseLifeRecordsFromJson(jsonText: string): LifeRecord[] {
  const parsed = JSON.parse(jsonText);
  const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.lifeRecords) ? parsed.lifeRecords : [];
  return arr
    .filter((item: any) => item && typeof item.title === 'string')
    .map((item: any) => ({
      id: item.id || createId('life'),
      title: item.title.trim(),
      category: normalizeCategory(item.category || ''),
      organization: String(item.organization || 'Independent'),
      startDate: normalizeDate(item.startDate || item.date),
      endDate: item.endDate ? normalizeDate(item.endDate) : undefined,
      description: String(item.description || ''),
      impact: item.impact ? String(item.impact) : undefined,
      link: item.link ? String(item.link) : undefined,
      mediaKey: item.mediaKey ? String(item.mediaKey) : undefined,
    }));
}
