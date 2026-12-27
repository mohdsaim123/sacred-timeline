import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Plus, Sparkles, Trash2, Upload, X } from 'lucide-react';
import {
  LIFE_CATEGORIES,
  LifeCategory,
  LifeRecord,
  StartingPointConfig,
} from '../core/types';
import { createId } from '../core/timelineMath';
import { parseLifeRecordsFromCsv, parseLifeRecordsFromJson } from '../core/importers';
import { parseLifeTextWithAI } from '../services/aiClient';

interface LifeArchiveDrawerProps {
  records: LifeRecord[];
  startingPoint: StartingPointConfig;
  onSaveMedia: (file: File) => Promise<string>;
  onAddRecords: (newRecords: LifeRecord[]) => void;
  onDeleteRecord: (id: string) => void;
  onUpdateStartingPoint: (next: StartingPointConfig) => void;
  onClose: () => void;
}

export const LifeArchiveDrawer: React.FC<LifeArchiveDrawerProps> = ({
  records,
  startingPoint,
  onSaveMedia,
  onAddRecords,
  onDeleteRecord,
  onUpdateStartingPoint,
  onClose,
}) => {
  const [tab, setTab] = useState<'browse' | 'add' | 'smart' | 'bulk'>('browse');
  const [filterCat, setFilterCat] = useState<string>('All');

  // Structured Form
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<LifeCategory>('Achievements & Awards');
  const [organization, setOrganization] = useState('');
  const [startDate, setStartDate] = useState('2025-01-01');
  const [endDate, setEndDate] = useState('');
  const [description, setDescription] = useState('');
  const [impact, setImpact] = useState('');
  const [link, setLink] = useState('');
  const [mediaKey, setMediaKey] = useState<string | undefined>(undefined);
  const [mediaLabel, setMediaLabel] = useState('');

  // Smart Paste (Gemini)
  const [pasteText, setPasteText] = useState('');
  const [smartLoading, setSmartLoading] = useState(false);
  const [smartPreview, setSmartPreview] = useState<Omit<LifeRecord, 'id'>[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const sortedRecords = useMemo(() => {
    return [...records]
      .filter((r) => filterCat === 'All' || r.category === filterCat)
      .sort((a, b) => b.startDate.localeCompare(a.startDate));
  }, [records, filterCat]);

  const handleStructuredSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg('Please enter a title for this life record.');
      return;
    }
    setErrorMsg(null);
    onAddRecords([
      {
        id: createId('life'),
        title: title.trim(),
        category,
        organization: organization.trim() || 'Independent',
        startDate,
        endDate: endDate || undefined,
        description: description.trim(),
        impact: impact.trim() || undefined,
        link: link.trim() || undefined,
        mediaKey,
      },
    ]);
    setTitle('');
    setOrganization('');
    setEndDate('');
    setDescription('');
    setImpact('');
    setLink('');
    setMediaKey(undefined);
    setMediaLabel('');
    setNotice('Life record added to your archive.');
    setTab('browse');
  };

  const handleCertificateUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const key = await onSaveMedia(file);
      setMediaKey(key);
      setMediaLabel(file.name);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to attach file.');
    }
    e.target.value = '';
  };

  const handleSmartParse = async () => {
    if (pasteText.trim().length < 10) {
      setErrorMsg('Paste a resume, LinkedIn profile summary, or short bio first.');
      return;
    }
    setErrorMsg(null);
    setSmartLoading(true);
    try {
      const parsed = await parseLifeTextWithAI(pasteText);
      setSmartPreview(parsed);
      setNotice(`Found ${parsed.length} structured record${parsed.length === 1 ? '' : 's'}. Review and import below.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'AI could not parse this text. Check AI Settings.');
    } finally {
      setSmartLoading(false);
    }
  };

  const handleCommitSmart = () => {
    if (!smartPreview.length) return;
    onAddRecords(smartPreview.map((r) => ({ ...r, id: createId('life') })));
    setNotice(`Imported ${smartPreview.length} record(s) into your Life Archive.`);
    setSmartPreview([]);
    setPasteText('');
    setTab('browse');
  };

  const handleBulkFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      const text = await file.text();
      let imported: LifeRecord[] = [];
      if (file.name.toLowerCase().endsWith('.json')) {
        imported = parseLifeRecordsFromJson(text);
      } else {
        imported = parseLifeRecordsFromCsv(text);
      }
      if (imported.length === 0) {
        setErrorMsg('No valid records found in that file.');
      } else {
        onAddRecords(imported);
        setNotice(`Imported ${imported.length} record(s) from ${file.name}.`);
        setTab('browse');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not parse file.');
    }
    e.target.value = '';
  };

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="My Life Archive"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/75 flex justify-end"
      onClick={onClose}
    >
      <motion.div
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl h-full bg-[#130f0c] border-l border-[#d96226]/30 flex flex-col"
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-white/[0.08] flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#f4f1ea]">My Life Archive</h2>
            <p className="text-xs text-[#9a948a] mt-0.5">
              {records.length} recorded milestones feeding your Starting Point and AI roadmap context.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Life Archive"
            className="p-2 rounded-lg text-[#9a948a] hover:text-[#f4f1ea] hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Starting Point Setting Strip */}
        <div className="px-6 py-3.5 bg-[#151419] border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-[#c7c1b6]">
            Starting Point anchor:{' '}
            <span className="font-medium text-[#f4f1ea]">{startingPoint.label}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onUpdateStartingPoint({ ...startingPoint, mode: 'auto' })}
              className={`px-2.5 py-1 rounded text-xs cursor-pointer ${
                startingPoint.mode === 'auto'
                  ? 'bg-[#e5a93c] text-[#0b0b0d] font-semibold'
                  : 'bg-[#1f1e25] text-[#9a948a] hover:text-[#f4f1ea]'
              }`}
            >
              Auto (latest record)
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateStartingPoint({
                  ...startingPoint,
                  mode: 'manual',
                  manualDate: startingPoint.manualDate || new Date().toISOString().slice(0, 10),
                })
              }
              className={`px-2.5 py-1 rounded text-xs cursor-pointer ${
                startingPoint.mode === 'manual'
                  ? 'bg-[#e5a93c] text-[#0b0b0d] font-semibold'
                  : 'bg-[#1f1e25] text-[#9a948a] hover:text-[#f4f1ea]'
              }`}
            >
              Manual Date
            </button>
            {startingPoint.mode === 'manual' && (
              <input
                type="date"
                value={startingPoint.manualDate || ''}
                onChange={(e) => onUpdateStartingPoint({ ...startingPoint, manualDate: e.target.value })}
                className="px-2 py-1 rounded bg-[#1f1e25] border border-white/[0.1] text-xs font-mono tabular-nums text-[#f4f1ea]"
              />
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="px-6 py-3 border-b border-white/[0.08] flex items-center gap-1.5 overflow-x-auto">
          {[
            { id: 'browse', label: `Archive (${records.length})` },
            { id: 'add', label: 'Add Record' },
            { id: 'smart', label: 'Smart Paste (AI)' },
            { id: 'bulk', label: 'CSV / JSON Import' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id as typeof tab);
                setErrorMsg(null);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                tab === item.id ? 'bg-[#2a2730] text-[#f4f1ea]' : 'text-[#9a948a] hover:text-[#f4f1ea]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {notice && (
            <div className="px-4 py-2.5 rounded-lg bg-[#1d1a12] border border-[#e5a93c]/40 text-xs text-[#f2c15a]">
              {notice}
            </div>
          )}
          {errorMsg && (
            <div className="px-4 py-2.5 rounded-lg bg-[#261614] border border-[#d97757]/50 text-xs text-[#f0b4a2]">
              {errorMsg}
            </div>
          )}

          {tab === 'browse' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <select
                  aria-label="Filter archive by category"
                  value={filterCat}
                  onChange={(e) => setFilterCat(e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-[#17161b] border border-white/[0.1] text-xs text-[#f4f1ea]"
                >
                  <option value="All">All Categories ({records.length})</option>
                  {LIFE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c} ({records.filter((r) => r.category === c).length})
                    </option>
                  ))}
                </select>
              </div>

              {sortedRecords.length === 0 ? (
                <div className="py-16 text-center text-sm text-[#8f897e]">
                  No records match this view yet. Add one manually, paste your LinkedIn bio, or import CSV/JSON.
                </div>
              ) : (
                <div className="divide-y divide-white/[0.07]">
                  {sortedRecords.map((rec) => (
                    <article key={rec.id} className="py-4 flex items-start justify-between gap-4">
                      <div className="space-y-1 min-w-0">
                        <div className="text-[11px] font-mono tabular-nums text-[#9a948a]">
                          {rec.startDate}
                          {rec.endDate ? ` – ${rec.endDate}` : ''}
                          <span aria-hidden="true"> · </span>
                          {rec.category}
                        </div>
                        <h3 className="text-sm font-semibold text-[#f4f1ea]">{rec.title}</h3>
                        <div className="text-xs text-[#e5a93c]">{rec.organization}</div>
                        {rec.description && (
                          <p className="text-xs text-[#c7c1b6] leading-relaxed">{rec.description}</p>
                        )}
                        {rec.impact && (
                          <div className="text-[11px] text-[#9a948a]">Impact: {rec.impact}</div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteRecord(rec.id)}
                        aria-label={`Delete life record: ${rec.title}`}
                        className="p-2 text-[#6e685f] hover:text-[#d97757] transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'add' && (
            <form onSubmit={handleStructuredSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs text-[#9a948a] mb-1">Title *</label>
                  <input
                    required
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Won National Robotics Challenge"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#17161b] border border-white/[0.1] text-sm text-[#f4f1ea]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9a948a] mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as LifeCategory)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#17161b] border border-white/[0.1] text-sm text-[#f4f1ea]"
                  >
                    {LIFE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#9a948a] mb-1">Organization / Institution</label>
                  <input
                    type="text"
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    placeholder="University, company, or self"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#17161b] border border-white/[0.1] text-sm text-[#f4f1ea]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9a948a] mb-1">Start Date</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#17161b] border border-white/[0.1] text-sm font-mono tabular-nums text-[#f4f1ea]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9a948a] mb-1">End Date (Optional)</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#17161b] border border-white/[0.1] text-sm font-mono tabular-nums text-[#f4f1ea]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-[#9a948a] mb-1">Description</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#17161b] border border-white/[0.1] text-sm text-[#f4f1ea]"
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#9a948a] mb-1">Impact / Metrics</label>
                  <input
                    type="text"
                    value={impact}
                    onChange={(e) => setImpact(e.target.value)}
                    placeholder="e.g. 240 attendees, 1st of 80 teams"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#17161b] border border-white/[0.1] text-sm text-[#f4f1ea]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9a948a] mb-1">Verification / Link</label>
                  <input
                    type="url"
                    value={link}
                    onChange={(e) => setLink(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#17161b] border border-white/[0.1] text-sm text-[#f4f1ea]"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between pt-2">
                <label className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs bg-[#18171c] border border-white/[0.1] text-[#c7c1b6] hover:text-[#f4f1ea] cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#e5a93c]" />
                  {mediaLabel ? `Attached: ${mediaLabel}` : 'Attach Certificate / Photo'}
                  <input type="file" accept="image/*" onChange={handleCertificateUpload} className="sr-only" />
                </label>
                <button
                  type="submit"
                  className="flex items-center gap-1.5 px-5 py-2.5 rounded-lg text-xs font-semibold bg-[#e5a93c] text-[#0b0b0d] hover:bg-[#f2c15a] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Save Record
                </button>
              </div>
            </form>
          )}

          {tab === 'smart' && (
            <div className="space-y-4">
              <p className="text-xs text-[#b5afa4] leading-relaxed">
                Paste your resume, LinkedIn profile copy, or bio below. Your configured AI provider automatically extracts dated roles, education, certifications, awards, events, and projects into structured archive records.
              </p>
              <textarea
                rows={8}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder="Paste your LinkedIn profile text, CV, or biography here..."
                className="w-full px-4 py-3 rounded-xl bg-[#17161b] border border-white/[0.1] text-sm text-[#f4f1ea] placeholder:text-[#66615a] focus:outline-none focus:border-[#e5a93c]"
              />
              <button
                type="button"
                onClick={handleSmartParse}
                disabled={smartLoading}
                className="flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold bg-[#e5a93c] text-[#0b0b0d] hover:bg-[#f2c15a] cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {smartLoading ? 'Extracting Life Records…' : 'Parse with AI'}
              </button>

              {smartPreview.length > 0 && (
                <div className="pt-4 border-t border-white/[0.08] space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-semibold text-[#f4f1ea]">
                      Parsed Preview ({smartPreview.length})
                    </h4>
                    <button
                      type="button"
                      onClick={handleCommitSmart}
                      className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-[#e5a93c] text-[#0b0b0d] hover:bg-[#f2c15a] cursor-pointer"
                    >
                      Import All Records
                    </button>
                  </div>
                  <div className="space-y-2">
                    {smartPreview.map((r, i) => (
                      <div key={i} className="p-3.5 rounded-lg bg-[#16151a] border border-white/[0.08]">
                        <div className="text-[11px] font-mono tabular-nums text-[#9a948a]">
                          {r.startDate} · {r.category}
                        </div>
                        <div className="text-sm font-semibold text-[#f4f1ea]">{r.title}</div>
                        <div className="text-xs text-[#e5a93c]">{r.organization}</div>
                        <p className="text-xs text-[#c7c1b6] mt-1">{r.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'bulk' && (
            <div className="space-y-4">
              <p className="text-xs text-[#b5afa4] leading-relaxed">
                Upload a Sacred Timeline JSON backup or a LinkedIn data export CSV (<code className="font-mono text-[#e5a93c]">Positions.csv</code>, <code className="font-mono text-[#e5a93c]">Education.csv</code>, <code className="font-mono text-[#e5a93c]">Certifications.csv</code>, <code className="font-mono text-[#e5a93c]">Honors.csv</code>).
              </p>
              <label className="flex flex-col items-center justify-center gap-2 py-12 px-6 border border-dashed border-white/20 rounded-xl bg-[#16151a] hover:border-[#e5a93c] transition-colors cursor-pointer">
                <Upload className="w-6 h-6 text-[#e5a93c]" />
                <span className="text-sm font-medium text-[#f4f1ea]">Choose CSV or JSON File</span>
                <span className="text-xs text-[#8f897e]">Parsed instantly on your desktop</span>
                <input type="file" accept=".csv,.json" onChange={handleBulkFileUpload} className="sr-only" />
              </label>
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};
