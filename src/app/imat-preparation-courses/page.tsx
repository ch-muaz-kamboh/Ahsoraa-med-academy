import { Metadata } from 'next';
import CoursesContent from '../courses/CoursesContent';
import { SITE_URL } from '@/lib/seo-constants';

export const metadata: Metadata = {
  title: 'IMAT Preparation Courses & Mock Exams | Ahsora',
  description: 'Prepare for the IMAT with Ahsora Meds Academy starting from €79 (Ascend €79, Mastery €235, MedPath Elite €699). Self-paced study, live classes, and exact +1.5/-0.4 mock exam engine.',
  alternates: {
    canonical: `${SITE_URL}/imat-preparation-courses`,
  },
  openGraph: {
    title: 'IMAT Preparation Courses & Mock Exams | Ahsora',
    description: 'Prepare for the IMAT with Ahsora Meds Academy starting from €79 (Ascend €79, Mastery €235, MedPath Elite €699). Self-paced study, live classes, and exact +1.5/-0.4 mock exam engine.',
    url: `${SITE_URL}/imat-preparation-courses`,
    type: 'website',
  },
};

export default function IMATPreparationCoursesPage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Home',
            item: `${SITE_URL}/`
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'IMAT Preparation Courses',
            item: `${SITE_URL}/imat-preparation-courses`
          }
        ]
      },
      {
        '@type': 'Product',
        name: 'Ahsora IMAT Preparation Courses & Mock Exam Engine',
        description: 'Elite IMAT preparation courses: Ascend, Mastery, and MedPath Elite tiers with custom mock test scoring.',
        brand: {
          '@type': 'Brand',
          name: 'Ahsora Meds Academy'
        },
        offers: {
          '@type': 'AggregateOffer',
          priceCurrency: 'EUR',
          lowPrice: '79',
          highPrice: '699',
          offerCount: '3'
        }
      }
    ]
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <CoursesContent />
    </>
  );
}
