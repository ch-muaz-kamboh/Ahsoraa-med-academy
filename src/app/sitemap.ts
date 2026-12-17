import { MetadataRoute } from 'next';
import { createClient } from '@supabase/supabase-js';
import { SITE_URL } from '@/lib/seo-constants';
import { mockUniversities } from '@/lib/mock-data';

export const dynamic = 'force-dynamic';
export const revalidate = 60;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const currentDate = new Date().toISOString();

  // Core Pillar Pages
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${SITE_URL}`,
      lastModified: currentDate,
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${SITE_URL}/imat-exam-guide`,
      lastModified: currentDate,
      changeFrequency: 'weekly',
      priority: 0.95,
    },
    {
      url: `${SITE_URL}/imat-preparation-courses`,
      lastModified: currentDate,
      changeFrequency: 'weekly',
      priority: 0.95,
    },
    {
      url: `${SITE_URL}/medical-universities-italy`,
      lastModified: currentDate,
      changeFrequency: 'weekly',
      priority: 0.95,
    },
    {
      url: `${SITE_URL}/medical-universities-italy/scholarships`,
      lastModified: currentDate,
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/imat-past-papers-and-resources`,
      lastModified: currentDate,
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/imat-news-and-updates`,
      lastModified: currentDate,
      changeFrequency: 'daily',
      priority: 0.85,
    },
    {
      url: `${SITE_URL}/about`,
      lastModified: currentDate,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/contact`,
      lastModified: currentDate,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/visa`,
      lastModified: currentDate,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/mock-tests`,
      lastModified: currentDate,
      changeFrequency: 'weekly',
      priority: 0.85,
    },
    {
      url: `${SITE_URL}/free-imat-mock-test`,
      lastModified: currentDate,
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/licensing-exams`,
      lastModified: currentDate,
      changeFrequency: 'monthly',
      priority: 0.75,
    },
    {
      url: `${SITE_URL}/admissions-disclaimer`,
      lastModified: currentDate,
      changeFrequency: 'yearly',
      priority: 0.4,
    },
    {
      url: `${SITE_URL}/privacy`,
      lastModified: currentDate,
      changeFrequency: 'yearly',
      priority: 0.4,
    },
    {
      url: `${SITE_URL}/terms`,
      lastModified: currentDate,
      changeFrequency: 'yearly',
      priority: 0.4,
    },
    {
      url: `${SITE_URL}/refund-policy`,
      lastModified: currentDate,
      changeFrequency: 'yearly',
      priority: 0.4,
    },
  ];

  // Dynamic University Pages
  const universityRoutes: MetadataRoute.Sitemap = mockUniversities.map((uni) => ({
    url: `${SITE_URL}/medical-universities-italy/${uni.slug || uni.id}`,
    lastModified: currentDate,
    changeFrequency: 'weekly',
    priority: 0.85,
  }));

  // Dynamic Known News / Guide Slugs + Live Supabase CMS Blog Posts
  const fallbackNewsSlugs = [
    'admissions-open-italy-2027',
    'score-60-plus-imat-guide',
    'top-5-italian-universities-2027',
    '12-week-imat-study-plan',
    'after-imat-global-licensing',
    'student-visa-guide-italy-2027',
  ];

  const slugMap = new Map<string, string>();
  fallbackNewsSlugs.forEach((slug) => slugMap.set(slug, currentDate));

  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://couhzxvhzdipbffrkerf.supabase.co';
    const supabaseKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      '';
    if (supabaseUrl && supabaseKey) {
      const supabase = createClient(supabaseUrl, supabaseKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const { data: cmsPosts } = await supabase
        .from('news_posts')
        .select('slug, created_at')
        .order('created_at', { ascending: false });

      if (cmsPosts && Array.isArray(cmsPosts)) {
        for (const post of cmsPosts) {
          if (post.slug) {
            slugMap.set(post.slug, post.created_at || currentDate);
          }
        }
      }
    }
  } catch (err) {
    console.warn('Sitemap dynamic blog fetch fallback note:', err);
  }

  const newsRoutes: MetadataRoute.Sitemap = Array.from(slugMap.entries()).map(([slug, lastMod]) => ({
    url: `${SITE_URL}/imat-news-and-updates/${slug}`,
    lastModified: lastMod,
    changeFrequency: 'weekly',
    priority: 0.85,
  }));

  return [...staticRoutes, ...universityRoutes, ...newsRoutes];
}
