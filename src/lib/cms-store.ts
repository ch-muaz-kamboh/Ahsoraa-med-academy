import { createClient } from '@/lib/supabase/client';
import { ACADEMY_PACKAGES } from './packages';

export interface ArticleIndexItem {
  id: string; // anchor slug (e.g. "application-timeline")
  title: string; // heading label (e.g. "1. Important Deadlines")
}

export interface NewsItem {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  category: string;
  author: string;
  date: string;
  readTime: string;
  imageUrl?: string;
  featured?: boolean;
  indexes?: ArticleIndexItem[];
  metaTitle?: string;
  metaDescription?: string;
  faqItems?: { question: string; answer: string }[];
}

export interface ResourceDocument {
  id: string;
  title: string;
  description: string;
  category: string;
  format: 'PDF' | 'DOCX' | 'ZIP';
  fileUrl: string;
  fileSize: string;
  downloadsCount: number;
  dateAdded: string;
  isLocked?: boolean;
}

export interface TickerItem {
  id: string;
  text: string;
  icon?: string;
}

export interface DynamicPackagePrice {
  id: string;
  name: string;
  price: string;
  numericPrice: number;
  originalPrice?: string;
  numericOriginalPrice?: number;
  discountBadge?: string;
  isDiscountActive?: boolean;
  isAvailable?: boolean;
  disabledNotice?: string;
}

// ── TTL & Request Deduplication Cache ──────────────────────────────────────
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes cache to prevent aggressive client queries
const syncTimestamps: Record<string, number> = {};
const pendingSyncs: Record<string, Promise<any> | undefined> = {};

function shouldSkipSync(key: string): boolean {
  const lastSync = syncTimestamps[key] || 0;
  return Date.now() - lastSync < CACHE_TTL_MS;
}

function markSynced(key: string) {
  syncTimestamps[key] = Date.now();
}

export function invalidateCmsCache(key?: string) {
  if (key) {
    delete syncTimestamps[key];
    delete pendingSyncs[key];
  } else {
    for (const k of Object.keys(syncTimestamps)) delete syncTimestamps[k];
    for (const k of Object.keys(pendingSyncs)) delete pendingSyncs[k];
  }
}

// ── Initial Mock Data Fallbacks ──────────────────────────────────────────────

const INITIAL_NEWS: NewsItem[] = [
  {
    id: 'news-1',
    title: 'Admissions Open in Italy for 2027/2028 Academic Year',
    slug: 'admissions-open-italy-2027',
    category: 'Admissions',
    date: 'Sep 2, 2026',
    readTime: '4 min read',
    excerpt: 'The Italian Ministry of University and Research (MUR) has officially announced that applications for the 2027/2028 IMAT cycle are now open. Here is everything you need to know about deadlines, eligible universities, and what documents to prepare.',
    content: `<h2 id="mur-announcement">1. Official MUR Announcement & Timeline</h2>
<p>The Italian Ministry of University and Research (MUR) has officially confirmed that the 2027/2028 admission cycle for public medical universities is active. Non-EU applicants must submit through the Universitaly portal.</p>

<h2 id="universitaly-pre-enrollment">2. Universitaly Pre-Enrollment & Portal Steps</h2>
<p>Applicants must register and complete the mandatory pre-enrollment application, selecting their single public university choice. Ensure that your secondary school qualifications and transcript translations are ready.</p>

<h2 id="dov-and-document-checklist">3. DOV (Declaration of Value) & Essential Documents</h2>
<p>International non-EU medical candidates must obtain either a Declaration of Value (DOV) from the Italian consulate or a Statement of Comparability issued by CIMEA. Certified translations and apostille stamps must be affixed.</p>

<h2 id="english-licensing-universities">4. Eligible English-Taught Italian Medical Schools</h2>
<p>Over 16 public universities across Italy offer fully English-medium Medicine and Surgery (MD, LM-41) degrees, including University of Milan, Bologna, Rome La Sapienza, Pavia, and Naples Vanvitelli.</p>`,
    author: 'Ahsora Admissions Team',
    featured: true,
    metaTitle: 'Italy IMAT Admissions Open 2027/28 | Ahsora Academy',
    metaDescription: 'Official Italian MUR announcement for IMAT 2027/2028 medical admissions. Timeline, Universitaly pre-enrollment steps, and eligible English medical schools.',
    faqItems: [
      { question: 'When do IMAT 2027 applications open?', answer: 'Universitaly pre-enrollment opens in summer with official test dates scheduled by MUR in September.' },
      { question: 'Can non-EU international students apply for Italian medicine?', answer: 'Yes, non-EU students apply via Universitaly with a Declaration of Value (DOV) or CIMEA certificate.' },
      { question: 'Which Italian universities teach medicine in English?', answer: 'Over 16 public universities including Milan, Bologna, Rome La Sapienza, Pavia, and Naples offer English MD programs.' }
    ],
    indexes: [
      { id: 'mur-announcement', title: '1. Official MUR Announcement & Timeline' },
      { id: 'universitaly-pre-enrollment', title: '2. Universitaly Pre-Enrollment & Steps' },
      { id: 'dov-and-document-checklist', title: '3. DOV & Essential Document Checklist' },
      { id: 'english-licensing-universities', title: '4. Eligible English-Taught Medical Schools' },
    ],
  },
  {
    id: 'news-2',
    title: 'How to Score 60+ on the IMAT: A High-Yield Strategy Guide',
    slug: 'score-60-plus-imat-guide',
    category: 'IMAT Tips',
    date: 'Aug 28, 2026',
    readTime: '6 min read',
    excerpt: 'Scoring 60+ requires more than hard work — it demands the right strategy. We break down the exact approach top-scoring Ahsora students use to maximize their marks in Biology, Chemistry, and Logical Reasoning.',
    content: `<h2 id="anatomy-60-score">1. Anatomy of a 60+ Score on the IMAT</h2>
<p>Achieving 60+ points puts candidates comfortably above cutoff ranks for Milan, Bologna, and Pavia. Out of 90 maximum points (60 questions), scoring 60+ requires a calculated approach balancing accuracy and calculated skips.</p>

<h2 id="negative-marking-management">2. Negative Marking Management (-0.4 Rules)</h2>
<p>Each incorrect answer carries a -0.4 point penalty. Avoid blind guessing on questions where you cannot eliminate at least 2 or 3 options. A question left blank awards 0 points and preserves your baseline score.</p>

<h2 id="subject-priority">3. Biology & Chemistry Weighting Priorities</h2>
<p>Biology and Chemistry account for the lion's share of the test. Master molecular biology, cellular metabolism, genetics, and organ systems first, alongside stoichiometry, chemical bonding, and acid-base equilibria.</p>

<h2 id="mock-routines">4. CBT Timed Mock Strategy & Mistake Notebooks</h2>
<p>Complete at least 10 to 12 timed CBT mocks under strict 90-minute examination conditions. Log every missed question in an active mistakes notebook to target recurring conceptual errors before exam day.</p>`,
    author: 'Dr. Sofia Renna',
    featured: false,
    metaTitle: 'How to Score 60+ on IMAT: High-Yield Strategy Guide',
    metaDescription: 'Master high-yield Biology and Chemistry, avoid negative marking penalties, and implement CBT mock routines to achieve a top 60+ IMAT score in Italy.',
    faqItems: [
      { question: 'What is considered a competitive IMAT score?', answer: 'A score of 60+ out of 90 puts applicants in the top percentile, sufficient for top universities like Milan, Bologna, and Pavia.' },
      { question: 'How does IMAT negative marking work?', answer: 'Each correct answer earns +1.5 points, incorrect answers penalize -0.4 points, and blank answers receive 0 points.' },
      { question: 'How many practice mocks should I take?', answer: 'We recommend taking at least 10 to 12 full-length timed CBT mocks and reviewing every mistake thoroughly.' }
    ],
    indexes: [
      { id: 'anatomy-60-score', title: '1. Anatomy of a 60+ Score' },
      { id: 'negative-marking-management', title: '2. Negative Marking Strategy (-0.4)' },
      { id: 'subject-priority', title: '3. Biology & Chemistry Weighting' },
      { id: 'mock-routines', title: '4. CBT Timed Mock & Notebook Routines' },
    ],
  },
  {
    id: 'news-3',
    title: 'Top 5 Italian Universities for International Medical Students in 2027',
    slug: 'top-5-italian-universities-2027',
    category: 'University Guide',
    date: 'Aug 20, 2026',
    readTime: '8 min read',
    excerpt: 'La Sapienza, University of Milan, Bologna, Pavia, or Naples? We rank the top 5 Italian medical schools for English-language programs, comparing cost of living, clinical exposure, and IMAT cutoff scores.',
    content: 'In-depth comparison of cutoffs, hospital training facilities, student housing costs, and EU license validity across Rome La Sapienza, University of Milan, Bologna, Pavia, and University of Campania Luigi Vanvitelli.',
    author: 'Ahsora Research Team',
    featured: false,
    metaTitle: 'Top 5 Italian Medical Schools for International Students',
    metaDescription: 'Compare Milan, Bologna, Rome La Sapienza, Pavia, and Naples cutoffs, tuition fees, hospital clinical rotations, and English medical degrees.',
    faqItems: [
      { question: 'Are Italian medical degrees recognized globally?', answer: 'Yes, English-taught Italian MD degrees (LM-41) are fully recognized across the EU, UK GMC, and US ECFMG.' },
      { question: 'What is the tuition fee for public medical schools in Italy?', answer: 'Tuition ranges from €156 to €4,000 per year based on family income (ISEE), with regional scholarships available.' }
    ],
  },
  {
    id: 'news-4',
    title: 'The 12-Week IMAT Study Plan That Gets Results',
    slug: '12-week-imat-study-plan',
    category: 'Study Plan',
    date: 'Aug 15, 2026',
    readTime: '5 min read',
    excerpt: 'Starting from scratch with 12 weeks to go? Our evidence-based study schedule — used by 3,500+ Ahsora students — breaks down exactly what to study each week, how many practice questions to tackle, and when to do mock tests.',
    content: 'Week-by-week calendar breakdown covering initial baseline mock, active recall methods for biological molecules, organic chemistry mechanisms, and timed CBT practice exams.',
    author: 'Ahsora Academic Team',
    featured: false,
    metaTitle: '12-Week High-Yield IMAT Study Schedule | Ahsora Meds',
    metaDescription: 'Evidence-based 12-week IMAT preparation schedule covering active recall, topic-wise MCQ banks, formula sheets, and full-length CBT simulation mocks.',
    faqItems: [
      { question: 'Is 12 weeks enough to prepare for the IMAT?', answer: 'Yes, with a focused daily routine of 4 to 6 hours focusing on high-yield Biology, Chemistry, and regular CBT mocks.' }
    ],
  },
  {
    id: 'news-5',
    title: 'After IMAT: Your Global Licensing Options as an Italian Medical Graduate',
    slug: 'after-imat-global-licensing',
    category: 'Licensing',
    date: 'Aug 8, 2026',
    readTime: '7 min read',
    excerpt: 'Graduating from an Italian medical university opens doors worldwide. We walk through how to proceed to PLAB (UK), USMLE (USA), AMC (Australia), and FMGE (India) after completing your Italian medical degree.',
    content: 'Detailed roadmap for international recognition of Italian MD degrees (LM-41 code), ECFMG certification eligibility, UK GMC registration via PLAB/UKMLA, and direct practicing rights in the European Union.',
    author: 'Dr. Tariq Al-Hassan',
    featured: false,
    metaTitle: 'Global Licensing After IMAT: USMLE, PLAB & EU Guide',
    metaDescription: 'Complete roadmap for practicing medicine globally after graduating from Italian medical schools, including USMLE Step 1 & 2, PLAB/UKMLA, and EU mobility.',
    faqItems: [
      { question: 'Can Italian medical graduates take the USMLE?', answer: 'Yes, Italian medical schools are listed in the World Directory of Medical Schools (WDOMS) and are ECFMG eligible.' }
    ],
  },
  {
    id: 'news-6',
    title: 'Student Visa Guide for Italy 2027: Everything You Need to Know',
    slug: 'student-visa-guide-italy-2027',
    category: 'Visa & Living',
    date: 'Jul 30, 2026',
    readTime: '5 min read',
    excerpt: 'Applying for a Type D student visa for Italy? We cover the complete application process, document checklist, income thresholds, and embassy interview tips for Pakistani, Egyptian, and South Asian applicants.',
    content: 'Step-by-step guidance on embassy appointments, minimum bank statement balance (€6,000+ per year of study), codice fiscale, and health insurance requirements for non-EU students.',
    author: 'Ahsora Visa Team',
    featured: false,
    metaTitle: 'Italy Student Visa 2027: Type-D Application Guide',
    metaDescription: 'Step-by-step Type-D study visa guide for Italy. Bank statement minimums, accommodation proof, codice fiscale, and embassy interview preparation.',
    faqItems: [
      { question: 'What is the minimum bank balance required for an Italian student visa?', answer: 'The Italian Ministry requires proof of at least €6,000 per academic year, though showing €8,000 to €10,000 is strongly recommended.' }
    ],
  },
];

const INITIAL_DOCUMENTS: ResourceDocument[] = [
  {
    id: 'doc-imat-2025',
    title: 'Official IMAT 2025 Past Paper & Answer Key (Complete)',
    description: 'Official test paper from the September 2025 sitting with complete verified answer key from the Italian Ministry (MUR).',
    category: 'IMAT Past Papers',
    format: 'PDF',
    fileUrl: '/docs/IMAT_2025_Past_Paper.pdf',
    fileSize: '3.8 MB',
    downloadsCount: 4210,
    dateAdded: 'Sep 25, 2025',
    isLocked: false,
  },
  {
    id: 'doc-imat-2024',
    title: 'Official IMAT 2024 Past Paper & Answer Key',
    description: 'Complete 60-question examination paper with official scoring key for Biology, Chemistry, Physics, Math, and General Knowledge.',
    category: 'IMAT Past Papers',
    format: 'PDF',
    fileUrl: '/docs/IMAT_2024_Past_Paper.pdf',
    fileSize: '3.4 MB',
    downloadsCount: 5120,
    dateAdded: 'Sep 20, 2024',
    isLocked: false,
  },
  {
    id: 'doc-imat-2023',
    title: 'Official IMAT 2023 Past Paper with Solution Key',
    description: 'Official MUR examination paper featuring the revised format and question distribution with official answers.',
    category: 'IMAT Past Papers',
    format: 'PDF',
    fileUrl: '/docs/IMAT_2023_Past_Paper.pdf',
    fileSize: '3.1 MB',
    downloadsCount: 3890,
    dateAdded: 'Oct 10, 2023',
    isLocked: false,
  },
  {
    id: 'doc-1',
    title: 'Official IMAT Complete Syllabus & Exam Blueprint (2026/2027)',
    description: 'Comprehensive topic-by-topic specification issued by MUR & Cambridge Assessment for Biology, Chemistry, Physics, Math, and General Knowledge.',
    category: 'IMAT Past Papers',
    format: 'PDF',
    fileUrl: '/docs/IMAT_Official_Syllabus_2026.pdf',
    fileSize: '2.4 MB',
    downloadsCount: 6420,
    dateAdded: 'Aug 10, 2026',
    isLocked: false,
  },
  {
    id: 'doc-4',
    title: 'IMAT Past Papers Mega Archive (2011 – 2025) Master Compilation',
    description: 'All 15 years of official IMAT past exam papers bundled together with worked solutions and topic difficulty categorizations.',
    category: 'IMAT Past Papers',
    format: 'PDF',
    fileUrl: '/docs/IMAT_Past_Papers_2011_2025.pdf',
    fileSize: '14.2 MB',
    downloadsCount: 8950,
    dateAdded: 'Jul 15, 2026',
    isLocked: false,
  },
  {
    id: 'doc-2',
    title: 'Ahsora High-Yield Biology Revision Mindmaps & Summary Notes',
    description: 'Concise summary of Cell Biology, Bioenergetics, Genetics, Human Physiology, and DNA Replication designed for rapid last-minute revision.',
    category: 'Biology Notes',
    format: 'PDF',
    fileUrl: '/docs/Ahsora_Biology_HighYield_Notes.pdf',
    fileSize: '5.1 MB',
    downloadsCount: 2380,
    dateAdded: 'Aug 18, 2026',
    isLocked: true,
  },
  {
    id: 'doc-bio-2',
    title: 'Human Organ Systems & Physiology High-Yield Comprehensive Summary',
    description: 'Cardiovascular, respiratory, renal, and nervous system essentials summarized according to the Italian IMAT syllabus.',
    category: 'Biology Notes',
    format: 'PDF',
    fileUrl: '/docs/Human_Physiology_Summary.pdf',
    fileSize: '4.2 MB',
    downloadsCount: 1750,
    dateAdded: 'Aug 24, 2026',
    isLocked: true,
  },
  {
    id: 'doc-3',
    title: 'IMAT Organic & General Chemistry Formula Cheat Sheet',
    description: 'Must-know chemical reactions, stoichiometry formulas, functional groups, and periodic trends for IMAT Chemistry.',
    category: 'Chemistry Cheat Sheets',
    format: 'PDF',
    fileUrl: '/docs/Chemistry_IMAT_CheatSheet.pdf',
    fileSize: '1.8 MB',
    downloadsCount: 1890,
    dateAdded: 'Aug 22, 2026',
    isLocked: true,
  },
  {
    id: 'doc-chem-2',
    title: 'Equilibrium, Thermodynamics & Electrochemistry Quick Formulas',
    description: 'Key Le Chatelier principles, Gibbs free energy calculations, and acid-base buffers for IMAT Chemistry problem solving.',
    category: 'Chemistry Cheat Sheets',
    format: 'PDF',
    fileUrl: '/docs/Chemistry_Equilibrium_Formulas.pdf',
    fileSize: '2.1 MB',
    downloadsCount: 1420,
    dateAdded: 'Aug 29, 2026',
    isLocked: true,
  },
  {
    id: 'doc-6',
    title: 'IMAT Physics & Mathematics Quick Reference Formula Sheet',
    description: 'Complete list of mechanics, thermodynamics, electromagnetism, and algebra formulas needed for IMAT Physics and Math.',
    category: 'Physics & Math',
    format: 'PDF',
    fileUrl: '/docs/IMAT_Physics_Math_Formulas.pdf',
    fileSize: '2.0 MB',
    downloadsCount: 1670,
    dateAdded: 'Aug 25, 2026',
    isLocked: true,
  },
  {
    id: 'doc-phys-2',
    title: 'Logarithms, Trigonometry & Mechanics Shortcuts for IMAT',
    description: 'Speed-calculation shortcuts for non-calculator exam environments covering projectile motion and exponential decay.',
    category: 'Physics & Math',
    format: 'PDF',
    fileUrl: '/docs/IMAT_Math_Shortcuts.pdf',
    fileSize: '1.7 MB',
    downloadsCount: 1290,
    dateAdded: 'Sep 02, 2026',
    isLocked: true,
  },
  {
    id: 'doc-5',
    title: 'Italian University Pre-Enrollment & DOV Document Checklist',
    description: 'Official step-by-step checklist for Universitaly portal submission, Declaration of Value (DOV), apostilles, and legalizations.',
    category: 'Admissions Checklists',
    format: 'PDF',
    fileUrl: '/docs/Italian_University_DOV_Checklist.pdf',
    fileSize: '1.2 MB',
    downloadsCount: 1150,
    dateAdded: 'Aug 05, 2026',
    isLocked: true,
  },
  {
    id: 'doc-visa-guide',
    title: 'Italy Type-D Student Visa & Financial Guarantee Embassy Kit',
    description: 'Required bank balance proof, health insurance criteria, and embassy appointment scheduling roadmap for non-EU students.',
    category: 'Admissions Checklists',
    format: 'PDF',
    fileUrl: '/docs/Italy_Student_Visa_Guide.pdf',
    fileSize: '1.9 MB',
    downloadsCount: 2040,
    dateAdded: 'Aug 14, 2026',
    isLocked: true,
  },
];

const INITIAL_TICKER: TickerItem[] = [
  { id: 't-1', text: '🎓 100% Admission Guidance to Top Italian Public Medical Universities', icon: '🎓' },
  { id: 't-2', text: '⚡ IMAT 2027 Registration Open — Special Discount Offer Active', icon: '⚡' },
  { id: 't-3', text: '🏆 2,800+ Verified Practice Questions with Step-by-Step Video Explanations', icon: '🏆' },
  { id: 't-4', text: '📜 Pre-Enrollment, DOV & Student Visa Legal Support Included in MedPath Elite', icon: '📜' },
  { id: 't-5', text: '💼 Learn Directly from Certified Doctors & Senior Medical Mentors in Italy', icon: '💼' },
];

const INITIAL_PACKAGE_PRICES: DynamicPackagePrice[] = ACADEMY_PACKAGES.map((pkg) => ({
  id: pkg.id,
  name: pkg.name,
  price: pkg.price,
  numericPrice: pkg.numericPrice,
  originalPrice: pkg.id === 'ascend' ? '€399' : pkg.id === 'mastery' ? '€649' : '€999',
  numericOriginalPrice: pkg.id === 'ascend' ? 399 : pkg.id === 'mastery' ? 649 : 999,
  discountBadge: pkg.id === 'ascend' ? '25% OFF' : pkg.id === 'mastery' ? '23% OFF' : '20% OFF',
  isDiscountActive: true,
  isAvailable: true,
  disabledNotice: undefined,
}));

// ── LocalStorage Keys ────────────────────────────────────────────────────────

const NEWS_KEY = 'ahsora_cms_news_posts';
const DOCS_KEY = 'ahsora_cms_documents';
const TICKER_KEY = 'ahsora_cms_ticker_items';
const PRICES_KEY = 'ahsora_cms_package_prices';

// ── 1. NEWS & BLOG POSTS ─────────────────────────────────────────────────────

export function getNewsPosts(): NewsItem[] {
  if (typeof window === 'undefined') return INITIAL_NEWS;
  try {
    const data = localStorage.getItem(NEWS_KEY);
    return data ? JSON.parse(data) : INITIAL_NEWS;
  } catch {
    return INITIAL_NEWS;
  }
}

export function saveNewsPosts(posts: NewsItem[]) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(NEWS_KEY, JSON.stringify(posts));
  } catch (e) {
    console.error('Failed to save news posts locally:', e);
  }
}

export function serializeContentWithIndexes(content: string, indexes?: ArticleIndexItem[]): string {
  if (!content) return '';
  const cleanContent = content.replace(/<!--\s*TOC_INDEXES:[\s\S]*?-->/g, '').trim();
  if (!indexes || indexes.length === 0) return cleanContent;
  return `${cleanContent}\n\n<!-- TOC_INDEXES:${JSON.stringify(indexes)} -->`;
}

export function extractContentAndIndexes(rawContent: string): { content: string; indexes?: ArticleIndexItem[] } {
  if (!rawContent) return { content: '', indexes: undefined };
  const match = rawContent.match(/<!--\s*TOC_INDEXES:([\s\S]*?)-->/);
  let indexes: ArticleIndexItem[] | undefined = undefined;
  if (match && match[1]) {
    try {
      const parsed = JSON.parse(match[1]);
      if (Array.isArray(parsed) && parsed.length > 0) {
        indexes = parsed;
      }
    } catch { }
  }
  const content = rawContent.replace(/<!--\s*TOC_INDEXES:[\s\S]*?-->/g, '').trim();
  return { content, indexes };
}

export function toSupabaseNewsPayload(post: NewsItem | Omit<NewsItem, 'id'>, id?: string) {
  const finalId = id || (post as NewsItem).id;
  return {
    id: finalId,
    title: post.title,
    slug: post.slug,
    excerpt: post.excerpt,
    content: serializeContentWithIndexes(post.content, post.indexes),
    category: post.category,
    author: post.author,
    date: post.date,
    read_time: post.readTime,
    image_url: post.imageUrl || null,
    featured: post.featured || false,
    meta_title: post.metaTitle || null,
    meta_description: post.metaDescription || null,
    faq_items: post.faqItems || [],
  };
}

const DELETED_NEWS_KEY = 'ahsora_deleted_news_ids';

export function getDeletedNewsIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(DELETED_NEWS_KEY);
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch {
    return new Set();
  }
}

export function markNewsIdDeleted(id: string) {
  if (typeof window === 'undefined') return;
  try {
    const ids = getDeletedNewsIds();
    ids.add(id);
    localStorage.setItem(DELETED_NEWS_KEY, JSON.stringify(Array.from(ids)));
  } catch (e) {
    console.warn('Failed to record deleted news id:', e);
  }
}

export function unmarkNewsIdDeleted(id: string) {
  if (typeof window === 'undefined') return;
  try {
    const ids = getDeletedNewsIds();
    ids.delete(id);
    localStorage.setItem(DELETED_NEWS_KEY, JSON.stringify(Array.from(ids)));
  } catch (e) { }
}

export async function syncSingleNewsPostToSupabase(post: NewsItem): Promise<boolean> {
  try {
    // 1. Direct Supabase client upsert
    const supabase = createClient();
    const payload = toSupabaseNewsPayload(post);
    const { error } = await supabase.from('news_posts').upsert(payload);
    if (!error) {
      return true;
    }
    // Retry with core columns if optional columns failed
    const { meta_title, meta_description, faq_items, ...corePayload } = payload;
    const { error: coreErr } = await supabase.from('news_posts').upsert(corePayload);
    if (!coreErr) {
      return true;
    }
    console.warn('Supabase client news upload warning, trying API route:', error.message);
  } catch (err) {
    console.warn('Supabase client upload exception, trying API route:', err);
  }

  // 2. Server API route backup with service role key
  try {
    const res = await fetch('/api/admin/news', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'upsert', post }),
    });
    return res.ok;
  } catch (apiErr) {
    console.warn('API route news upload warning:', apiErr);
    return false;
  }
}

export async function syncNewsFromSupabase(): Promise<NewsItem[]> {
  if (shouldSkipSync('news')) return getNewsPosts();
  if (pendingSyncs['news']) return (await pendingSyncs['news']) as NewsItem[];

  const p = (async () => {
    try {
      const deletedIds = getDeletedNewsIds();
      const localPosts = getNewsPosts();
      const localMap = new Map(localPosts.map((lp) => [lp.id, lp]));
      let rawData: any[] = [];

      // 1. Try direct Supabase query
      try {
        const supabase = createClient();
        const { data, error } = await supabase.from('news_posts').select('*').order('created_at', { ascending: false });
        if (!error && Array.isArray(data) && data.length > 0) {
          rawData = data;
        }
      } catch (clientErr) {
        console.warn('Client Supabase news fetch notice:', clientErr);
      }

      // 2. Fallback to server API route if client query returned nothing
      if (rawData.length === 0) {
        try {
          const apiRes = await fetch('/api/admin/news', { cache: 'no-store' });
          if (apiRes.ok) {
            const json = await apiRes.json();
            if (json.success && Array.isArray(json.posts) && json.posts.length > 0) {
              rawData = json.posts;
            }
          }
        } catch (apiErr) {
          console.warn('API route news fetch notice:', apiErr);
        }
      }

      if (rawData.length > 0) {
        const remoteIds = new Set<string>();
        const remotePosts: NewsItem[] = rawData
          .map((item: any) => {
            remoteIds.add(item.id);
            const localMatch = localMap.get(item.id);
            const { content, indexes: embeddedIndexes } = extractContentAndIndexes(item.content || '');
            // Preserve local content if local has embedded images that haven't finished syncing or if remote content is empty
            const finalContent =
              localMatch && localMatch.content && localMatch.content.includes('<img') && !content.includes('<img')
                ? localMatch.content
                : content;
            return {
              id: item.id,
              title: item.title,
              slug: item.slug,
              excerpt: item.excerpt,
              content: finalContent,
              category: item.category,
              author: item.author,
              date: item.date,
              readTime: item.read_time,
              imageUrl: item.image_url || localMatch?.imageUrl,
              featured: item.featured,
              metaTitle: item.meta_title || localMatch?.metaTitle || undefined,
              metaDescription: item.meta_description || localMatch?.metaDescription || undefined,
              faqItems: Array.isArray(item.faq_items) && item.faq_items.length > 0 ? item.faq_items : localMatch?.faqItems,
              indexes: Array.isArray(item.indexes) && item.indexes.length > 0 ? item.indexes : (embeddedIndexes || localMatch?.indexes),
            };
          })
          .filter((p) => !deletedIds.has(p.id));

        // Preserve any newly created local posts not yet present in remote
        const unsyncedLocal = localPosts.filter(
          (lp) => !remoteIds.has(lp.id) && !deletedIds.has(lp.id) && !INITIAL_NEWS.some((init) => init.id === lp.id)
        );
        const mergedPosts = [...unsyncedLocal, ...remotePosts];

        saveNewsPosts(mergedPosts);
        markSynced('news');
        return mergedPosts;
      }
    } catch (e) {
      console.warn('Supabase news fetch skipped/fallback to local:', e);
    } finally {
      delete pendingSyncs['news'];
    }
    markSynced('news');
    return getNewsPosts();
  })();

  pendingSyncs['news'] = p;
  return p;
}

export function addNewsPost(post: Omit<NewsItem, 'id'>): NewsItem {
  const posts = getNewsPosts();
  const newPost: NewsItem = {
    ...post,
    id: `news-${Date.now()}`,
  };
  unmarkNewsIdDeleted(newPost.id);
  const updated = [newPost, ...posts];
  saveNewsPosts(updated);
  invalidateCmsCache('news');

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('ahsora_cms_news_updated', { detail: newPost }));
    window.dispatchEvent(new Event('storage'));
    syncSingleNewsPostToSupabase(newPost);
  }

  return newPost;
}

export async function addNewsPostAsync(post: Omit<NewsItem, 'id'>): Promise<NewsItem> {
  const created = addNewsPost(post);
  await syncSingleNewsPostToSupabase(created);
  return created;
}

export function updateNewsPost(updatedPost: NewsItem): NewsItem {
  unmarkNewsIdDeleted(updatedPost.id);
  const posts = getNewsPosts();
  const index = posts.findIndex((p) => p.id === updatedPost.id);
  const updated = index !== -1
    ? posts.map((p) => (p.id === updatedPost.id ? updatedPost : p))
    : [updatedPost, ...posts];
  saveNewsPosts(updated);
  invalidateCmsCache('news');

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('ahsora_cms_news_updated', { detail: updatedPost }));
    window.dispatchEvent(new Event('storage'));
    syncSingleNewsPostToSupabase(updatedPost);
  }

  return updatedPost;
}

export async function updateNewsPostAsync(updatedPost: NewsItem): Promise<NewsItem> {
  const res = updateNewsPost(updatedPost);
  await syncSingleNewsPostToSupabase(res);
  return res;
}

export function deleteNewsPost(id: string) {
  markNewsIdDeleted(id);
  const posts = getNewsPosts().filter((p) => p.id !== id);
  saveNewsPosts(posts);
  invalidateCmsCache('news');

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('ahsora_cms_news_updated', { detail: { deletedId: id } }));
    window.dispatchEvent(new Event('storage'));

    // 1. Direct Supabase client delete
    try {
      const supabase = createClient();
      supabase.from('news_posts').delete().eq('id', id).then(({ error }) => {
        if (error) console.warn('Supabase news delete warning:', error.message);
      });
    } catch (e) { }

    // 2. Server API route delete backup with service role
    fetch('/api/admin/news', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete', id }),
    }).catch((err) => console.warn('Server news delete notice:', err));
  }
}

export async function deleteNewsPostAsync(id: string): Promise<boolean> {
  deleteNewsPost(id);
  try {
    const res = await fetch('/api/admin/news', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete', id }),
    });
    return res.ok;
  } catch {
    return true;
  }
}

// ── 2. RESOURCE DOCUMENTS ────────────────────────────────────────────────────

export function getResourceDocuments(): ResourceDocument[] {
  if (typeof window === 'undefined') return INITIAL_DOCUMENTS;
  try {
    const data = localStorage.getItem(DOCS_KEY);
    if (!data) return INITIAL_DOCUMENTS;
    const parsed: ResourceDocument[] = JSON.parse(data);
    const existingIds = new Set(parsed.map((d) => d.id));
    let hasNew = false;
    const merged = [...parsed];
    for (const initDoc of INITIAL_DOCUMENTS) {
      if (!existingIds.has(initDoc.id)) {
        merged.push(initDoc);
        hasNew = true;
      }
    }
    if (hasNew) saveResourceDocuments(merged);
    return merged;
  } catch {
    return INITIAL_DOCUMENTS;
  }
}

export function saveResourceDocuments(docs: ResourceDocument[]) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(DOCS_KEY, JSON.stringify(docs));
  } catch (e) {
    console.error('Failed to save documents locally:', e);
  }
}

export async function syncDocumentsFromSupabase(): Promise<ResourceDocument[]> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase.from('resource_documents').select('*').order('created_at', { ascending: false });
    if (!error && data && data.length > 0) {
      const formatted: ResourceDocument[] = data.map((item: any) => ({
        id: item.id,
        title: item.title,
        description: item.description,
        category: item.category,
        format: item.format,
        fileUrl: item.file_url,
        fileSize: item.file_size,
        downloadsCount: item.downloads_count || 0,
        dateAdded: item.date_added,
      }));
      saveResourceDocuments(formatted);
      return formatted;
    }
  } catch (e) {
    console.warn('Supabase documents fetch skipped/fallback:', e);
  }
  return getResourceDocuments();
}

export function addResourceDocument(doc: Omit<ResourceDocument, 'id' | 'dateAdded' | 'downloadsCount'>): ResourceDocument {
  const docs = getResourceDocuments();
  const newDoc: ResourceDocument = {
    ...doc,
    id: `doc-${Date.now()}`,
    downloadsCount: 0,
    dateAdded: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
  };
  const updated = [newDoc, ...docs];
  saveResourceDocuments(updated);

  if (typeof window !== 'undefined') {
    const supabase = createClient();
    supabase.from('resource_documents').insert({
      id: newDoc.id,
      title: newDoc.title,
      description: newDoc.description,
      category: newDoc.category,
      format: newDoc.format,
      file_url: newDoc.fileUrl,
      file_size: newDoc.fileSize,
      downloads_count: 0,
      date_added: newDoc.dateAdded,
    }).then(({ error }) => {
      if (error) console.warn('Supabase document insert warning:', error.message);
    });
  }

  return newDoc;
}

export function deleteResourceDocument(id: string) {
  const docs = getResourceDocuments().filter((d) => d.id !== id);
  saveResourceDocuments(docs);

  if (typeof window !== 'undefined') {
    const supabase = createClient();
    supabase.from('resource_documents').delete().eq('id', id).then(({ error }) => {
      if (error) console.warn('Supabase document delete warning:', error.message);
    });
  }
}

// ── 3. TICKER / MOVING STRIP ITEMS ──────────────────────────────────────────

export function getTickerItems(): TickerItem[] {
  if (typeof window === 'undefined') return INITIAL_TICKER;
  try {
    const data = localStorage.getItem(TICKER_KEY);
    if (!data) return INITIAL_TICKER;
    const parsed: TickerItem[] = JSON.parse(data);
    return Array.isArray(parsed) ? parsed.filter((item) => !item.id?.startsWith('cms_')) : INITIAL_TICKER;
  } catch {
    return INITIAL_TICKER;
  }
}

export function saveTickerItems(items: TickerItem[]) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(TICKER_KEY, JSON.stringify(items));
  } catch (e) {
    console.error('Failed to save ticker items locally:', e);
  }
}

export async function syncTickerFromSupabase(): Promise<TickerItem[]> {
  if (shouldSkipSync('ticker')) return getTickerItems();
  if (pendingSyncs['ticker']) return (await pendingSyncs['ticker']) as TickerItem[];

  const p = (async () => {
    try {
      const supabase = createClient();
      const { data, error } = await supabase.from('ticker_items').select('*').order('created_at', { ascending: true });
      if (!error && data && data.length > 0) {
        const formatted: TickerItem[] = data
          .filter((item: any) => !item.id?.startsWith('cms_'))
          .map((item: any) => ({
            id: item.id,
            text: item.text,
            icon: item.icon || '✨',
          }));
        saveTickerItems(formatted);
        markSynced('ticker');
        return formatted;
      }
    } catch (e) {
      console.warn('Supabase ticker fetch skipped/fallback:', e);
    } finally {
      delete pendingSyncs['ticker'];
    }
    markSynced('ticker');
    return getTickerItems();
  })();

  pendingSyncs['ticker'] = p;
  return p;
}

export function addTickerItem(text: string, icon = '✨'): TickerItem {
  const items = getTickerItems();
  const newItem: TickerItem = { id: `t-${Date.now()}`, text, icon };
  const updated = [...items, newItem];
  saveTickerItems(updated);
  invalidateCmsCache('ticker');

  if (typeof window !== 'undefined') {
    const supabase = createClient();
    supabase.from('ticker_items').insert({
      id: newItem.id,
      text: newItem.text,
      icon: newItem.icon,
    }).then(({ error }) => {
      if (error) console.warn('Supabase ticker insert warning:', error.message);
    });
  }

  return newItem;
}

export function deleteTickerItem(id: string) {
  const items = getTickerItems().filter((t) => t.id !== id);
  saveTickerItems(items);
  invalidateCmsCache('ticker');

  if (typeof window !== 'undefined') {
    const supabase = createClient();
    supabase.from('ticker_items').delete().eq('id', id).then(({ error }) => {
      if (error) console.warn('Supabase ticker delete warning:', error.message);
    });
  }
}

const HOME_TICKER_SPEED_KEY = 'ahsora_cms_home_ticker_speed';
export const DEFAULT_HOME_TICKER_SPEED = 34;

export function getHomeTickerSpeed(): number {
  if (typeof window === 'undefined') return DEFAULT_HOME_TICKER_SPEED;
  try {
    const val = localStorage.getItem(HOME_TICKER_SPEED_KEY);
    if (!val) return DEFAULT_HOME_TICKER_SPEED;
    const num = Number(val);
    return !isNaN(num) && num > 0 ? num : DEFAULT_HOME_TICKER_SPEED;
  } catch {
    return DEFAULT_HOME_TICKER_SPEED;
  }
}

export function saveHomeTickerSpeed(speed: number) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(HOME_TICKER_SPEED_KEY, String(speed));
  } catch (e) {
    console.error('Failed to save home ticker speed locally:', e);
  }
}

export function updateHomeTickerSpeed(speed: number) {
  saveHomeTickerSpeed(speed);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('ahsora_cms_home_ticker_speed_updated', { detail: speed }));
  }
}

// ── 3B. STUDENT PORTAL MOVING STRIP (ADMIN CONTROLLED) ─────────────────────────

export interface PortalTickerConfig {
  isActive: boolean;
  speedSeconds: number;
  bgStyle: 'emerald' | 'dark' | 'slate';
  items: TickerItem[];
}

const PORTAL_TICKER_KEY = 'ahsora_cms_portal_ticker';

const INITIAL_PORTAL_TICKER: PortalTickerConfig = {
  isActive: true,
  speedSeconds: 22,
  bgStyle: 'emerald',
  items: [
    { id: 'pt-1', text: '🎓 Full-Length IMAT 2027 CBT Mock Test #12 is now live in Mock Exams!', icon: '🎯' },
    { id: 'pt-2', text: '💡 Study Tip: Review your personal Mistakes Tracker weekly to prevent repeat errors.', icon: '💡' },
    { id: 'pt-3', text: '📅 Live Chemistry Question Solving Masterclass this Saturday at 4:00 PM CET.', icon: '📅' },
    { id: 'pt-4', text: '🏆 2,800+ Verified Practice Questions with Step-by-Step Video Explanations active.', icon: '🏆' },
    { id: 'pt-5', text: '⚡ MedPath Elite: Senior Doctor mentor advisory session slots open for booking.', icon: '⚡' },
    { id: 'pt-6', text: '📚 High-yield Biology mindmaps updated in your Document Vault & Resources.', icon: '📚' },
  ],
};

export function getPortalTickerConfig(): PortalTickerConfig {
  if (typeof window === 'undefined') return INITIAL_PORTAL_TICKER;
  try {
    const data = localStorage.getItem(PORTAL_TICKER_KEY);
    if (!data) return INITIAL_PORTAL_TICKER;
    const parsed = JSON.parse(data);
    return parsed;
  } catch {
    return INITIAL_PORTAL_TICKER;
  }
}

export function savePortalTickerConfig(config: PortalTickerConfig) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PORTAL_TICKER_KEY, JSON.stringify(config));
  } catch (e) {
    console.error('Failed to save portal ticker config locally:', e);
  }
}

export async function syncPortalTickerFromSupabase(): Promise<PortalTickerConfig> {
  try {
    if (typeof window !== 'undefined') {
      const res = await fetch(`/api/cms/portal-ticker?t=${Date.now()}`, { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        if (json?.success && json.config) {
          const parsed: PortalTickerConfig = json.config;
          savePortalTickerConfig(parsed);
          return parsed;
        }
      }
    }
    const supabase = createClient();
    const { data, error } = await supabase.from('site_content').select('imat_ticker_config').eq('id', 2).maybeSingle();
    if (!error && data && data.imat_ticker_config) {
      const parsed: PortalTickerConfig = data.imat_ticker_config;
      savePortalTickerConfig(parsed);
      return parsed;
    }
  } catch (e) {
    console.warn('Supabase portal ticker fetch skipped/fallback:', e);
  }
  return getPortalTickerConfig();
}

export function updatePortalTickerConfig(config: PortalTickerConfig) {
  savePortalTickerConfig(config);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('ahsora_cms_portal_ticker_updated', { detail: config }));
    fetch('/api/cms/portal-ticker', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ config }),
    }).catch((err) => {
      console.warn('Portal ticker API save notice:', err);
    });
  }
}

export function addPortalTickerItem(text: string, icon = '📢'): PortalTickerConfig {
  const current = getPortalTickerConfig();
  const newItem: TickerItem = { id: `pt-${Date.now()}`, text, icon };
  const updated: PortalTickerConfig = {
    ...current,
    items: [...current.items, newItem],
  };
  updatePortalTickerConfig(updated);
  return updated;
}

export function deletePortalTickerItem(id: string): PortalTickerConfig {
  const current = getPortalTickerConfig();
  const updated: PortalTickerConfig = {
    ...current,
    items: current.items.filter((item) => item.id !== id),
  };
  updatePortalTickerConfig(updated);
  return updated;
}

// ── 3b. IMAT PAGE MOVING STRIP (ADMIN CMS CONTROL) ───────────────────────────
const IMAT_TICKER_KEY = 'ahsora_cms_imat_ticker';

const INITIAL_IMAT_TICKER: PortalTickerConfig = {
  isActive: true,
  speedSeconds: 45,
  bgStyle: 'emerald',
  items: [
    { id: 'it-1', text: '🚨 Official IMAT 2027 Registration opens on Universitaly.it in July 2027.', icon: '🚨' },
    { id: 'it-2', text: '📅 Global Examination Date: Conducted simultaneously worldwide mid-September 2027.', icon: '📅' },
    { id: 'it-3', text: '🏆 Ahsora Academy Highest IMAT Score: 84.7 / 90 points (Top 0.1% nationally).', icon: '🏆' },
    { id: 'it-4', text: '🏛️ 100% English-taught Medicine & Surgery degrees across 16+ Italian public universities.', icon: '🏛️' },
    { id: 'it-5', text: '⚡ New Florence (UniFI) & Padua MedTech medical degree cohorts active for admissions.', icon: '⚡' },
    { id: 'it-6', text: '💶 Public tuition fees €156 – €4,000/yr based on ISEE + Regional DSU scholarships up to €8,500/yr.', icon: '💶' },
  ],
};

export function getImatTickerConfig(): PortalTickerConfig {
  if (typeof window === 'undefined') return INITIAL_IMAT_TICKER;
  try {
    const data = localStorage.getItem(IMAT_TICKER_KEY);
    if (!data) return INITIAL_IMAT_TICKER;
    const parsed = JSON.parse(data);
    return parsed;
  } catch {
    return INITIAL_IMAT_TICKER;
  }
}

export function saveImatTickerConfig(config: PortalTickerConfig) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(IMAT_TICKER_KEY, JSON.stringify(config));
  } catch (e) {
    console.error('Failed to save IMAT ticker config locally:', e);
  }
}

export async function syncImatTickerFromSupabase(): Promise<PortalTickerConfig> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase.from('site_content').select('*').eq('id', 1).single();
    if (!error && data && data.imat_ticker_config) {
      const parsed: PortalTickerConfig = data.imat_ticker_config;
      saveImatTickerConfig(parsed);
      return parsed;
    }
  } catch (e) {
    console.warn('Supabase IMAT ticker fetch skipped/fallback:', e);
  }
  return getImatTickerConfig();
}

export function updateImatTickerConfig(config: PortalTickerConfig) {
  saveImatTickerConfig(config);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('ahsora_cms_imat_ticker_updated', { detail: config }));
    const supabase = createClient();
    const portalTicker = getPortalTickerConfig();
    supabase.from('site_content').update({
      imat_ticker_config: { ...config, portalTicker },
      updated_at: new Date().toISOString(),
    }).eq('id', 1).then(({ error }) => {
      if (error) console.warn('Supabase IMAT ticker update notice:', error.message);
    });
  }
}

export function addImatTickerItem(text: string, icon = '📢'): PortalTickerConfig {
  const current = getImatTickerConfig();
  const newItem: TickerItem = { id: `it-${Date.now()}`, text, icon };
  const updated: PortalTickerConfig = {
    ...current,
    items: [...current.items, newItem],
  };
  updateImatTickerConfig(updated);
  return updated;
}

export function deleteImatTickerItem(id: string): PortalTickerConfig {
  const current = getImatTickerConfig();
  const updated: PortalTickerConfig = {
    ...current,
    items: current.items.filter((item) => item.id !== id),
  };
  updateImatTickerConfig(updated);
  return updated;
}

// ── 4. DYNAMIC PACKAGE PRICING & DISCOUNTS ───────────────────────────────────

export function getDynamicPackagePrices(): DynamicPackagePrice[] {
  if (typeof window === 'undefined') return INITIAL_PACKAGE_PRICES;
  try {
    const data = localStorage.getItem(PRICES_KEY);
    return data ? JSON.parse(data) : INITIAL_PACKAGE_PRICES;
  } catch {
    return INITIAL_PACKAGE_PRICES;
  }
}

export function saveDynamicPackagePrices(prices: DynamicPackagePrice[]) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PRICES_KEY, JSON.stringify(prices));
  } catch (e) {
    console.error('Failed to save prices locally:', e);
  }
}

export async function syncPricesFromSupabase(): Promise<DynamicPackagePrice[]> {
  if (shouldSkipSync('prices')) return getDynamicPackagePrices();
  if (pendingSyncs['prices']) return (await pendingSyncs['prices']) as DynamicPackagePrice[];

  const p = (async () => {
    try {
      const supabase = createClient();

      // 1. Fetch package prices from Supabase
      const { data, error } = await supabase.from('package_prices').select('*');

      // 2. Fetch cross-device availability config from Supabase
      let availabilityMap: Record<string, { isAvailable: boolean; disabledNotice?: string }> = {};
      try {
        const { data: availRow } = await supabase
          .from('ticker_items')
          .select('text')
          .eq('id', 'cms_package_availability')
          .maybeSingle();
        if (availRow && availRow.text) {
          availabilityMap = JSON.parse(availRow.text);
        }
      } catch (err) {
        console.warn('Could not read package availability config from Supabase:', err);
      }

      // Always apply availabilityMap to local state if present
      if (Object.keys(availabilityMap).length > 0) {
        const currentPrices = getDynamicPackagePrices();
        let changed = false;
        const merged = currentPrices.map((p) => {
          const cfg = availabilityMap[p.id];
          if (cfg && typeof cfg.isAvailable === 'boolean') {
            if (p.isAvailable !== cfg.isAvailable || (cfg.disabledNotice && p.disabledNotice !== cfg.disabledNotice)) {
              changed = true;
              return {
                ...p,
                isAvailable: cfg.isAvailable,
                disabledNotice: cfg.disabledNotice || p.disabledNotice,
              };
            }
          }
          return p;
        });
        if (changed) {
          saveDynamicPackagePrices(merged);
        }
      }

      if (!error && data && data.length > 0) {
        const localPrices = getDynamicPackagePrices();
        const localMap = new Map(localPrices.map((p) => [p.id, p]));

        const formatted: DynamicPackagePrice[] = data.map((item: any) => {
          const availConfig = availabilityMap[item.id];
          const localItem = localMap.get(item.id);

          let isAvailable = true;
          let disabledNotice = item.disabled_notice || undefined;

          if (availConfig && typeof availConfig.isAvailable === 'boolean') {
            isAvailable = availConfig.isAvailable;
            if (availConfig.disabledNotice) disabledNotice = availConfig.disabledNotice;
          } else if (typeof item.is_available === 'boolean') {
            isAvailable = item.is_available;
          } else if (localItem && typeof localItem.isAvailable === 'boolean') {
            isAvailable = localItem.isAvailable;
            if (localItem.disabledNotice) disabledNotice = localItem.disabledNotice;
          }

          return {
            id: item.id,
            name: item.name,
            price: item.price,
            numericPrice: Number(item.numeric_price),
            originalPrice: item.original_price,
            numericOriginalPrice: item.numeric_original_price ? Number(item.numeric_original_price) : undefined,
            discountBadge: item.discount_badge,
            isDiscountActive: item.is_discount_active ?? true,
            isAvailable,
            disabledNotice,
          };
        });

        saveDynamicPackagePrices(formatted);
        markSynced('prices');
        return formatted;
      }
    } catch (e) {
      console.warn('Supabase package prices fetch skipped/fallback:', e);
    } finally {
      delete pendingSyncs['prices'];
    }
    markSynced('prices');
    return getDynamicPackagePrices();
  })();

  pendingSyncs['prices'] = p;
  return p;
}

export function updatePackagePricing(
  id: string,
  price: string,
  numericPrice: number,
  originalPrice?: string,
  numericOriginalPrice?: number,
  discountBadge?: string,
  isDiscountActive = true,
  isAvailable = true,
  disabledNotice?: string
) {
  const derivedNumeric = (numericPrice && numericPrice > 0)
    ? numericPrice
    : Number(String(price).replace(/[^0-9.]/g, '')) || 0;

  const derivedOriginalNumeric = (numericOriginalPrice && numericOriginalPrice > 0)
    ? numericOriginalPrice
    : originalPrice ? Number(String(originalPrice).replace(/[^0-9.]/g, '')) || undefined : undefined;

  const prices = getDynamicPackagePrices();
  const updated = prices.map((p) => {
    if (p.id === id) {
      return {
        ...p,
        price,
        numericPrice: derivedNumeric,
        originalPrice,
        numericOriginalPrice: derivedOriginalNumeric,
        discountBadge,
        isDiscountActive,
        isAvailable: isAvailable !== undefined ? isAvailable : (p.isAvailable ?? true),
        disabledNotice: disabledNotice !== undefined ? disabledNotice : p.disabledNotice,
      };
    }
    return p;
  });
  saveDynamicPackagePrices(updated);
  invalidateCmsCache('prices');

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('ahsora_cms_prices_updated', { detail: updated }));
    window.dispatchEvent(new CustomEvent('ahsora_cms_package_availability_updated', { detail: updated }));
    window.dispatchEvent(new Event('storage'));

    const supabase = createClient();
    const target = updated.find((p) => p.id === id);
    if (target) {
      // 1. Try full upsert with availability columns
      supabase.from('package_prices').upsert({
        id: target.id,
        name: target.name,
        price: target.price,
        numeric_price: target.numericPrice,
        original_price: target.originalPrice || null,
        numeric_original_price: target.numericOriginalPrice || null,
        discount_badge: target.discountBadge || null,
        is_discount_active: target.isDiscountActive,
        is_available: target.isAvailable ?? true,
        disabled_notice: target.disabledNotice || null,
        updated_at: new Date().toISOString(),
      }).then(({ error }) => {
        if (error) {
          // 2. Fallback upsert without is_available/disabled_notice if table schema lacks them
          supabase.from('package_prices').upsert({
            id: target.id,
            name: target.name,
            price: target.price,
            numeric_price: target.numericPrice,
            original_price: target.originalPrice || null,
            numeric_original_price: target.numericOriginalPrice || null,
            discount_badge: target.discountBadge || null,
            is_discount_active: target.isDiscountActive,
            updated_at: new Date().toISOString(),
          }).then(({ error: baseErr }) => {
            if (baseErr) console.warn('Supabase base pricing upsert warning:', baseErr.message);
          });
        }
      });
    }
  }
}

export function togglePackageAvailability(id: string, isAvailable: boolean, notice?: string) {
  const prices = getDynamicPackagePrices();
  const updated = prices.map((p) => {
    if (p.id === id) {
      return {
        ...p,
        isAvailable,
        disabledNotice: notice !== undefined ? notice : (!isAvailable ? 'Registration Temporarily Paused' : undefined),
      };
    }
    return p;
  });
  saveDynamicPackagePrices(updated);
  invalidateCmsCache('prices');

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('ahsora_cms_prices_updated', { detail: updated }));
    window.dispatchEvent(new CustomEvent('ahsora_cms_package_availability_updated', { detail: updated }));
    window.dispatchEvent(new Event('storage'));

    // Build full availability map to persist to Supabase across all devices
    const availMap: Record<string, { isAvailable: boolean; disabledNotice?: string }> = {};
    for (const p of updated) {
      availMap[p.id] = {
        isAvailable: p.isAvailable !== false,
        disabledNotice: p.disabledNotice,
      };
    }

    const supabase = createClient();

    // 1. Cross-device storage in ticker_items (always accessible via anon key)
    supabase.from('ticker_items').upsert({
      id: 'cms_package_availability',
      text: JSON.stringify(availMap),
      icon: 'SYS_CONFIG',
    }).then(({ error }) => {
      if (error) console.warn('Supabase package availability ticker config notice:', error.message);
    });

    // 2. Attempt native column upsert
    const target = updated.find((p) => p.id === id);
    if (target) {
      supabase.from('package_prices').upsert({
        id: target.id,
        name: target.name,
        price: target.price,
        numeric_price: target.numericPrice,
        is_available: target.isAvailable,
        disabled_notice: target.disabledNotice || null,
        updated_at: new Date().toISOString(),
      }).then(({ error }) => {
        if (error) console.warn('Supabase package availability column note:', error.message);
      });
    }
  }
}

export function isPackageAvailable(pkgId?: string | null): boolean {
  if (!pkgId) return true;
  const targetId = pkgId === 'ascent' ? 'ascend' : pkgId.toLowerCase().trim();
  const prices = getDynamicPackagePrices();
  const found = prices.find((p) => p.id === targetId || p.name.toLowerCase().includes(targetId) || targetId.includes(p.id));
  if (found) {
    return found.isAvailable !== false;
  }
  return true;
}

export function getPackagePriceDisplay(pkgId: string, fallbackPrice?: string): { price: string; originalPrice?: string | null; badge?: string | null } {
  const targetId = pkgId === 'ascent' ? 'ascend' : pkgId;
  const prices = getDynamicPackagePrices();
  const found = prices.find((p) => p.id === targetId || p.id === pkgId);
  if (found) {
    return {
      price: found.price,
      originalPrice: (found.isDiscountActive ?? true) ? (found.originalPrice || null) : null,
      badge: (found.isDiscountActive ?? true) ? (found.discountBadge || null) : null,
    };
  }
  const defaultSale = targetId === 'ascend' ? '€79' : targetId === 'mastery' ? '€235' : '€699';
  const defaultOrig = targetId === 'ascend' ? '€399' : targetId === 'mastery' ? '€649' : '€999';
  const defaultBadge = targetId === 'ascend' ? '25% OFF' : targetId === 'mastery' ? '23% OFF' : '20% OFF';
  return {
    price: fallbackPrice || defaultSale,
    originalPrice: defaultOrig,
    badge: defaultBadge,
  };
}

// ── 5. SALE OFFER & FLASH PROMO CONFIG ────────────────────────────────────────

export interface SaleOfferConfig {
  isSaleActive: boolean;
  offerTitle: string;
  offerSubtitle: string;
  endDate: string;
  discountBadgeText?: string;
  promoCode?: string;
}

const SALE_OFFER_KEY = 'ahsora_cms_sale_offer';

const INITIAL_SALE_OFFER: SaleOfferConfig = {
  isSaleActive: true,
  offerTitle: '⚡ IMAT 2027 AUTUMN FLASH SALE — UP TO 25% OFF',
  offerSubtitle: 'Enrol today to lock in special discounted pricing with 12 months full portal access!',
  endDate: '2026-10-31T23:59:59',
  discountBadgeText: 'LIMITED TIME OFFER',
  promoCode: 'AUTUMN25',
};

export function getSaleOfferConfig(): SaleOfferConfig {
  if (typeof window === 'undefined') return INITIAL_SALE_OFFER;
  try {
    const data = localStorage.getItem(SALE_OFFER_KEY);
    return data ? JSON.parse(data) : INITIAL_SALE_OFFER;
  } catch {
    return INITIAL_SALE_OFFER;
  }
}

export function saveSaleOfferConfig(config: SaleOfferConfig) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SALE_OFFER_KEY, JSON.stringify(config));
  } catch (e) {
    console.error('Failed to save sale offer locally:', e);
  }
}

export async function syncSaleOfferFromSupabase(): Promise<SaleOfferConfig> {
  if (shouldSkipSync('sale_offer')) return getSaleOfferConfig();
  if (pendingSyncs['sale_offer']) return (await pendingSyncs['sale_offer']) as SaleOfferConfig;

  const p = (async () => {
    try {
      const supabase = createClient();

      // 1. Fetch from cross-device ticker_items store (accessible by anon key on all devices)
      try {
        const { data: offerRow } = await supabase
          .from('ticker_items')
          .select('text')
          .eq('id', 'cms_sale_offer_config')
          .maybeSingle();
        if (offerRow && offerRow.text) {
          const parsed: SaleOfferConfig = JSON.parse(offerRow.text);
          saveSaleOfferConfig(parsed);
          markSynced('sale_offer');
          return parsed;
        }
      } catch (err) {
        console.warn('Could not read offer config from ticker_items:', err);
      }

      // 2. Fallback to site_content table
      const { data, error } = await supabase.from('site_content').select('*').eq('id', 1).single();
      if (!error && data && data.sale_offer_config) {
        const parsed: SaleOfferConfig = data.sale_offer_config;
        saveSaleOfferConfig(parsed);
        markSynced('sale_offer');
        return parsed;
      }
    } catch (e) {
      console.warn('Supabase sale offer fetch skipped/fallback:', e);
    } finally {
      delete pendingSyncs['sale_offer'];
    }
    markSynced('sale_offer');
    return getSaleOfferConfig();
  })();

  pendingSyncs['sale_offer'] = p;
  return p;
}

export function updateSaleOfferConfig(config: SaleOfferConfig) {
  saveSaleOfferConfig(config);
  invalidateCmsCache('sale_offer');
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('ahsora_cms_sale_offer_updated', { detail: config }));
    window.dispatchEvent(new Event('storage'));

    const supabase = createClient();

    // 1. Persist to cross-device ticker_items table so changes appear on mobile devices immediately
    supabase.from('ticker_items').upsert({
      id: 'cms_sale_offer_config',
      text: JSON.stringify(config),
      icon: 'SYS_CONFIG',
    }).then(({ error }) => {
      if (error) console.warn('Supabase offer config ticker upsert notice:', error.message);
    });

    // 2. Also attempt site_content column upsert
    supabase.from('site_content').upsert({
      id: 1,
      sale_offer_config: config,
      updated_at: new Date().toISOString(),
    }).then(({ error }) => {
      if (error) console.warn('Supabase sale offer column upsert note:', error.message);
    });
  }
}
