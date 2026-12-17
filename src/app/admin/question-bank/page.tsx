'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  Plus, Search, Pencil, Trash2, Upload, X, Check, ChevronDown,
  BookOpen, Filter, Loader2, AlertCircle, FileSpreadsheet
} from 'lucide-react';
import importedQuestions, { getImportedQuestions } from '@/lib/imported_questions';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAppStore } from '@/lib/store';
// ─── Types ────────────────────────────────────────────────────────────────────
interface QBQuestion {
  id: string;
  subject: string;
  chapter: string;
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard';
  question_text: string;
  question_image_url?: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  option_e: string;
  correct_option: 'A' | 'B' | 'C' | 'D' | 'E';
  explanation?: string;
  source_reference?: string;
  is_active: boolean;
  created_at: string;
}

const SUBJECTS = ['Biology','Chemistry','Physics','Mathematics','Logical Reasoning','Reading & Acquired Knowledge'];
const DIFFICULTIES: ('easy' | 'medium' | 'hard')[] = ['easy', 'medium', 'hard'];

function normalizeSubject(raw: string = ''): string {
  const s = raw.toLowerCase().trim();
  if (s.includes('chem')) return 'Chemistry';
  if (s.includes('bio') || s.includes('anat') || s.includes('physio') || s.includes('cell') || s.includes('gene')) return 'Biology';
  if (s.includes('physic')) return 'Physics';
  if (s.includes('math')) return 'Mathematics';
  if (s.includes('logic') || s.includes('reason') || s.includes('critical')) return 'Logical Reasoning';
  if (s.includes('read') || s.includes('knowledge') || s.includes('general') || s.includes('culture')) return 'Reading & Acquired Knowledge';
  const match = SUBJECTS.find(sub => sub.toLowerCase() === s);
  return match || raw;
}

// 5 Biology topics and their chapters (used for dropdown filtering)
const BIOLOGY_STRUCTURE: Record<string, string[]> = {
  'Genetics, Heredity & Molecular Biology': [
    'DNA, Chromosomes & Genome Organisation',
    'DNA Replication, Genetic Code & Protein Synthesis',
    'Mendelian Genetics & Probability',
    'Classical & Human Genetics',
    'Cell Cycle, Mitosis & Meiosis',
    'Reproduction & Life Cycles',
  ],
  'Biochemistry, Biological Molecules & Bioenergetics': [
    'Water, Weak Interactions & Chemical Basis of Life',
    'Carbohydrates, Lipids, Proteins & Nucleic Acids',
    'Enzymes',
    'ATP, Cellular Respiration & Fermentation',
    'Photosynthesis',
  ],
  'Cell Biology': [
    'Cell Theory, Cell Types & Cell Size',
    'Organelles & Cellular Structures',
    'Cell Membrane & Transport',
    'Viruses',
  ],
  'Human Anatomy, Physiology & Homeostasis': [
    'Animal Tissues & Homeostasis',
    'Digestive System & Nutrition',
    'Respiratory System & Gas Exchange',
    'Circulatory System',
    'Excretion, Kidney & Osmoregulation',
    'Nervous & Endocrine Coordination',
    'Musculoskeletal System',
    'Human Reproduction',
    'Immunity',
  ],
  'Evolution, Variation & Biotechnology': [
    'Mutation, Variation & Selection',
    'Evolutionary Theory & Genetic Basis of Evolution',
    'Recombinant DNA & Biotechnology',
  ],
};
const BIOLOGY_TOPICS = Object.keys(BIOLOGY_STRUCTURE);
const EMPTY_FORM = {
  subject: 'Biology', chapter: '', topic: '', difficulty: 'medium' as 'easy'|'medium'|'hard',
  question_text: '', option_a: '', option_b: '', option_c: '', option_d: '', option_e: '',
  correct_option: 'A' as 'A'|'B'|'C'|'D'|'E', explanation: '', source_reference: '', is_active: true,
};

const DIFF_COLOR: Record<string, string> = { easy: '#10B981', medium: '#F59E0B', hard: '#EF4444' };
const DIFF_BG:    Record<string, string> = { easy: '#F0FFF4', medium: '#FFFBEB', hard: '#FEF2F2' };

export default function AdminQuestionBankPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [questions, setQuestions]   = useState<QBQuestion[]>([]);
  const [total, setTotal]           = useState(0);
  const [loading, setLoading]       = useState(true);
  const [saving, setSaving]         = useState(false);
  const [syncing, setSyncing]       = useState(false);
  const [showModal, setShowModal]   = useState(false);
  const [editId, setEditId]         = useState<string | null>(null);
  const [form, setForm]             = useState({ ...EMPTY_FORM });
  const [formError, setFormError]   = useState('');
  const [deleteId, setDeleteId]     = useState<string | null>(null);
  const [toast, setToast]           = useState('');

  // Filters
  const [searchQ, setSearchQ]         = useState('');
  const [filterSubject, setFilterSubject] = useState('');
  const [filterTopic, setFilterTopic] = useState('');
  const [filterDiff, setFilterDiff]   = useState('');
  const [page, setPage]               = useState(0);
  const PAGE_SIZE = 20;

  // Initialize filters from URL query params
  useEffect(() => {
    const subj = searchParams.get('subject') || '';
    const top = searchParams.get('topic') || '';
    const diff = searchParams.get('difficulty') || '';
    const q = searchParams.get('search') || '';
    const p = parseInt(searchParams.get('page') || '0', 10);
    setFilterSubject(subj);
    setFilterTopic(top);
    setFilterDiff(diff);
    setSearchQ(q);
    setPage(isNaN(p) ? 0 : p);
  }, []);

  // Sync filter state to URL
  useEffect(() => {
    const params = new URLSearchParams();
    if (filterSubject) params.set('subject', filterSubject);
    if (filterTopic) params.set('topic', filterTopic);
    if (filterDiff) params.set('difficulty', filterDiff);
    if (searchQ) params.set('search', searchQ);
    if (page) params.set('page', String(page));
    const query = params.toString();
    router.replace('/admin/question-bank' + (query ? `?${query}` : ''));
  }, [filterSubject, filterTopic, filterDiff, searchQ, page]);


  // Smart Paste
  const [smartPasteText, setSmartPasteText] = useState('');

  // CSV/bulk import
  const [importing, setImporting] = useState(false);
  const [importLog, setImportLog] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const supabase = createClient();

  const { staffQuestions } = useAppStore();
  const [filterSource, setFilterSource] = useState<'all' | 'staff' | 'syllabus'>('all');

  // ── Fetch ──────────────────────────────────────────────────────────────────
  const fetchQuestions = useCallback(async () => {
    setLoading(true);
    let allPool: QBQuestion[] = [];

    // 1. Fetch ALL rows from Supabase qb_questions (paginated beyond 1000-row REST cap)
    try {
      let from = 0;
      const PAGE = 1000;
      while (true) {
        const { data, error } = await supabase
          .from('qb_questions')
          .select('*')
          .order('created_at', { ascending: false })
          .range(from, from + PAGE - 1);
        if (error || !data || data.length === 0) break;
        allPool.push(...(data as QBQuestion[]));
        if (data.length < PAGE) break;
        from += PAGE;
      }
      if (allPool.length > 0) {
        try {
          localStorage.setItem('ahsora_local_qb_questions', JSON.stringify(allPool));
        } catch (e) {}
      }
    } catch (e) {}

    // 2. Fallback to LocalStorage cache only if Supabase returned nothing
    if (allPool.length === 0) {
      try {
        const cached = localStorage.getItem('ahsora_local_qb_questions');
        if (cached) {
          allPool = JSON.parse(cached);
        }
      } catch (e) {}
    }

    // Deduplicate in-memory by normalized question_text so UI always matches unique DB records 1:1
    const seenTexts = new Set<string>();
    allPool = allPool.filter((q) => {
      const key = (q.question_text || '').trim().toLowerCase();
      if (!key) return false;
      if (seenTexts.has(key)) return false;
      seenTexts.add(key);
      return true;
    });

    // 4. Always prepend newly approved staff questions so they are instantly visible at the very top of page 1
    const publishedStaff = (staffQuestions || []).filter((sq) => sq.status === 'published');
    publishedStaff.forEach((sq) => {
      const alreadyPresent = allPool.some(
        (p) => p.id === sq.id || (p.question_text && p.question_text.trim() === sq.question_text.trim())
      );
      if (!alreadyPresent) {
        allPool.unshift({
          id: sq.id,
          subject: sq.subject,
          chapter: sq.chapter || '',
          topic: sq.topic || '',
          difficulty: sq.difficulty,
          question_text: sq.question_text,
          option_a: sq.option_a || '',
          option_b: sq.option_b || '',
          option_c: sq.option_c || '',
          option_d: sq.option_d || '',
          option_e: sq.option_e || '',
          correct_option: sq.correct_option,
          explanation: sq.explanation || '',
          source_reference: `Staff: ${sq.author || 'Faculty'}`,
          is_active: true,
          created_at: sq.createdAt || new Date().toISOString(),
        });
      }
    });

    // Apply Filters (Source, Subject, Chapter, Difficulty, Search)
    let filtered = allPool;
    if (filterSource === 'staff') {
      filtered = filtered.filter((q) => q.source_reference && q.source_reference.startsWith('Staff:'));
    } else if (filterSource === 'syllabus') {
      filtered = filtered.filter((q) => !q.source_reference || !q.source_reference.startsWith('Staff:'));
    }

    if (filterSubject) {
      filtered = filtered.filter(q => q.subject && (q.subject.toLowerCase() === filterSubject.toLowerCase() || normalizeSubject(q.subject).toLowerCase() === filterSubject.toLowerCase()));
    }
    if (filterTopic) {
      filtered = filtered.filter(q => q.topic && q.topic.toLowerCase() === filterTopic.toLowerCase());
    }
    if (filterDiff) {
      filtered = filtered.filter(q => q.difficulty === filterDiff);
    }
    if (searchQ) {
      const sq = searchQ.toLowerCase();
      filtered = filtered.filter(q =>
        (q.question_text && q.question_text.toLowerCase().includes(sq)) ||
        (q.chapter && q.chapter.toLowerCase().includes(sq)) ||
        (q.topic && q.topic.toLowerCase().includes(sq)) ||
        (q.source_reference && q.source_reference.toLowerCase().includes(sq))
      );
    }

    const start = page * PAGE_SIZE;
    setQuestions(filtered.slice(start, start + PAGE_SIZE));
    setTotal(filtered.length);
    setLoading(false);
  }, [filterSource, filterSubject, filterTopic, filterDiff, searchQ, page, supabase, staffQuestions]);

  const handleSyncDocxBank = async () => {
    setSyncing(true);
    try {
      localStorage.setItem('ahsora_qb_docx_synced', 'true');
    } catch (e) {}

    // Deduplicate importedQuestions internally first
    const uniqueImportedMap = new Map<string, QBQuestion>();
    for (const q of (importedQuestions as unknown as QBQuestion[])) {
      const key = (q.question_text || '').trim().toLowerCase();
      if (key && !uniqueImportedMap.has(key)) {
        uniqueImportedMap.set(key, q);
      }
    }
    const uniqueImported = Array.from(uniqueImportedMap.values());

    // Fetch existing question texts from Supabase qb_questions to prevent duplicate inserts
    let dbSuccessCount = 0;
    let dbError = '';
    const existingKeys = new Set<string>();
    try {
      let from = 0;
      const PAGE = 1000;
      while (true) {
        const { data, error } = await supabase
          .from('qb_questions')
          .select('question_text')
          .range(from, from + PAGE - 1);
        if (error) {
          dbError = error.message;
          break;
        }
        if (!data || data.length === 0) break;
        for (const row of data) {
          if (row.question_text) existingKeys.add(row.question_text.trim().toLowerCase());
        }
        if (data.length < PAGE) break;
        from += PAGE;
      }

      const missingQuestions = uniqueImported.filter(
        (q) => !existingKeys.has((q.question_text || '').trim().toLowerCase())
      );

      if (missingQuestions.length > 0) {
        const BATCH_SIZE = 50;
        for (let i = 0; i < missingQuestions.length; i += BATCH_SIZE) {
          const batch = missingQuestions.slice(i, i + BATCH_SIZE).map(q => ({
            subject: q.subject,
            chapter: q.chapter || '',
            topic: q.topic,
            difficulty: q.difficulty,
            question_text: q.question_text,
            option_a: q.option_a,
            option_b: q.option_b,
            option_c: q.option_c,
            option_d: q.option_d,
            option_e: q.option_e || '',
            correct_option: q.correct_option,
            explanation: q.explanation || '',
            source_reference: q.source_reference || '',
            is_active: true,
          }));

          const { error } = await supabase
            .from('qb_questions')
            .insert(batch);
          if (!error) {
            dbSuccessCount += batch.length;
          } else {
            dbError = error.message;
          }
        }
      }
    } catch (err: any) {
      dbError = err?.message || 'Unknown error';
    }

    setSyncing(false);

    if (dbSuccessCount > 0) {
      showToast(`✅ Added ${dbSuccessCount} new questions (duplicates skipped)!`);
    } else if (dbError) {
      showToast(`⚠️ Sync note: ${dbError.slice(0, 45)}`);
    } else {
      showToast(`✅ Question Bank is already 100% in sync (${existingKeys.size} unique questions in DB)!`);
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('ahsora_qb_updated'));
    }
    fetchQuestions();
  };

  const handleClearSyllabusBank = async () => {
    if (!confirm('Are you sure you want to remove the 820 pre-loaded syllabus questions from the active database? Any staff-submitted and approved questions will NOT be deleted.')) return;
    setLoading(true);
    try {
      localStorage.removeItem('ahsora_qb_docx_synced');
    } catch (e) {}
    try {
      // 1. Delete rows in Supabase that are not staff questions
      await supabase.from('qb_questions').delete().not('source_reference', 'like', 'Staff:%');

      // 2. Remove syllabus questions from local storage
      const cached = localStorage.getItem('ahsora_local_qb_questions');
      if (cached) {
        const parsed = JSON.parse(cached);
        const onlyStaff = parsed.filter((q: any) => q.source_reference && q.source_reference.startsWith('Staff:'));
        localStorage.setItem('ahsora_local_qb_questions', JSON.stringify(onlyStaff));
      }
      showToast('Syllabus questions removed. Only staff questions remain.');
    } catch (e: any) {
      showToast('Error: ' + e.message);
    }
    fetchQuestions();
  };

  useEffect(() => {
    fetchQuestions();
    const handleUpdate = () => { fetchQuestions(); };
    window.addEventListener('ahsora_qb_updated', handleUpdate);
    return () => { window.removeEventListener('ahsora_qb_updated', handleUpdate); };
  }, [fetchQuestions]);

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 3000); };

  // ── Save (Create / Update) ─────────────────────────────────────────────────
  const handleSave = async () => {
    if (!form.question_text.trim() || !form.option_a.trim() || !form.option_b.trim() ||
        !form.option_c.trim() || !form.option_d.trim() || !form.option_e.trim()) {
      setFormError('All fields (question + 5 options) are required.'); return;
    }
    setFormError(''); setSaving(true);
    const payload = { ...form };
    const { error } = editId
      ? await supabase.from('qb_questions').update(payload).eq('id', editId)
      : await supabase.from('qb_questions').insert(payload);
    setSaving(false);
    if (error) { setFormError(error.message); return; }
    showToast(editId ? 'Question updated!' : 'Question added!');
    setShowModal(false); setEditId(null); setForm({ ...EMPTY_FORM });
    fetchQuestions();
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    const targetId = deleteId;
    setDeleteId(null);

    // 1. Immediately remove from active state so UI updates without delay
    setQuestions(prev => prev.filter(q => q.id !== targetId));
    setTotal(prev => Math.max(0, prev - 1));
    showToast('Question deleted.');

    // 2. Remove from localStorage cache so it stays deleted across refreshes
    try {
      const cached = localStorage.getItem('ahsora_local_qb_questions');
      let localQs: QBQuestion[] = cached ? JSON.parse(cached) : [];
      const updated = localQs.filter((q) => q.id !== targetId);
      localStorage.setItem('ahsora_local_qb_questions', JSON.stringify(updated));
    } catch (e) {
      console.error('Failed to update local cache after delete:', e);
    }

    // 3. Delete from Supabase if valid UUID
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(targetId);
    if (isUuid) {
      try {
        await supabase.from('qb_questions').delete().eq('id', targetId);
      } catch (e) {
        console.error('Supabase delete error:', e);
      }
    }
  };

  // ── Edit ───────────────────────────────────────────────────────────────────
  const openEdit = (q: QBQuestion) => {
    setEditId(q.id);
    setForm({
      subject: q.subject, chapter: q.chapter || '', topic: q.topic, difficulty: q.difficulty,
      question_text: q.question_text, option_a: q.option_a, option_b: q.option_b,
      option_c: q.option_c, option_d: q.option_d, option_e: q.option_e,
      correct_option: q.correct_option, explanation: q.explanation || '',
      source_reference: q.source_reference || '', is_active: q.is_active,
    });
    setFormError(''); setShowModal(true);
  };

  // ── CSV Import ─────────────────────────────────────────────────────────────
  const handleCSV = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    setImporting(true); setImportLog(['Parsing CSV...']);
    const text = await file.text();
    const rows = text.split('\n').map(r => r.split(',').map(c => c.trim().replace(/^"|"$/g, '')));
    const header = rows[0].map(h => h.toLowerCase());
    const required = ['subject','topic','difficulty','question_text','option_a','option_b','option_c','option_d','option_e','correct_option'];
    const missing = required.filter(r => !header.includes(r));
    if (missing.length) { setImportLog([`Missing columns: ${missing.join(', ')}`]); setImporting(false); return; }
    const insertRows: Record<string, string | boolean>[] = [];
    const logs: string[] = [];
    for (let i = 1; i < rows.length; i++) {
      const row = rows[i]; if (!row[0]) continue;
      const get = (col: string) => row[header.indexOf(col)] || '';
      const co = get('correct_option').toUpperCase();
      if (!['A','B','C','D','E'].includes(co)) { logs.push(`Row ${i+1}: invalid correct_option "${co}" – skipped`); continue; }
      insertRows.push({
        subject: get('subject') || 'Biology', chapter: get('chapter') || '', topic: get('topic'),
        difficulty: ['easy','medium','hard'].includes(get('difficulty')) ? get('difficulty') : 'medium',
        question_text: get('question_text'), option_a: get('option_a'), option_b: get('option_b'),
        option_c: get('option_c'), option_d: get('option_d'), option_e: get('option_e'),
        correct_option: co, explanation: get('explanation'), source_reference: get('source_reference'),
        is_active: true,
      });
    }
    if (insertRows.length === 0) { setImportLog([...logs,'No valid rows found.']); setImporting(false); return; }
    const { error } = await supabase.from('qb_questions').insert(insertRows);
    if (error) logs.push(`Import error: ${error.message}`);
    else logs.push(`✅ Imported ${insertRows.length} questions successfully.`);
    setImportLog(logs); setImporting(false);
    if (!error) fetchQuestions();
    if (fileRef.current) fileRef.current.value = '';
  };

  // ── Smart Paste ────────────────────────────────────────────────────────────
  const handleSmartPaste = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const text = e.target.value;
    setSmartPasteText(text);

    if (!text.trim()) return;

    // A simple heuristic parser.
    const newForm = { ...form };
    
    // Extract metadata
    const chapterMatch = text.match(/Chapter:\s*([^\n•]+)/i);
    if (chapterMatch) newForm.chapter = chapterMatch[1].trim();

    const topicMatch = text.match(/Topic:\s*([^\n•]+)/i);
    if (topicMatch) newForm.topic = topicMatch[1].trim();
    
    const diffMatch = text.match(/Difficulty:\s*(easy|medium|hard)/i);
    if (diffMatch) newForm.difficulty = diffMatch[1].toLowerCase() as any;

    // Extract Question
    const qMatch = text.match(/Q:\s*([\s\S]*?)(?=\n[A-E]\)|\n[A-E]\.|A\)|$)/i);
    if (qMatch) newForm.question_text = qMatch[1].trim();

    // Extract options
    const optA = text.match(/[A]\)[\s\.]*([\s\S]*?)(?=\n[B-E]\)|\n[B-E]\.|$)/i);
    if (optA) newForm.option_a = optA[1].trim();
    const optB = text.match(/[B]\)[\s\.]*([\s\S]*?)(?=\n[C-E]\)|\n[C-E]\.|$)/i);
    if (optB) newForm.option_b = optB[1].trim();
    const optC = text.match(/[C]\)[\s\.]*([\s\S]*?)(?=\n[D-E]\)|\n[D-E]\.|$)/i);
    if (optC) newForm.option_c = optC[1].trim();
    const optD = text.match(/[D]\)[\s\.]*([\s\S]*?)(?=\n[E]\)|\n[E]\.|$)/i);
    if (optD) newForm.option_d = optD[1].trim();
    const optE = text.match(/[E]\)[\s\.]*([\s\S]*?)(?=\nCorrect|\nExplanation|$)/i);
    if (optE) newForm.option_e = optE[1].trim();

    // Extract Correct Option
    const correctMatch = text.match(/Correct Option:\s*([A-E])/i) || text.match(/Answer:\s*([A-E])/i);
    if (correctMatch) newForm.correct_option = correctMatch[1].toUpperCase() as any;

    const expMatch = text.match(/Explanation:\s*([\s\S]*?)$/i);
    if (expMatch) newForm.explanation = expMatch[1].trim();

    setForm(newForm);
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div style={{ maxWidth: '1200px' }}>
      {/* Toast */}
      {toast && (
        <div style={{ position:'fixed', top:24, right:24, zIndex:1000, backgroundColor:'#059669',
          color:'#fff', padding:'12px 20px', borderRadius:'10px', fontWeight:600, fontSize:'0.9rem',
          boxShadow:'0 4px 14px rgba(0,0,0,0.15)', display:'flex', alignItems:'center', gap:'8px' }}>
          <Check size={16} /> {toast}
        </div>
      )}

      {/* Header */}
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:'28px', flexWrap:'wrap', gap:'12px' }}>
        <div>
          <h1 style={{ fontSize:'1.8rem', fontWeight:800, color:'#0F172A', marginBottom:'4px' }}>Question Bank</h1>
          <p style={{ color:'#64748B', fontSize:'0.9rem' }}>{total.toLocaleString()} total questions — 5 options each (A–E)</p>
        </div>
        <div style={{ display:'flex', gap:'10px', flexWrap:'wrap' }}>
          <button
            onClick={handleSyncDocxBank}
            disabled={syncing}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 16px',
              borderRadius: '8px',
              border: '1px solid #BBF7D0',
              backgroundColor: '#F0FDF4',
              color: '#15803D',
              fontWeight: 700,
              fontSize: '0.875rem',
              cursor: syncing ? 'not-allowed' : 'pointer',
            }}
          >
            {syncing ? <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> : <BookOpen size={16} />}
            <span>Sync 820+ Docx Questions</span>
          </button>
          <button
            onClick={handleClearSyllabusBank}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '10px 14px',
              borderRadius: '8px',
              border: '1px solid #FECACA',
              backgroundColor: '#FEF2F2',
              color: '#DC2626',
              fontWeight: 600,
              fontSize: '0.875rem',
              cursor: 'pointer',
            }}
            title="Remove 820 legacy syllabus questions to keep only staff & custom MCQs"
          >
            <Trash2 size={15} />
            <span>Clear 820 Syllabus Bank</span>
          </button>
          <label style={{ display:'flex', alignItems:'center', gap:'8px', padding:'10px 16px',
            borderRadius:'8px', border:'1px solid #E2E8F0', backgroundColor:'#F8FAFC',
            cursor:'pointer', fontSize:'0.875rem', fontWeight:600, color:'#475569' }}>
            <FileSpreadsheet size={16} />
            {importing ? 'Importing…' : 'Import CSV'}
            <input ref={fileRef} type="file" accept=".csv" onChange={handleCSV} style={{ display:'none' }} />
          </label>
          <button onClick={() => { setEditId(null); setForm({ ...EMPTY_FORM }); setFormError(''); setShowModal(true); }}
            style={{ display:'flex', alignItems:'center', gap:'8px', padding:'10px 18px',
              borderRadius:'8px', border:'none', backgroundColor:'#059669', color:'#fff',
              fontWeight:700, fontSize:'0.875rem', cursor:'pointer' }}>
            <Plus size={16} /> Add Question
          </button>
        </div>
      </div>

      {/* Import Log */}
      {importLog.length > 0 && (
        <div style={{ backgroundColor:'#F0FFF4', border:'1px solid #A7F3D0', borderRadius:'10px',
          padding:'14px 18px', marginBottom:'20px', fontSize:'0.8125rem', color:'#065F46' }}>
          {importLog.map((l, i) => <div key={i}>{l}</div>)}
          <button onClick={() => setImportLog([])} style={{ marginTop:'8px', fontSize:'0.75rem',
            color:'#059669', border:'none', background:'none', cursor:'pointer' }}>Clear log</button>
        </div>
      )}

      {/* Filters */}
      <div style={{ display:'flex', gap:'10px', flexWrap:'wrap', marginBottom:'20px' }}>
        <div style={{ position:'relative', flex:'1 1 220px' }}>
          <Search size={15} color="#94A3B8" style={{ position:'absolute', left:12, top:11 }} />
          <input value={searchQ} onChange={e => { setSearchQ(e.target.value); setPage(0); }}
            placeholder="Search questions…"
            style={{ width:'100%', padding:'9px 12px 9px 34px', borderRadius:'8px',
              border:'1px solid #E2E8F0', fontSize:'0.875rem', outline:'none' }} />
        </div>
        <select value={filterSource} onChange={e => { setFilterSource(e.target.value as any); setPage(0); }}
          style={{ padding:'9px 12px', borderRadius:'8px',
            border: filterSource === 'staff' ? '2px solid #059669' : '1px solid #E2E8F0',
            fontSize:'0.875rem',
            backgroundColor: filterSource === 'staff' ? '#F0FFF4' : '#fff',
            color: filterSource === 'staff' ? '#065F46' : '#0F172A',
            fontWeight: filterSource === 'staff' ? 700 : 500, outline:'none' }}>
          <option value="all">All Sources (Staff & Syllabus)</option>
          <option value="staff">Staff Submissions Only</option>
          <option value="syllabus">Syllabus Bank Only (820 MCQs)</option>
        </select>
        <select value={filterSubject} onChange={e => { setFilterSubject(e.target.value); setFilterTopic(''); setPage(0); }}
          style={{ padding:'9px 12px', borderRadius:'8px', border:'1px solid #E2E8F0',
            fontSize:'0.875rem', backgroundColor:'#fff', outline:'none' }}>
          <option value="">All Subjects</option>
          {SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        {filterSubject === 'Biology' && (
          <select value={filterTopic} onChange={e => { setFilterTopic(e.target.value); setPage(0); }}
            style={{ padding:'9px 12px', borderRadius:'8px', border:'1px solid #E2E8F0',
              fontSize:'0.875rem', backgroundColor:'#fff', outline:'none' }}>
            <option value="">All Topics</option>
            {BIOLOGY_TOPICS.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        )}
        <select value={filterDiff} onChange={e => { setFilterDiff(e.target.value); setPage(0); }}
          style={{ padding:'9px 12px', borderRadius:'8px', border:'1px solid #E2E8F0',
            fontSize:'0.875rem', backgroundColor:'#fff', outline:'none' }}>
          <option value="">All Difficulties</option>
          {DIFFICULTIES.map(d => <option key={d} value={d}>{d.charAt(0).toUpperCase()+d.slice(1)}</option>)}
        </select>
      </div>

      {/* Table */}
      {loading ? (
        <div style={{ display:'flex', alignItems:'center', gap:'10px', color:'#64748B', padding:'32px' }}>
          <Loader2 size={20} style={{ animation:'spin 1s linear infinite' }} /> Loading questions…
        </div>
      ) : questions.length === 0 ? (
        <div style={{ textAlign:'center', padding:'60px 20px', color:'#94A3B8' }}>
          <BookOpen size={40} strokeWidth={1} />
          <p style={{ marginTop:'12px', fontSize:'0.9rem' }}>No questions found. Add your first or adjust filters.</p>
        </div>
      ) : (
        <div style={{ backgroundColor:'#fff', borderRadius:'12px', border:'1px solid #E2E8F0', overflow:'hidden' }}>
          <table style={{ width:'100%', borderCollapse:'collapse', fontSize:'0.8125rem' }}>
            <thead>
              <tr style={{ backgroundColor:'#F8FAFC', borderBottom:'1px solid #E2E8F0' }}>
                <th style={{ padding:'10px 14px', textAlign:'left', color:'#64748B', fontWeight:600 }}>Question</th>
                <th style={{ padding:'10px 14px', textAlign:'left', color:'#64748B', fontWeight:600 }}>Subject</th>
                <th style={{ padding:'10px 14px', textAlign:'left', color:'#64748B', fontWeight:600 }}>Chapter</th>
                <th style={{ padding:'10px 14px', textAlign:'left', color:'#64748B', fontWeight:600 }}>Topic</th>
                <th style={{ padding:'10px 14px', textAlign:'left', color:'#64748B', fontWeight:600 }}>Difficulty</th>
                <th style={{ padding:'10px 14px', textAlign:'left', color:'#64748B', fontWeight:600 }}>Answer</th>
                <th style={{ padding:'10px 14px', textAlign:'center', color:'#64748B', fontWeight:600 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {questions.map((q, i) => (
                <tr key={q.id} style={{ borderBottom:'1px solid #F1F5F9', backgroundColor: i%2===0?'#fff':'#FAFAFA' }}>
                  <td style={{ padding:'10px 14px', maxWidth:'320px' }}>
                    <div style={{ display:'flex', alignItems:'center', gap:'6px', marginBottom:'4px' }}>
                      {q.source_reference?.startsWith('Staff:') ? (
                        <span style={{ fontSize:'0.7rem', padding:'2px 8px', borderRadius:'4px', backgroundColor:'#DCFCE7', color:'#166534', fontWeight:700 }}>
                          {q.source_reference}
                        </span>
                      ) : (
                        <span style={{ fontSize:'0.7rem', padding:'2px 6px', borderRadius:'4px', backgroundColor:'#F1F5F9', color:'#64748B', fontWeight:500 }}>
                          {q.source_reference || 'Syllabus'}
                        </span>
                      )}
                    </div>
                    <div style={{ fontWeight:500, color:'#0F172A', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                      {q.question_text}
                    </div>
                  </td>
                  <td style={{ padding:'10px 14px', color:'#475569' }}>{q.subject}</td>
                  <td style={{ padding:'10px 14px', color:'#64748B' }}>{q.chapter || '—'}</td>
                  <td style={{ padding:'10px 14px', color:'#64748B' }}>{q.topic || '—'}</td>
                  <td style={{ padding:'10px 14px' }}>
                    <span style={{ padding:'2px 8px', borderRadius:'6px', fontSize:'0.75rem', fontWeight:700,
                      backgroundColor: DIFF_BG[q.difficulty], color: DIFF_COLOR[q.difficulty] }}>
                      {q.difficulty}
                    </span>
                  </td>
                  <td style={{ padding:'10px 14px' }}>
                    <span style={{ display:'inline-flex', alignItems:'center', justifyContent:'center',
                      width:24, height:24, borderRadius:'50%', backgroundColor:'#F0FFF4',
                      color:'#059669', fontWeight:800, fontSize:'0.75rem' }}>{q.correct_option}</span>
                  </td>
                  <td style={{ padding:'10px 14px', textAlign:'center' }}>
                    <div style={{ display:'flex', gap:'6px', justifyContent:'center' }}>
                      <button onClick={() => openEdit(q)} title="Edit"
                        style={{ padding:'5px 8px', borderRadius:'6px', border:'1px solid #E2E8F0',
                          background:'#F8FAFC', cursor:'pointer', color:'#475569' }}>
                        <Pencil size={14} />
                      </button>
                      <button onClick={() => setDeleteId(q.id)} title="Delete"
                        style={{ padding:'5px 8px', borderRadius:'6px', border:'1px solid #FCA5A5',
                          background:'#FEF2F2', cursor:'pointer', color:'#EF4444' }}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {total > PAGE_SIZE && (
        <div style={{ display:'flex', justifyContent:'center', gap:'8px', marginTop:'20px' }}>
          <button onClick={() => setPage(p => Math.max(0, p-1))} disabled={page===0}
            style={{ padding:'7px 14px', borderRadius:'7px', border:'1px solid #E2E8F0',
              background:'#fff', cursor: page===0?'not-allowed':'pointer', opacity: page===0?0.4:1 }}>
            Prev
          </button>
          <span style={{ padding:'7px 14px', fontSize:'0.875rem', color:'#64748B' }}>
            Page {page+1} of {Math.ceil(total/PAGE_SIZE)}
          </span>
          <button onClick={() => setPage(p => p+1)} disabled={(page+1)*PAGE_SIZE >= total}
            style={{ padding:'7px 14px', borderRadius:'7px', border:'1px solid #E2E8F0',
              background:'#fff', cursor:(page+1)*PAGE_SIZE>=total?'not-allowed':'pointer',
              opacity:(page+1)*PAGE_SIZE>=total?0.4:1 }}>
            Next
          </button>
        </div>
      )}

      {/* Add/Edit Modal */}
      {showModal && (
        <div style={{ position:'fixed', inset:0, backgroundColor:'rgba(0,0,0,0.5)', zIndex:200,
          display:'flex', alignItems:'center', justifyContent:'center', padding:'20px' }}>
          <div style={{ backgroundColor:'#fff', borderRadius:'16px', width:'100%', maxWidth:'700px',
            maxHeight:'90vh', overflowY:'auto', padding:'28px', position:'relative' }}>
            <button onClick={() => { setShowModal(false); setEditId(null); setSmartPasteText(''); }}
              style={{ position:'absolute', top:16, right:16, border:'none', background:'none', cursor:'pointer' }}>
              <X size={20} color="#64748B" />
            </button>
            <h2 style={{ fontSize:'1.3rem', fontWeight:800, color:'#0F172A', marginBottom:'20px' }}>
              {editId ? 'Edit Question' : 'Add New Question'}
            </h2>

            {!editId && (
              <div style={{ marginBottom:'20px', backgroundColor:'#F8FAFC', padding:'16px', borderRadius:'10px', border:'1px dashed #CBD5E1' }}>
                <label style={{...LS, color:'#059669'}}>Smart Paste (Auto-fill)</label>
                <p style={{ fontSize:'0.75rem', color:'#64748B', marginBottom:'8px' }}>
                  Paste raw text here to automatically fill the fields below. Try formatting like: <code>Chapter: ... Topic: ... Q: ... A) ... B) ... Answer: C</code>
                </p>
                <textarea 
                  value={smartPasteText}
                  onChange={handleSmartPaste}
                  placeholder="Paste question text here..."
                  style={{...IS, height:'80px', resize:'vertical', fontSize:'0.8125rem'}}
                />
              </div>
            )}

            {formError && (
              <div style={{ backgroundColor:'#FEF2F2', border:'1px solid #FCA5A5', color:'#991B1B',
                padding:'10px 14px', borderRadius:'8px', marginBottom:'16px', fontSize:'0.875rem',
                display:'flex', gap:'8px', alignItems:'center' }}>
                <AlertCircle size={15} /> {formError}
              </div>
            )}

            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'14px' }}>
              <div>
                <label style={LS}>Subject</label>
                <select value={form.subject} onChange={e => setForm({...form, subject:e.target.value})} style={SS}>
                  {SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label style={LS}>Topic (Broad Category)</label>
                {form.subject === 'Biology' ? (
                  <select value={form.topic} onChange={e => setForm({...form, topic:e.target.value, chapter:''})} style={SS}>
                    <option value="">— Select Topic —</option>
                    {BIOLOGY_TOPICS.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                ) : (
                  <input value={form.topic} onChange={e => setForm({...form, topic:e.target.value})}
                    placeholder="e.g. Organic Chemistry" style={IS} />
                )}
              </div>
              <div>
                <label style={LS}>Chapter (Specific Unit)</label>
                {form.subject === 'Biology' && form.topic && BIOLOGY_STRUCTURE[form.topic] ? (
                  <select value={form.chapter} onChange={e => setForm({...form, chapter:e.target.value})} style={SS}>
                    <option value="">— Select Chapter —</option>
                    {BIOLOGY_STRUCTURE[form.topic].map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                ) : (
                  <input value={form.chapter} onChange={e => setForm({...form, chapter:e.target.value})}
                    placeholder="e.g. Alkanes" style={IS} />
                )}
              </div>
              <div>
                <label style={LS}>Difficulty</label>
                <select value={form.difficulty} onChange={e => setForm({...form, difficulty:e.target.value as 'easy'|'medium'|'hard'})} style={SS}>
                  {DIFFICULTIES.map(d => <option key={d} value={d}>{d.charAt(0).toUpperCase()+d.slice(1)}</option>)}
                </select>
              </div>
              <div>
                <label style={LS}>Correct Option</label>
                <select value={form.correct_option} onChange={e => setForm({...form, correct_option:e.target.value as 'A'|'B'|'C'|'D'|'E'})} style={SS}>
                  {(['A','B','C','D','E'] as const).map(o => <option key={o} value={o}>Option {o}</option>)}
                </select>
              </div>
            </div>

            <div style={{ marginTop:'14px' }}>
              <label style={LS}>Question Text *</label>
              <textarea value={form.question_text} onChange={e => setForm({...form, question_text:e.target.value})}
                rows={3} placeholder="Enter the question…"
                style={{ ...IS, resize:'vertical', height:'80px', lineHeight:1.5 }} />
            </div>

            {(['a','b','c','d','e'] as const).map(opt => (
              <div key={opt} style={{ marginTop:'12px' }}>
                <label style={{ ...LS, display:'flex', alignItems:'center', gap:'6px' }}>
                  <span style={{ display:'inline-flex', alignItems:'center', justifyContent:'center',
                    width:20, height:20, borderRadius:'50%',
                    backgroundColor: form.correct_option===opt.toUpperCase()?'#059669':'#E2E8F0',
                    color: form.correct_option===opt.toUpperCase()?'#fff':'#64748B',
                    fontSize:'0.7rem', fontWeight:800 }}>{opt.toUpperCase()}</span>
                  Option {opt.toUpperCase()} {form.correct_option===opt.toUpperCase() && '✓ Correct'}
                </label>
                <input value={form[`option_${opt}` as 'option_a'|'option_b'|'option_c'|'option_d'|'option_e']}
                  onChange={e => setForm({...form, [`option_${opt}`]:e.target.value})}
                  placeholder={`Option ${opt.toUpperCase()}…`} style={IS} />
              </div>
            ))}

            <div style={{ marginTop:'12px' }}>
              <label style={LS}>Explanation (optional)</label>
              <textarea value={form.explanation} onChange={e => setForm({...form, explanation:e.target.value})}
                rows={2} placeholder="Why is this the correct answer?"
                style={{ ...IS, resize:'vertical', height:'60px' }} />
            </div>
            <div style={{ marginTop:'12px' }}>
              <label style={LS}>Source / Reference (optional)</label>
              <input value={form.source_reference} onChange={e => setForm({...form, source_reference:e.target.value})}
                placeholder="e.g. IMAT 2023 Q14" style={IS} />
            </div>

            <div style={{ marginTop:'20px', display:'flex', gap:'10px', justifyContent:'flex-end' }}>
              <button onClick={() => { setShowModal(false); setEditId(null); }}
                style={{ padding:'10px 18px', borderRadius:'8px', border:'1px solid #E2E8F0',
                  background:'#F8FAFC', cursor:'pointer', fontWeight:600, fontSize:'0.875rem', color:'#475569' }}>
                Cancel
              </button>
              <button onClick={handleSave} disabled={saving}
                style={{ display:'flex', alignItems:'center', gap:'8px', padding:'10px 20px',
                  borderRadius:'8px', border:'none', backgroundColor:'#059669', color:'#fff',
                  fontWeight:700, fontSize:'0.875rem', cursor: saving?'not-allowed':'pointer', opacity: saving?0.7:1 }}>
                {saving ? <Loader2 size={15} style={{ animation:'spin 1s linear infinite' }} /> : <Check size={15} />}
                {editId ? 'Save Changes' : 'Add Question'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      {deleteId && (
        <div style={{ position:'fixed', inset:0, backgroundColor:'rgba(0,0,0,0.5)', zIndex:200,
          display:'flex', alignItems:'center', justifyContent:'center' }}>
          <div style={{ backgroundColor:'#fff', borderRadius:'14px', padding:'28px', maxWidth:'380px', width:'90%' }}>
            <h3 style={{ fontSize:'1.1rem', fontWeight:800, color:'#0F172A', marginBottom:'10px' }}>Delete Question?</h3>
            <p style={{ color:'#64748B', fontSize:'0.9rem', marginBottom:'20px' }}>
              This cannot be undone. If any student has answered this question, those answers will also be removed.
            </p>
            <div style={{ display:'flex', gap:'10px', justifyContent:'flex-end' }}>
              <button onClick={() => setDeleteId(null)}
                style={{ padding:'9px 16px', borderRadius:'8px', border:'1px solid #E2E8F0',
                  background:'#F8FAFC', cursor:'pointer', fontWeight:600, fontSize:'0.875rem' }}>Cancel</button>
              <button onClick={handleDelete}
                style={{ padding:'9px 16px', borderRadius:'8px', border:'none',
                  backgroundColor:'#EF4444', color:'#fff', fontWeight:700, fontSize:'0.875rem', cursor:'pointer' }}>
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Style helpers ──────────────────────────────────────────────────────────────
const LS: React.CSSProperties = {
  display:'block', fontSize:'0.8125rem', fontWeight:600, color:'#334155', marginBottom:'5px',
};
const IS: React.CSSProperties = {
  width:'100%', padding:'9px 12px', borderRadius:'8px', border:'1px solid #CBD5E1',
  fontSize:'0.875rem', outline:'none', boxSizing:'border-box',
};
const SS: React.CSSProperties = {
  width:'100%', padding:'9px 12px', borderRadius:'8px', border:'1px solid #CBD5E1',
  fontSize:'0.875rem', backgroundColor:'#fff', outline:'none',
};
