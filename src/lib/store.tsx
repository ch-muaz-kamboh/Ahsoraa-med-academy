"use client";
import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import {
  UserRole,
  Profile,
  Lead,
  TestAttempt,
  StudentDocument,
  DoubtItem,
  Course,
  ScheduleItem,
  RecordedLecture,
  LibraryResource,
  StudentMistake,
  StaffProfile,
  StaffRole,
  StaffPermission,
  StaffAccountStatus,
  StaffAccountRequest,
  LiveClassAttendance,
  MockVersionSnapshot,
  StaffQuestion,
  PublishingStatus,
} from '@/types';

import {
  mockCurrentUser,
  mockCourses,
  mockLeads,
  mockStudentDocuments,
  mockDoubts,
  mockSchedules,
  mockRecordedLectures,
  mockLibraryResources,
  mockStudentMistakes,
} from './mock-data';
import {
  getStudentPackageMapping,
  saveStudentPackageMapping,
  getPackageByIdOrName,
} from './packages';
import {
  safeSaveDocumentsToLocalStorage,
  saveDocumentFile,
  deleteDocumentFile,
} from './document-storage';

export interface LiveTestSession {
  testId: string;
  testTitle: string;
  startedAt: string;
  isLive: boolean;
}

export type MedpathStageStatus =
  | 'pending'
  | 'in_progress'
  | 'completed'
  | 'rejected'
  | 'approved'
  | 'reviewed'
  | 'missing_documents'
  | 'applied'
  | 'secured_medical_seat';

export interface MedpathStageDetail {
  status: string;
  decision?: string;
  appliedDate?: string;
  actionDate?: string;
  reviewerName?: string;
  responsiblePerson?: string;
  comments?: string;
  updatedAt?: string;
}

export interface MedpathEliteStudent {
  id: string;
  studentId: string;
  studentName: string;
  email: string;
  phone?: string;
  enrollmentNumber?: string;
  targetUniversity?: string;
  country?: string;
  registeredAt: string;
  stages: Record<string, any>;
  documents?: StudentDocument[];
}

interface AppContextType {
  currentRole: UserRole;
  setRole: (role: UserRole) => void;
  currentUser: Profile;
  courses: Course[];
  leads: Lead[];
  addLead: (lead: Omit<Lead, 'id' | 'leadCode' | 'createdAt' | 'leadScore'>) => void;
  updateLeadStage: (id: string, stage: Lead['stage']) => void;
  // Documents
  documents: StudentDocument[];
  addDocument: (doc: Omit<StudentDocument, 'id' | 'uploadedAt' | 'version'>) => void;
  updateDocStatus: (id: string, status: StudentDocument['status'], note?: string) => void;
  deleteDocument: (id: string) => void;
  doubts: DoubtItem[];
  addDoubt: (doubt: Omit<DoubtItem, 'id' | 'createdAt' | 'status' | 'studentName'>) => void;
  answerDoubt: (doubtId: string, answerText: string) => void;
  testAttempts: TestAttempt[];
  recordTestAttempt: (attempt: TestAttempt) => void;
  toggleLessonCompletion: (courseId: string, lessonId: string) => void;
  studentLoggedIn: boolean;
  setStudentLoggedIn: (val: boolean) => void;
  adminLoggedIn: boolean;
  setAdminLoggedIn: (val: boolean) => void;
  staffLoggedIn: boolean;
  setStaffLoggedIn: (val: boolean) => void;
  staffProfile: StaffProfile;
  setStaffProfile: (profile: StaffProfile) => void;
  setStaffRole: (role: StaffRole) => void;
  staffAccounts: StaffAccountRequest[];
  registerStaffAccount: (data: Omit<StaffAccountRequest, 'id' | 'createdAt' | 'status' | 'isActive'>) => { success: boolean; message: string };
  approveStaffAccount: (id: string) => void;
  declineStaffAccount: (id: string, reason?: string) => void;
  deleteStaffAccount: (id: string, email?: string) => Promise<void>;
  updateStaffPermissions: (staffId: string, permissions: StaffPermission[]) => void;
  loginStaffAccount: (email: string, password?: string) => { success: boolean; message: string; status?: StaffAccountStatus };
  logoutStaffAccount: () => void;
  registerStudent: (data: { firstName: string; lastName: string; email: string; phone: string; targetExam: string }) => void;
  loginStudent: (
    email: string,
    firstNameOrMeta?:
      | string
      | {
          selectedPackage?: string;
          packagePrice?: string;
          fullName?: string;
          country?: string;
          phone?: string;
          whatsappNumber?: string;
          address?: string;
          ama_id?: string;
          id?: string;
        },
    lastNameArg?: string,
    metadataArg?: {
      selectedPackage?: string;
      packagePrice?: string;
      fullName?: string;
      country?: string;
      phone?: string;
      whatsappNumber?: string;
      address?: string;
      ama_id?: string;
      id?: string;
    }
  ) => void;
  logoutStudent: () => void;
  liveTestSession: LiveTestSession | null;
  startLiveTest: (testId: string, testTitle: string) => void;
  endLiveTest: () => void;

  // Schedule Management
  schedules: ScheduleItem[];
  addSchedule: (item: Omit<ScheduleItem, 'id' | 'createdAt'>) => void;
  updateSchedule: (id: string, item: Partial<ScheduleItem>) => void;
  deleteSchedule: (id: string) => void;

  // Recorded Lectures Management
  recordedLectures: RecordedLecture[];
  addLecture: (item: Omit<RecordedLecture, 'id' | 'createdAt'>) => void;
  updateLecture: (id: string, item: Partial<RecordedLecture>) => void;
  deleteLecture: (id: string) => void;

  // Library Management
  libraryResources: LibraryResource[];
  addLibraryResource: (item: Omit<LibraryResource, 'id' | 'uploadedAt'>) => void;
  updateLibraryResource: (id: string, item: Partial<LibraryResource>) => void;
  deleteLibraryResource: (id: string) => void;

  // Student Mistakes
  studentMistakes: StudentMistake[];
  addMistake: (item: Omit<StudentMistake, 'id' | 'failedAt' | 'isResolved'>) => void;
  addMistakes: (items: Omit<StudentMistake, 'id' | 'failedAt' | 'isResolved'>[]) => void;
  toggleMistakeResolved: (id: string) => void;
  deleteMistake: (id: string) => void;

  // Staff Attendance & Snapshots
  attendances: LiveClassAttendance[];
  markAttendance: (scheduleId: string, studentId: string, studentName: string, status: 'present' | 'absent' | 'late') => void;
  mockSnapshots: MockVersionSnapshot[];
  createMockSnapshot: (versionLabel: string, questionIds: string[]) => void;

  // Staff MCQ Review Workflow
  staffQuestions: StaffQuestion[];
  addStaffQuestion: (q: Omit<StaffQuestion, 'id' | 'createdAt' | 'status'>) => void;
  submitQuestionForReview: (id: string) => void;
  approveStaffQuestion: (id: string, note?: string) => void;
  declineStaffQuestion: (id: string, note: string) => void;
  deleteStaffQuestion: (id: string) => void;

  // Medpath Elite
  eliteStudents: MedpathEliteStudent[];
  addEliteStudent: (student: Omit<MedpathEliteStudent, 'id'>) => void;
  updateEliteStage: (studentId: string, stage: string, statusOrData: any) => void;

  // Profile update
  updateProfile: (data: Partial<Profile>) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [currentRole, setRole] = useState<UserRole>('student');
  const [currentUser, setCurrentUser] = useState<Profile>(() => {
    if (typeof window === 'undefined') return mockCurrentUser;
    try {
      const saved = localStorage.getItem('ahsora_currentUser');
      if (saved) {
        const parsed = JSON.parse(saved);
        return { ...mockCurrentUser, ...parsed };
      }
    } catch {}
    return mockCurrentUser;
  });
  const getZeroedCoursesForStudent = (emailLower: string): Course[] => {
    let completedIds = new Set<string>();
    if (typeof window !== 'undefined' && emailLower && emailLower !== 'student@ahsora.com') {
      try {
        const raw = localStorage.getItem(`ahsora_completed_lessons_${emailLower}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) completedIds = new Set(parsed);
        }
      } catch {}
    }
    return mockCourses.map((c) => {
      let totalLessons = 0;
      let doneLessons = 0;
      const modules = c.modules.map((m) => ({
        ...m,
        lessons: m.lessons.map((l) => {
          totalLessons += 1;
          const isCompleted = completedIds.has(l.id);
          if (isCompleted) doneLessons += 1;
          return { ...l, isCompleted };
        }),
      }));
      const progressPercent = totalLessons > 0 ? Math.round((doneLessons / totalLessons) * 100) : 0;
      return { ...c, progressPercent, modules };
    });
  };

  const [courses, setCourses] = useState<Course[]>(() => {
    const emailLower = (currentUser?.email || '').toLowerCase().trim();
    return getZeroedCoursesForStudent(emailLower);
  });
  const [leads, setLeads] = useState<Lead[]>(mockLeads);
  const [documents, setDocuments] = useState<StudentDocument[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const saved = localStorage.getItem('ahsora_student_documents');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      safeSaveDocumentsToLocalStorage(documents);
    }
  }, [documents]);
  const [doubts, setDoubts] = useState<DoubtItem[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const saved = localStorage.getItem('ahsora_local_doubts');
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });
  const [testAttempts, setTestAttempts] = useState<TestAttempt[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      let emailLower = '';
      let userId = '';
      const cur = localStorage.getItem('ahsora_currentUser');
      if (cur) {
        const parsed = JSON.parse(cur);
        emailLower = (parsed.email || '').toLowerCase().trim();
        userId = parsed.id || '';
      }
      if (!emailLower || emailLower === 'student@ahsora.com') return [];
      const saved = localStorage.getItem('ahsora_all_mock_attempts');
      if (!saved) return [];
      const all: TestAttempt[] = JSON.parse(saved);
      if (!Array.isArray(all)) return [];
      return all.filter((a) => {
        const aEmail = (a.studentEmail || '').toLowerCase().trim();
        const aId = a.studentId || '';
        return (emailLower && aEmail === emailLower) || (userId && userId !== 'usr-student-01' && aId === userId);
      });
    } catch {
      return [];
    }
  });
  const [adminLoggedIn, setAdminLoggedInState] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('ahsora_adminLoggedIn') === 'true';
  });

  const setAdminLoggedIn = (val: boolean) => {
    setAdminLoggedInState(val);
    if (typeof window !== 'undefined') {
      if (val) {
        localStorage.setItem('ahsora_adminLoggedIn', 'true');
      } else {
        localStorage.removeItem('ahsora_adminLoggedIn');
      }
    }
  };

  const [studentLoggedIn, setStudentLoggedInState] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('ahsora_studentLoggedIn') === 'true';
  });

  const setStudentLoggedIn = (val: boolean) => {
    setStudentLoggedInState(val);
    if (typeof window !== 'undefined') {
      if (val) {
        localStorage.setItem('ahsora_studentLoggedIn', 'true');
      } else {
        localStorage.removeItem('ahsora_studentLoggedIn');
      }
    }
  };

  const DEFAULT_STAFF_ACCOUNTS: StaffAccountRequest[] = [
    {
      id: 'staff-farhan',
      email: 'dr.farhan@ahsorameds.com',
      displayName: 'Dr. Farhan Ahmed',
      accountType: 'staff',
      role: 'teacher',
      assignedSubjects: ['Biology', 'Anatomy', 'Physiology'],
      assignedCohorts: ['IMAT 2026 Alpha Cohort', 'MedPath Elite Track'],
      password: 'password123',
      status: 'approved',
      isActive: true,
      permissions: ['schedule', 'question_bank', 'doubts', 'assessments', 'students', 'attendance', 'medpath_elite'],
      createdAt: '2026-01-10T10:00:00.000Z',
    },
    {
      id: 'staff-sarah',
      email: 'dr.sarah@ahsorameds.com',
      displayName: 'Dr. Sarah Jenkins',
      accountType: 'staff',
      role: 'teacher',
      assignedSubjects: ['General Chemistry', 'Organic Chemistry'],
      assignedCohorts: ['IMAT 2026 Alpha Cohort'],
      password: 'password123',
      status: 'approved',
      isActive: true,
      permissions: ['schedule', 'question_bank', 'doubts', 'assessments', 'students', 'attendance'],
      createdAt: '2026-01-15T10:00:00.000Z',
    },
  ];

  const [staffLoggedIn, setStaffLoggedIn] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('ahsora_staffLoggedIn') === 'true';
  });
  const [staffAccounts, setStaffAccounts] = useState<StaffAccountRequest[]>(() => {
    if (typeof window === 'undefined') return DEFAULT_STAFF_ACCOUNTS;
    try {
      const saved = localStorage.getItem('ahsora_staffAccounts');
      if (!saved) return DEFAULT_STAFF_ACCOUNTS;
      const parsed: StaffAccountRequest[] = JSON.parse(saved);
      const merged = [...parsed];
      DEFAULT_STAFF_ACCOUNTS.forEach((def) => {
        if (!merged.some((a) => a.email.toLowerCase() === def.email.toLowerCase())) {
          merged.push(def);
        }
      });
      return merged;
    } catch { return DEFAULT_STAFF_ACCOUNTS; }
  });
  const [staffProfile, setStaffProfile] = useState<StaffProfile>(() => {
    if (typeof window === 'undefined') return {} as StaffProfile;
    try {
      const saved = localStorage.getItem('ahsora_staffProfile');
      return saved ? JSON.parse(saved) : {} as StaffProfile;
    } catch { return {} as StaffProfile; }
  });
  const [attendances, setAttendances] = useState<LiveClassAttendance[]>([]);

  // Persist staff accounts and profile to localStorage
  useEffect(() => {
    if (typeof window !== 'undefined' && staffAccounts.length > 0) {
      localStorage.setItem('ahsora_staffAccounts', JSON.stringify(staffAccounts));
    }
  }, [staffAccounts]);

  useEffect(() => {
    if (typeof window !== 'undefined' && staffProfile && staffProfile.id) {
      localStorage.setItem('ahsora_staffProfile', JSON.stringify(staffProfile));
    }
  }, [staffProfile]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('ahsora_local_doubts', JSON.stringify(doubts));
    }
  }, [doubts]);

  // Cross-tab sync: when another tab (e.g. staff/student) updates staffAccounts, questions, or doubts in localStorage,
  // reload it here automatically without manual refresh
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleStorage = (e?: StorageEvent | Event) => {
      try {
        const saved = localStorage.getItem('ahsora_staffAccounts');
        if (saved) {
          const parsed: StaffAccountRequest[] = JSON.parse(saved);
          const merged = [...parsed];
          DEFAULT_STAFF_ACCOUNTS.forEach((def) => {
            if (!merged.some((a) => a.email.toLowerCase() === def.email.toLowerCase())) {
              merged.push(def);
            }
          });
          setStaffAccounts(merged);
        }
      } catch {}

      if (e && 'key' in e) {
        const se = e as StorageEvent;
        if (se.key === 'ahsora_staffQuestions' && se.newValue) {
          try {
            setStaffQuestions(JSON.parse(se.newValue));
          } catch {}
        }
        if (se.key === 'ahsora_local_doubts' && se.newValue) {
          try {
            setDoubts(JSON.parse(se.newValue));
          } catch {}
        }
        if (se.key === 'ahsora_elite_students' && se.newValue) {
          try {
            setEliteStudents(JSON.parse(se.newValue));
          } catch {}
        }
      }
    };

    window.addEventListener('storage', handleStorage);
    window.addEventListener('ahsora_staff_updated', handleStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('ahsora_staff_updated', handleStorage);
    };
  }, []);

  // Staff MCQ Question Bank — shared, persisted
  const [staffQuestions, setStaffQuestions] = useState<StaffQuestion[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const saved = localStorage.getItem('ahsora_staffQuestions');
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('ahsora_staffQuestions', JSON.stringify(staffQuestions));
    }
  }, [staffQuestions]);
  const [mockSnapshots, setMockSnapshots] = useState<MockVersionSnapshot[]>([
    {
      id: 'snap-v1',
      versionLabel: 'IMAT Official CBT 2026 v1.0',
      questionsCount: 60,
      durationMinutes: 100,
      scoringCorrect: 1.5,
      scoringIncorrect: -0.4,
      scoringBlank: 0,
      maxScore: 90,
      questionIds: ['qb-BIO-BCH-WAT-001-1', 'qb-BIO-BCH-WAT-002-2'],
      createdBy: 'staff-001',
      createdAt: new Date().toISOString(),
    }
  ]);
  const [liveTestSession, setLiveTestSession] = useState<LiveTestSession | null>(null);

  // New features state with localStorage persistence & Supabase sync
  const [schedules, setSchedules] = useState<ScheduleItem[]>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('ahsora_schedules');
      if (saved) {
        try { return JSON.parse(saved); } catch (e) {}
      }
    }
    return mockSchedules;
  });

  const [recordedLectures, setRecordedLectures] = useState<RecordedLecture[]>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('ahsora_lectures');
      if (saved) {
        try { return JSON.parse(saved); } catch (e) {}
      }
    }
    return mockRecordedLectures;
  });

  const [libraryResources, setLibraryResources] = useState<LibraryResource[]>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('ahsora_library');
      if (saved) {
        try { return JSON.parse(saved); } catch (e) {}
      }
    }
    return mockLibraryResources;
  });

  const [studentMistakes, setStudentMistakes] = useState<StudentMistake[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        let emailLower = '';
        const cur = localStorage.getItem('ahsora_currentUser');
        if (cur) {
          const parsed = JSON.parse(cur);
          emailLower = (parsed.email || '').toLowerCase().trim();
        }
        if (emailLower && emailLower !== 'student@ahsora.com') {
          const userMistakes = localStorage.getItem(`ahsora_mistakes_${emailLower}`);
          if (userMistakes) {
            const parsed = JSON.parse(userMistakes);
            if (Array.isArray(parsed)) {
              return parsed.filter((m: any) => {
                const mEmail = (m.studentEmail || m.student_email || '').toLowerCase().trim();
                return !mEmail || mEmail === emailLower;
              });
            }
          }
        }
      } catch (e) {}
    }
    return [];
  });

  // Portal data (schedules, lectures, library, mistakes, staff) is only needed inside
  // portal/staff/admin areas or for logged-in users. Re-evaluated on every route/login
  // change so client-side navigation after login still triggers the sync.
  const currentPath = usePathname() || '';
  const isPortalArea =
    currentPath.startsWith('/portal') ||
    currentPath.startsWith('/staff') ||
    currentPath.startsWith('/admin') ||
    currentPath.startsWith('/login') ||
    currentPath.startsWith('/pending-payment');
  const needsPortalData = isPortalArea || adminLoggedIn || studentLoggedIn || staffLoggedIn;
  const hasSyncedPortalDataRef = useRef(false);

  // Initial Supabase Sync (runs once, as soon as portal data is needed)
  useEffect(() => {
    // Skip heavy portal Supabase queries on public marketing pages to maximize mobile page speed
    if (!needsPortalData || hasSyncedPortalDataRef.current) return;
    hasSyncedPortalDataRef.current = true;

    const syncFromSupabase = async () => {
      try {
        const supabase = createClient();

        // 1. Schedules
        const { data: dbSchedules } = await supabase.from('portal_schedules').select('*').order('created_at', { ascending: false });
        if (dbSchedules && dbSchedules.length > 0) {
          const formatted: ScheduleItem[] = dbSchedules.map((s: any) => ({
            id: s.id,
            title: s.title,
            subject: s.subject,
            instructor: s.instructor,
            date: s.date,
            time: s.time,
            durationMinutes: s.duration_minutes,
            meetingUrl: s.meeting_url || '',
            location: s.location || '',
            status: s.status,
            description: s.description || '',
            createdAt: s.created_at,
          }));
          setSchedules(formatted);
          localStorage.setItem('ahsora_schedules', JSON.stringify(formatted));
        }

        // 2. Lectures
        const { data: dbLectures } = await supabase.from('portal_lectures').select('*').order('created_at', { ascending: false });
        if (dbLectures && dbLectures.length > 0) {
          const formatted: RecordedLecture[] = dbLectures.map((l: any) => ({
            id: l.id,
            title: l.title,
            subject: l.subject,
            topic: l.topic || '',
            durationMinutes: l.duration_minutes,
            videoUrl: l.video_url,
            thumbnailUrl: l.thumbnail_url || '',
            pdfAttachmentUrl: l.pdf_attachment_url || '',
            description: l.description || '',
            instructor: l.instructor || '',
            viewsCount: l.views_count || 0,
            createdAt: l.created_at,
          }));
          setRecordedLectures(formatted);
          localStorage.setItem('ahsora_lectures', JSON.stringify(formatted));
        }

        // 3. Library Resources
        const { data: dbLibrary } = await supabase.from('portal_library').select('*').order('uploaded_at', { ascending: false });
        if (dbLibrary && dbLibrary.length > 0) {
          const formatted: LibraryResource[] = dbLibrary.map((r: any) => {
            const isReadOnly = (r.description && r.description.includes('__READ_ONLY__')) || r.allow_download === false || r.access_mode === 'read_only';
            const cleanDescription = r.description ? r.description.replace('__READ_ONLY__', '').trim() : '';
            return {
              id: r.id,
              title: r.title,
              category: r.category,
              subject: r.subject,
              fileUrl: r.file_url,
              fileSizeBytes: r.file_size_bytes || 0,
              pagesCount: r.pages_count || 0,
              authorOrSource: r.author_or_source || '',
              description: cleanDescription,
              downloadCount: r.download_count || 0,
              allowDownload: !isReadOnly,
              accessMode: isReadOnly ? 'read_only' : 'download_and_read',
              uploadedAt: r.uploaded_at,
            };
          });
          setLibraryResources(formatted);
          localStorage.setItem('ahsora_library', JSON.stringify(formatted));
        }

        // 4. Student Mistakes (strictly scoped to the current student's email)
        try {
          const studentEmailLower = (currentUser?.email || '').toLowerCase().trim();
          const studentId = currentUser?.id || '';
          if (studentEmailLower && studentEmailLower !== 'student@ahsora.com') {
            const { data: dbMistakes } = await supabase
              .from('portal_mistakes')
              .select('*')
              .order('failed_at', { ascending: false });
            if (dbMistakes && dbMistakes.length > 0) {
              const formatted: StudentMistake[] = dbMistakes
                .filter((m: any) => {
                  const mEmail = (m.student_email || '').toLowerCase().trim();
                  const mId = m.student_id || '';
                  if (studentEmailLower && mEmail && mEmail === studentEmailLower) return true;
                  if (studentId && studentId !== 'usr-student-01' && mId && mId === studentId) return true;
                  return false;
                })
                .map((m: any) => ({
                  id: m.id,
                  questionId: m.question_id,
                  questionText: m.question_text,
                  options: typeof m.options === 'string' ? JSON.parse(m.options) : (m.options || []),
                  correctOption: m.correct_option,
                  selectedOption: m.selected_option,
                  explanation: m.explanation || '',
                  source: m.source,
                  testTitle: m.test_title || '',
                  subject: m.subject,
                  topic: m.topic || '',
                  failedAt: m.failed_at,
                  isResolved: m.is_resolved,
                  studentId: m.student_id,
                  studentEmail: m.student_email,
                }));

              setStudentMistakes((prev) => {
                const map = new Map<string, StudentMistake>();
                prev
                  .filter((m) => {
                    const mEm = (m.studentEmail || '').toLowerCase().trim();
                    return !mEm || mEm === studentEmailLower;
                  })
                  .forEach((m) => map.set(m.questionId || m.id, m));
                formatted.forEach((m) => map.set(m.questionId || m.id, m));
                const merged = Array.from(map.values()).sort(
                  (a, b) => new Date(b.failedAt).getTime() - new Date(a.failedAt).getTime()
                );
                if (typeof window !== 'undefined') {
                  localStorage.setItem(`ahsora_mistakes_${studentEmailLower}`, JSON.stringify(merged));
                }
                return merged;
              });
            }
          }
        } catch (mistakeErr) {
          console.warn('portal_mistakes sync notice:', mistakeErr);
        }

        // 5. Staff Accounts (Cross-Device Cloud Sync)
        try {
          const staffRes = await fetch('/api/staff/auth');
          if (staffRes.ok) {
            const json = await staffRes.json();
            if (json.success && Array.isArray(json.staff) && json.staff.length > 0) {
              setStaffAccounts((prev) => {
                const merged = [...json.staff];
                prev.forEach((localItem) => {
                  if (!merged.some((m) => m.email.toLowerCase() === localItem.email.toLowerCase())) {
                    merged.push(localItem);
                  }
                });
                if (typeof window !== 'undefined') {
                  localStorage.setItem('ahsora_staffAccounts', JSON.stringify(merged));
                }
                return merged;
              });
            }
          }
        } catch (sErr) {
          console.warn('Staff auth sync notice:', sErr);
        }
      } catch (err) {
        console.warn('Supabase sync info:', err);
      }
    };

    syncFromSupabase();
  }, [needsPortalData]);

  // Real-time subscriptions for data changes
  useEffect(() => {
    // Skip opening multiple real-time WebSocket channels on public pages for non-logged-in visitors
    if (!needsPortalData) return;

    const supabase = createClient();

    // Helper formatters
    const formatSchedule = (s: any): ScheduleItem => ({
      id: s.id,
      title: s.title,
      subject: s.subject,
      instructor: s.instructor,
      date: s.date,
      time: s.time,
      durationMinutes: s.duration_minutes,
      meetingUrl: s.meeting_url || '',
      location: s.location || '',
      status: s.status,
      description: s.description || '',
      createdAt: s.created_at,
    });
    const formatLecture = (l: any): RecordedLecture => ({
      id: l.id,
      title: l.title,
      subject: l.subject,
      topic: l.topic || '',
      durationMinutes: l.duration_minutes,
      videoUrl: l.video_url,
      thumbnailUrl: l.thumbnail_url || '',
      pdfAttachmentUrl: l.pdf_attachment_url || '',
      description: l.description || '',
      instructor: l.instructor || '',
      viewsCount: l.views_count || 0,
      createdAt: l.created_at,
    });
    const formatLibrary = (r: any): LibraryResource => ({
      id: r.id,
      title: r.title,
      category: r.category,
      subject: r.subject,
      fileUrl: r.file_url,
      fileSizeBytes: r.file_size_bytes || 0,
      pagesCount: r.pages_count || 0,
      authorOrSource: r.author_or_source || '',
      description: r.description || '',
      downloadCount: r.download_count || 0,
      uploadedAt: r.uploaded_at,
    });
    const formatMistake = (m: any): StudentMistake => ({
      id: m.id,
      questionId: m.question_id,
      questionText: m.question_text,
      options: typeof m.options === 'string' ? JSON.parse(m.options) : m.options,
      correctOption: m.correct_option,
      selectedOption: m.selected_option,
      explanation: m.explanation || '',
      source: m.source,
      testTitle: m.test_title || '',
      subject: m.subject,
      topic: m.topic || '',
      failedAt: m.failed_at,
      isResolved: m.is_resolved,
    });

    // Schedules channel
    const schedulesChannel = supabase
      .channel('public:portal_schedules')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'portal_schedules' }, (payload) => {
        if (payload.eventType === 'DELETE') {
          if (payload.old && payload.old.id) {
            setSchedules((prev) => prev.filter((s) => s.id !== payload.old.id));
          }
        } else if (payload.new && payload.new.id) {
          const newItem = formatSchedule(payload.new);
          setSchedules((prev) => {
            const filtered = prev.filter((s) => s.id !== newItem.id);
            return [newItem, ...filtered];
          });
        }
      })
      .subscribe();

    // Lectures channel
    const lecturesChannel = supabase
      .channel('public:portal_lectures')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'portal_lectures' }, (payload) => {
        if (payload.eventType === 'DELETE') {
          if (payload.old && payload.old.id) {
            setRecordedLectures((prev) => prev.filter((l) => l.id !== payload.old.id));
          }
        } else if (payload.new && payload.new.id) {
          const newItem = formatLecture(payload.new);
          setRecordedLectures((prev) => {
            const filtered = prev.filter((l) => l.id !== newItem.id);
            return [newItem, ...filtered];
          });
        }
      })
      .subscribe();

    // Library channel
    const libraryChannel = supabase
      .channel('public:portal_library')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'portal_library' }, (payload) => {
        if (payload.eventType === 'DELETE') {
          if (payload.old && payload.old.id) {
            setLibraryResources((prev) => prev.filter((r) => r.id !== payload.old.id));
          }
        } else if (payload.new && payload.new.id) {
          const newItem = formatLibrary(payload.new);
          setLibraryResources((prev) => {
            const filtered = prev.filter((r) => r.id !== newItem.id);
            return [newItem, ...filtered];
          });
        }
      })
      .subscribe();

    // Mistakes channel (strictly scoped to logged-in student)
    const mistakesChannel = supabase
      .channel('public:portal_mistakes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'portal_mistakes' }, (payload) => {
        if (payload.eventType === 'DELETE') {
          if (payload.old && payload.old.id) {
            setStudentMistakes((prev) => prev.filter((m) => m.id !== payload.old.id));
          }
        } else if (payload.new && payload.new.id) {
          const newItem = formatMistake(payload.new);
          // Strictly only add if this mistake belongs to the currently logged in student
          let currentEmail = '';
          let currentId = '';
          if (typeof window !== 'undefined') {
            try {
              const cur = localStorage.getItem('ahsora_currentUser');
              if (cur) {
                const p = JSON.parse(cur);
                currentEmail = (p.email || '').toLowerCase().trim();
                currentId = p.id || '';
              }
            } catch {}
          }
          const mEmail = (payload.new.student_email || '').toLowerCase().trim();
          const mId = payload.new.student_id || '';
          const isOwnMistake = currentEmail && currentEmail !== 'student@ahsora.com' && (mEmail === currentEmail || mId === currentId);

          if (isOwnMistake) {
            setStudentMistakes((prev) => {
              const filtered = prev.filter((m) => m.id !== newItem.id);
              return [newItem, ...filtered];
            });
          }
        }
      })
      .subscribe();

    // Staff accounts channel for real-time cross-device updates
    const staffChannel = supabase
      .channel('public:portal_staff_accounts')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'portal_staff_accounts' }, (payload) => {
        if (payload.eventType === 'DELETE') {
          if (payload.old && payload.old.id) {
            setStaffAccounts((prev) => prev.filter((a) => a.id !== payload.old.id));
          }
        } else if (payload.new && payload.new.email) {
          const newItem: StaffAccountRequest = {
            id: payload.new.id,
            email: payload.new.email,
            displayName: payload.new.display_name || payload.new.email,
            accountType: 'staff',
            role: payload.new.role || 'teacher',
            assignedSubjects: Array.isArray(payload.new.assigned_subjects) ? payload.new.assigned_subjects : ['Biology & Human Anatomy'],
            assignedCohorts: Array.isArray(payload.new.assigned_cohorts) ? payload.new.assigned_cohorts : ['IMAT 2026 Alpha Cohort'],
            password: payload.new.password || '',
            status: payload.new.status || 'pending',
            isActive: payload.new.is_active ?? (payload.new.status === 'approved'),
            permissions: Array.isArray(payload.new.permissions) ? payload.new.permissions : ['schedule', 'question_bank', 'doubts', 'assessments', 'students', 'attendance', 'medpath_elite'],
            createdAt: payload.new.created_at || new Date().toISOString(),
          };
          setStaffAccounts((prev) => {
            const filtered = prev.filter((a) => a.email.toLowerCase() !== newItem.email.toLowerCase());
            const updated = [newItem, ...filtered];
            if (typeof window !== 'undefined') {
              localStorage.setItem('ahsora_staffAccounts', JSON.stringify(updated));
            }
            return updated;
          });
        }
      })
      .subscribe();

    // Cleanup on unmount
    return () => {
      supabase.removeChannel(schedulesChannel);
      supabase.removeChannel(lecturesChannel);
      supabase.removeChannel(libraryChannel);
      supabase.removeChannel(mistakesChannel);
      supabase.removeChannel(staffChannel);
    };
  }, [needsPortalData]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('ahsora_schedules', JSON.stringify(schedules));
    }
  }, [schedules]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('ahsora_lectures', JSON.stringify(recordedLectures));
    }
  }, [recordedLectures]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('ahsora_library', JSON.stringify(libraryResources));
    }
  }, [libraryResources]);

  const activeStudentEmailRef = useRef<string>((currentUser?.email || '').toLowerCase().trim());

  // Hydrate and sync this student's testAttempts and studentMistakes from Supabase on mount, reload, and account switch
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const emailLower = (currentUser?.email || '').toLowerCase().trim();
    const userId = currentUser?.id || '';

    if (activeStudentEmailRef.current !== emailLower) {
      activeStudentEmailRef.current = emailLower;

      // 1. Reload courses progress for this student
      setCourses(getZeroedCoursesForStudent(emailLower));

      // 2. Reload test attempts strictly for this student from localStorage first
      if (!emailLower || emailLower === 'student@ahsora.com') {
        setTestAttempts([]);
      } else {
        try {
          const savedAttempts = localStorage.getItem('ahsora_all_mock_attempts');
          if (savedAttempts) {
            const all: TestAttempt[] = JSON.parse(savedAttempts);
            if (Array.isArray(all)) {
              setTestAttempts(
                all.filter((a) => {
                  const aEmail = (a.studentEmail || '').toLowerCase().trim();
                  const aId = a.studentId || '';
                  return (emailLower && aEmail === emailLower) || (userId && userId !== 'usr-student-01' && aId === userId);
                })
              );
            } else {
              setTestAttempts([]);
            }
          } else {
            setTestAttempts([]);
          }
        } catch {
          setTestAttempts([]);
        }
      }

      // 3. Reload mistakes strictly for this student from localStorage first
      if (!emailLower || emailLower === 'student@ahsora.com') {
        setStudentMistakes([]);
      } else {
        let localMistakes: StudentMistake[] = [];
        try {
          const raw = localStorage.getItem(`ahsora_mistakes_${emailLower}`);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
              localMistakes = parsed.filter((m: any) => {
                const mEm = (m.studentEmail || m.student_email || '').toLowerCase().trim();
                return !mEm || mEm === emailLower;
              });
            }
          }
        } catch {}
        setStudentMistakes(localMistakes);
      }
    }

    // 4. ALWAYS sync authoritative attempts & mistakes from Supabase across devices
    if (emailLower && emailLower !== 'student@ahsora.com') {
      fetch(`/api/student/sync?email=${encodeURIComponent(emailLower)}&userId=${encodeURIComponent(userId)}&t=${Date.now()}`, {
        cache: 'no-store',
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          if (!json?.success) return;

          if (Array.isArray(json.attempts) && json.attempts.length > 0) {
            setTestAttempts((prev) => {
              const map = new Map<string, TestAttempt>();
              prev.forEach((a) => {
                if (a?.id) map.set(a.id, a);
              });
              json.attempts.forEach((a: TestAttempt) => {
                if (a?.id) map.set(a.id, a);
              });
              const merged = Array.from(map.values()).sort(
                (a, b) => new Date(b.submittedAt || b.startedAt || 0).getTime() - new Date(a.submittedAt || a.startedAt || 0).getTime()
              );
              try {
                const rawAll = localStorage.getItem('ahsora_all_mock_attempts');
                const allExisting: TestAttempt[] = rawAll ? JSON.parse(rawAll) : [];
                const globalMap = new Map<string, TestAttempt>();
                allExisting.forEach((a) => { if (a?.id) globalMap.set(a.id, a); });
                merged.forEach((a) => { if (a?.id) globalMap.set(a.id, a); });
                localStorage.setItem('ahsora_all_mock_attempts', JSON.stringify(Array.from(globalMap.values()).slice(0, 500)));
              } catch {}
              return merged;
            });
          }

          if (Array.isArray(json.mistakes) && json.mistakes.length > 0) {
            setStudentMistakes((prev) => {
              const map = new Map<string, StudentMistake>();
              prev
                .filter((m) => {
                  const mEm = (m.studentEmail || '').toLowerCase().trim();
                  return !mEm || mEm === emailLower;
                })
                .forEach((m) => map.set(m.questionId || m.id, m));
              json.mistakes.forEach((m: StudentMistake) => map.set(m.questionId || m.id, m));
              const merged = Array.from(map.values()).sort(
                (a, b) => new Date(b.failedAt).getTime() - new Date(a.failedAt).getTime()
              );
              try {
                localStorage.setItem(`ahsora_mistakes_${emailLower}`, JSON.stringify(merged));
              } catch {}
              return merged;
            });
          }
        })
        .catch((err) => {
          console.warn('Cross-device student sync warning:', err);
        });
    }
  }, [currentUser?.email, currentUser?.id]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const emailLower = (currentUser?.email || '').toLowerCase().trim();
      if (emailLower && emailLower !== 'student@ahsora.com' && activeStudentEmailRef.current === emailLower) {
        const ownMistakes = studentMistakes.filter((m) => {
          const mEm = (m.studentEmail || '').toLowerCase().trim();
          return !mEm || mEm === emailLower;
        });
        localStorage.setItem(`ahsora_mistakes_${emailLower}`, JSON.stringify(ownMistakes));
      }
    }
  }, [studentMistakes, currentUser?.email]);

  const addSchedule = async (item: Omit<ScheduleItem, 'id' | 'createdAt'>) => {
    const newItem: ScheduleItem = {
      ...item,
      id: `sch-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setSchedules((prev) => [newItem, ...prev]);

    try {
      const supabase = createClient();
      await supabase.from('portal_schedules').insert({
        id: newItem.id,
        title: newItem.title,
        subject: newItem.subject,
        instructor: newItem.instructor,
        date: newItem.date,
        time: newItem.time,
        duration_minutes: newItem.durationMinutes,
        meeting_url: newItem.meetingUrl,
        location: newItem.location,
        status: newItem.status,
        description: newItem.description,
        created_at: newItem.createdAt,
      });
    } catch (e) { console.error('Supabase schedule insert error:', e); }
  };

  const updateSchedule = async (id: string, item: Partial<ScheduleItem>) => {
    setSchedules((prev) => prev.map((s) => (s.id === id ? { ...s, ...item } : s)));
    try {
      const supabase = createClient();
      const payload: any = {};
      if (item.title) payload.title = item.title;
      if (item.subject) payload.subject = item.subject;
      if (item.instructor) payload.instructor = item.instructor;
      if (item.date) payload.date = item.date;
      if (item.time) payload.time = item.time;
      if (item.durationMinutes) payload.duration_minutes = item.durationMinutes;
      if (item.meetingUrl !== undefined) payload.meeting_url = item.meetingUrl;
      if (item.location !== undefined) payload.location = item.location;
      if (item.status) payload.status = item.status;
      if (item.description !== undefined) payload.description = item.description;

      await supabase.from('portal_schedules').update(payload).eq('id', id);
    } catch (e) { console.error('Supabase schedule update error:', e); }
  };

  const deleteSchedule = async (id: string) => {
    setSchedules((prev) => prev.filter((s) => s.id !== id));
    try {
      const supabase = createClient();
      await supabase.from('portal_schedules').delete().eq('id', id);
    } catch (e) { console.error('Supabase schedule delete error:', e); }
  };

  const addLecture = async (item: Omit<RecordedLecture, 'id' | 'createdAt'>) => {
    const newItem: RecordedLecture = {
      ...item,
      id: `lec-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setRecordedLectures((prev) => [newItem, ...prev]);
    try {
      const supabase = createClient();
      await supabase.from('portal_lectures').insert({
        id: newItem.id,
        title: newItem.title,
        subject: newItem.subject,
        topic: newItem.topic,
        duration_minutes: newItem.durationMinutes,
        video_url: newItem.videoUrl,
        thumbnail_url: newItem.thumbnailUrl,
        pdf_attachment_url: newItem.pdfAttachmentUrl,
        description: newItem.description,
        instructor: newItem.instructor,
        views_count: newItem.viewsCount || 0,
        created_at: newItem.createdAt,
      });
    } catch (e) { console.error('Supabase lecture insert error:', e); }
  };

  const updateLecture = async (id: string, item: Partial<RecordedLecture>) => {
    setRecordedLectures((prev) => prev.map((l) => (l.id === id ? { ...l, ...item } : l)));
    try {
      const supabase = createClient();
      const payload: any = {};
      if (item.title) payload.title = item.title;
      if (item.subject) payload.subject = item.subject;
      if (item.topic !== undefined) payload.topic = item.topic;
      if (item.durationMinutes) payload.duration_minutes = item.durationMinutes;
      if (item.videoUrl) payload.video_url = item.videoUrl;
      if (item.thumbnailUrl !== undefined) payload.thumbnail_url = item.thumbnailUrl;
      if (item.pdfAttachmentUrl !== undefined) payload.pdf_attachment_url = item.pdfAttachmentUrl;
      if (item.description !== undefined) payload.description = item.description;
      if (item.instructor !== undefined) payload.instructor = item.instructor;

      await supabase.from('portal_lectures').update(payload).eq('id', id);
    } catch (e) { console.error('Supabase lecture update error:', e); }
  };

  const deleteLecture = async (id: string) => {
    setRecordedLectures((prev) => prev.filter((l) => l.id !== id));
    try {
      const supabase = createClient();
      await supabase.from('portal_lectures').delete().eq('id', id);
    } catch (e) { console.error('Supabase lecture delete error:', e); }
  };

  const addLibraryResource = async (item: Omit<LibraryResource, 'id' | 'uploadedAt'>) => {
    const isReadOnly = item.allowDownload === false || item.accessMode === 'read_only';
    const newItem: LibraryResource = {
      ...item,
      id: `lib-${Date.now()}`,
      allowDownload: !isReadOnly,
      accessMode: isReadOnly ? 'read_only' : 'download_and_read',
      uploadedAt: new Date().toISOString(),
    };
    setLibraryResources((prev) => [newItem, ...prev]);
    try {
      const supabase = createClient();
      const descToStore = (isReadOnly ? '__READ_ONLY__ ' : '') + (newItem.description || '').replace('__READ_ONLY__', '').trim();
      await supabase.from('portal_library').insert({
        id: newItem.id,
        title: newItem.title,
        category: newItem.category,
        subject: newItem.subject,
        file_url: newItem.fileUrl,
        file_size_bytes: newItem.fileSizeBytes || 0,
        pages_count: newItem.pagesCount || 0,
        author_or_source: newItem.authorOrSource,
        description: descToStore,
        download_count: newItem.downloadCount || 0,
        uploaded_at: newItem.uploadedAt,
      });
    } catch (e) { console.error('Supabase library insert error:', e); }
  };

  const updateLibraryResource = async (id: string, item: Partial<LibraryResource>) => {
    setLibraryResources((prev) => prev.map((r) => {
      if (r.id !== id) return r;
      const updated = { ...r, ...item };
      if (item.allowDownload !== undefined) {
        updated.allowDownload = item.allowDownload;
        updated.accessMode = item.allowDownload ? 'download_and_read' : 'read_only';
      }
      return updated;
    }));
    try {
      const supabase = createClient();
      const payload: any = {};
      if (item.title) payload.title = item.title;
      if (item.category) payload.category = item.category;
      if (item.subject) payload.subject = item.subject;
      if (item.fileUrl) payload.file_url = item.fileUrl;
      if (item.pagesCount !== undefined) payload.pages_count = item.pagesCount;
      if (item.authorOrSource !== undefined) payload.author_or_source = item.authorOrSource;
      if (item.description !== undefined || item.allowDownload !== undefined) {
        const isRO = item.allowDownload !== undefined ? !item.allowDownload : (item.accessMode === 'read_only');
        const rawDesc = (item.description !== undefined ? item.description : '').replace('__READ_ONLY__', '').trim();
        payload.description = (isRO ? '__READ_ONLY__ ' : '') + rawDesc;
      }

      await supabase.from('portal_library').update(payload).eq('id', id);
    } catch (e) { console.error('Supabase library update error:', e); }
  };

  const deleteLibraryResource = async (id: string) => {
    setLibraryResources((prev) => prev.filter((r) => r.id !== id));
    try {
      const supabase = createClient();
      await supabase.from('portal_library').delete().eq('id', id);
    } catch (e) { console.error('Supabase library delete error:', e); }
  };

  const addMistakes = async (items: Omit<StudentMistake, 'id' | 'failedAt' | 'isResolved'>[]) => {
    if (!items || items.length === 0) return;
    const nowIso = new Date().toISOString();
    const email = currentUser?.email || 'student@ahsora.com';
    const studentId = currentUser?.id || 'usr-student';
    const emailLower = email.toLowerCase().trim();

    const newItems: StudentMistake[] = items.map((item, idx) => ({
      ...item,
      id: `mst-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
      failedAt: nowIso,
      isResolved: false,
      studentId: studentId,
      studentEmail: email,
    }));

    setStudentMistakes((prev) => {
      const map = new Map<string, StudentMistake>();
      prev.forEach((m) => {
        const key = m.questionId || m.id;
        map.set(key, m);
      });
      newItems.forEach((m) => {
        const key = m.questionId || m.id;
        const existing = map.get(key);
        if (existing) {
          map.set(key, {
            ...existing,
            ...m,
            id: existing.id,
            failedAt: m.failedAt,
            selectedOption: m.selectedOption,
            isResolved: false,
          });
        } else {
          map.set(key, m);
        }
      });
      const updated = Array.from(map.values()).sort(
        (a, b) => new Date(b.failedAt).getTime() - new Date(a.failedAt).getTime()
      );
      if (typeof window !== 'undefined') {
        const key = emailLower || 'student';
        localStorage.setItem(`ahsora_mistakes_${key}`, JSON.stringify(updated));
        localStorage.setItem('ahsora_mistakes', JSON.stringify(updated));
      }
      return updated;
    });

    try {
      await fetch('/api/student/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_mistakes',
          email: emailLower,
          studentId,
          items: newItems,
        }),
      });
    } catch (e) {
      console.warn('Supabase batch mistakes sync notice:', e);
    }
  };

  const addMistake = async (item: Omit<StudentMistake, 'id' | 'failedAt' | 'isResolved'>) => {
    await addMistakes([item]);
  };

  const toggleMistakeResolved = async (id: string) => {
    const target = studentMistakes.find((m) => m.id === id);
    const newStatus = target ? !target.isResolved : true;

    setStudentMistakes((prev) =>
      prev.map((m) => (m.id === id ? { ...m, isResolved: newStatus } : m))
    );
    try {
      await fetch('/api/student/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'toggle_mistake', id, isResolved: newStatus }),
      });
    } catch (e) { console.error('Supabase mistake toggle error:', e); }
  };

  const deleteMistake = async (id: string) => {
    setStudentMistakes((prev) => prev.filter((m) => m.id !== id));
    try {
      await fetch('/api/student/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete_mistake', id }),
      });
    } catch (e) { console.error('Supabase mistake delete error:', e); }
  };

  const handleRoleChange = (role: UserRole) => {
    setRole(role);
    setCurrentUser((prev) => ({
      ...prev,
      role: role,
      firstName: role === 'admin' ? 'Admin' : role === 'counsellor' ? 'Elena' : role === 'faculty' ? 'Dr. Sarah' : 'Student',
      lastName: role === 'admin' ? 'SuperUser' : role === 'counsellor' ? 'Vance' : role === 'faculty' ? 'Jenkins' : 'User',
    }));
    if (role === 'admin') {
      setAdminLoggedIn(true);
    } else if (role === 'student') {
      setStudentLoggedInState(true);
    }
  };

  // ── Medpath Elite Students ───────────────────────────────────────────────────
  const [eliteStudents, setEliteStudents] = useState<MedpathEliteStudent[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const saved = localStorage.getItem('ahsora_elite_students');
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('ahsora_elite_students', JSON.stringify(eliteStudents));
    }
  }, [eliteStudents]);

  const addEliteStudent = (student: Omit<MedpathEliteStudent, 'id'>) => {
    const existing = eliteStudents.find((s) => s.studentId === student.studentId);
    if (existing) return; // already registered
    const newStudent: MedpathEliteStudent = {
      ...student,
      id: 'elite-' + Date.now(),
    };
    setEliteStudents((prev) => [newStudent, ...prev]);
  };

  const updateEliteStage = (
    studentIdOrEmail: string,
    stage: string,
    statusOrData: any
  ) => {
    setEliteStudents((prev) => {
      let currentList: MedpathEliteStudent[] = [...prev];

      // Read from localStorage ahsora_elite_students to prevent losing records
      if (typeof window !== 'undefined') {
        try {
          const savedStr = localStorage.getItem('ahsora_elite_students');
          if (savedStr) {
            const savedList: MedpathEliteStudent[] = JSON.parse(savedStr);
            savedList.forEach((saved) => {
              const idx = currentList.findIndex(
                (c) =>
                  (c.email && saved.email && c.email.toLowerCase().trim() === saved.email.toLowerCase().trim()) ||
                  c.id === saved.id ||
                  c.studentId === saved.studentId
              );
              if (idx === -1) {
                currentList.push(saved);
              } else {
                currentList[idx] = { ...currentList[idx], ...saved, stages: { ...currentList[idx].stages, ...saved.stages } };
              }
            });
          }
        } catch (e) {}
      }

      const q = studentIdOrEmail.toLowerCase().trim();
      let found = false;

      let updated = currentList.map((s) => {
        const sEmail = (s.email || '').toLowerCase().trim();
        const sId = (s.id || '').toLowerCase().trim();
        const sStuId = (s.studentId || '').toLowerCase().trim();

        if (
          sId === q ||
          sStuId === q ||
          sEmail === q ||
          (q.length > 3 && sEmail.includes(q.split('@')[0]))
        ) {
          found = true;
          const prevVal = s.stages?.[stage];
          let newVal: any;
          if (typeof statusOrData === 'object' && statusOrData !== null) {
            newVal = {
              ...(typeof prevVal === 'object' && prevVal !== null ? prevVal : { status: prevVal || 'pending' }),
              ...statusOrData,
              updatedAt: new Date().toISOString(),
            };
          } else {
            newVal = typeof prevVal === 'object' && prevVal !== null
              ? { ...prevVal, status: statusOrData, updatedAt: new Date().toISOString() }
              : statusOrData;
          }
          return { ...s, stages: { ...s.stages, [stage]: newVal } };
        }
        return s;
      });

      // If student was not found in currentList, try adminStudentList
      if (!found && typeof window !== 'undefined') {
        try {
          const adminListStr = localStorage.getItem('adminStudentList');
          if (adminListStr) {
            const adminList: any[] = JSON.parse(adminListStr);
            const match = adminList.find(
              (item) =>
                item.id === studentIdOrEmail ||
                item.email?.toLowerCase().trim() === q ||
                (q.length > 3 && item.email?.toLowerCase().trim().includes(q.split('@')[0]))
            );
            if (match) {
              let newVal: any = statusOrData;
              if (typeof statusOrData === 'object' && statusOrData !== null) {
                newVal = { status: 'pending', ...statusOrData, updatedAt: new Date().toISOString() };
              }
              const newElite: MedpathEliteStudent = {
                id: match.id || `elite-${Date.now()}`,
                studentId: match.id || `stu-${Date.now()}`,
                studentName: match.fullName || `${match.firstName || ''} ${match.lastName || ''}`.trim() || 'Elite Student',
                email: match.email,
                phone: match.whatsappNumber || match.phone || '',
                enrollmentNumber: match.ama_id || `AMA-2026-${Math.floor(1000 + Math.random() * 9000)}`,
                registeredAt: match.createdAt || new Date().toISOString(),
                stages: {
                  [stage]: newVal,
                },
              };
              updated.unshift(newElite);
            }
          }
        } catch (e) {}
      }

      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('ahsora_elite_students', JSON.stringify(updated));
        } catch (e) {}
      }
      return updated;
    });

    // Cloud sync to /api/medpath/stages for real-time multi-device sync
    try {
      fetch('/api/medpath/stages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: studentIdOrEmail,
          stageKey: stage,
          stageData: statusOrData,
        }),
      }).catch(() => {});
    } catch {}
  };

  const startLiveTest = (testId: string, testTitle: string) => {
    setLiveTestSession({
      testId,
      testTitle,
      startedAt: new Date().toISOString(),
      isLive: true,
    });
  };

  const endLiveTest = () => {
    setLiveTestSession(null);
  };

  const registerStudent = (data: { firstName: string; lastName: string; email: string; phone: string; targetExam: string }) => {
    const newProfile: Profile = {
      id: `usr-${Date.now()}`,
      role: 'student',
      firstName: data.firstName,
      lastName: data.lastName,
      email: data.email,
      phone: data.phone,
      country: 'United States',
      targetExam: data.targetExam,
      isVerified: true,
      createdAt: new Date().toISOString(),
    };
    setCurrentUser(newProfile);
    setStudentLoggedIn(true);
    setRole('student');
  };

  const loginStudent = (
    email: string,
    firstNameOrMeta?:
      | string
      | {
          selectedPackage?: string;
          packagePrice?: string;
          fullName?: string;
          country?: string;
          phone?: string;
          whatsappNumber?: string;
          address?: string;
          ama_id?: string;
          id?: string;
        },
    lastNameArg?: string,
    metadataArg?: {
      selectedPackage?: string;
      packagePrice?: string;
      fullName?: string;
      country?: string;
      phone?: string;
      whatsappNumber?: string;
      address?: string;
      ama_id?: string;
      id?: string;
    }
  ) => {
    const rawEmail = (email || '').toLowerCase().trim();
    const metadata =
      typeof firstNameOrMeta === 'object' && firstNameOrMeta !== null ? firstNameOrMeta : metadataArg;

    let firstName = typeof firstNameOrMeta === 'string' && firstNameOrMeta ? firstNameOrMeta : 'Student';
    let lastName = typeof lastNameArg === 'string' ? lastNameArg : '';

    if (metadata?.fullName) {
      const parts = metadata.fullName.trim().split(/\s+/);
      firstName = parts[0] || firstName;
      lastName = parts.slice(1).join(' ') || lastName;
    } else if (typeof firstNameOrMeta !== 'string') {
      const username = email.split('@')[0] || 'student';
      const parts = username.split(/[._-]/);
      firstName = parts[0] ? parts[0].charAt(0).toUpperCase() + parts[0].slice(1) : 'Student';
      lastName = parts[1] ? parts[1].charAt(0).toUpperCase() + parts[1].slice(1) : '';
    }

    let userPkg: string | undefined = metadata?.selectedPackage;
    let userPrice: string | undefined = metadata?.packagePrice;
    let userCountry: string = metadata?.country || '';
    let userPhone: string = metadata?.whatsappNumber || metadata?.phone || '';
    let userAddress: string = metadata?.address || '';
    let userAmaId: string = metadata?.ama_id || '';
    let userId: string = metadata?.id || '';

    if (typeof window !== 'undefined') {
      // Check persistent package mapping by email
      if (!userPkg) {
        const mapped = getStudentPackageMapping(rawEmail);
        if (mapped?.selectedPackage) {
          userPkg = mapped.selectedPackage;
          userPrice = mapped.packagePrice;
        }
      }

      // 1. Check admin student list (contains exact registration details)
      try {
        const adminListStr = localStorage.getItem('adminStudentList');
        if (adminListStr) {
          const adminList = JSON.parse(adminListStr);
          if (Array.isArray(adminList)) {
            const found = adminList.find((s: any) => s.email && s.email.toLowerCase().trim() === rawEmail);
            if (found) {
              if (!userPkg) userPkg = found.selectedPackage || found.selected_package;
              if (!userPrice) userPrice = found.packagePrice || found.package_price;
              if (!userCountry) userCountry = found.country || '';
              if (!userPhone) userPhone = found.whatsappNumber || found.whatsapp_number || found.phone || '';
              if (!userAddress) userAddress = found.address || '';
              if (!userAmaId) userAmaId = found.ama_id || '';
              if (!userId) userId = found.id || '';
              if (!metadata?.fullName && typeof firstNameOrMeta !== 'string' && (found.fullName || found.full_name)) {
                const parts = (found.fullName || found.full_name).trim().split(/\s+/);
                firstName = parts[0] || firstName;
                lastName = parts.slice(1).join(' ') || lastName;
              }
            }
          }
        }
      } catch {}

      // 2. Check if student email is in ahsora_elite_students
      if (!userPkg) {
        try {
          const eliteStr = localStorage.getItem('ahsora_elite_students');
          if (eliteStr) {
            const eliteList = JSON.parse(eliteStr);
            if (Array.isArray(eliteList)) {
              const matchedElite = eliteList.find((s: any) => {
                const sEmail = (s?.email || '').toLowerCase().trim();
                return sEmail === rawEmail;
              });
              if (matchedElite) {
                userPkg = 'Ahsora MedPath Elite';
                userPrice = matchedElite.packagePrice || matchedElite.package_price || getPackageByIdOrName('elite').price;
              }
            }
          }
        } catch {}
      }

      // 3. Check ahsora_currentUser
      try {
        const savedUser = localStorage.getItem('ahsora_currentUser');
        if (savedUser) {
          const parsed = JSON.parse(savedUser);
          if (parsed.email && parsed.email.toLowerCase().trim() === rawEmail) {
            if (!userPkg && parsed.selectedPackage) userPkg = parsed.selectedPackage;
            if (!userPrice && parsed.packagePrice) userPrice = parsed.packagePrice;
            if (!userCountry && parsed.country && parsed.country !== 'United States') userCountry = parsed.country;
            if (!userPhone && parsed.phone && parsed.phone !== '+1 555-0199') userPhone = parsed.phone;
            if (!userAddress && parsed.address) userAddress = parsed.address;
            if (!userAmaId && parsed.ama_id) userAmaId = parsed.ama_id;
            if (!userId && parsed.id) userId = parsed.id;
          }
        }
      } catch {}

      // 4. Check recent registration
      try {
        const recent = localStorage.getItem('recentRegistration');
        if (recent) {
          const parsed = JSON.parse(recent);
          if (parsed.email && parsed.email.toLowerCase().trim() === rawEmail) {
            if (!userPkg) userPkg = parsed.selectedPackage || parsed.selected_package;
            if (!userPrice) userPrice = parsed.packagePrice || parsed.package_price;
            if (!userCountry) userCountry = parsed.country || '';
            if (!userPhone) userPhone = parsed.whatsappNumber || parsed.whatsapp_number || parsed.phone || '';
            if (!userAddress) userAddress = parsed.address || '';
            if (!userAmaId) userAmaId = parsed.ama_id || '';
            if (!userId) userId = parsed.id || '';
            if (!metadata?.fullName && typeof firstNameOrMeta !== 'string' && parsed.fullName) {
              const parts = parsed.fullName.trim().split(/\s+/);
              firstName = parts[0] || firstName;
              lastName = parts.slice(1).join(' ') || lastName;
            }
          }
        }
      } catch {}
    }

    const matchedPkg = getPackageByIdOrName(userPkg || 'Ahsora IMAT Ascend');
    const finalPkg = matchedPkg.name;
    const finalPrice = userPrice || matchedPkg.price;

    // Save package mapping
    saveStudentPackageMapping(email, finalPkg, finalPrice);

    // If Elite, ensure in ahsora_elite_students. If Ascend or Mastery, remove from elite list!
    if (typeof window !== 'undefined') {
      if (matchedPkg.id === 'elite') {
        try {
          const eliteStr = localStorage.getItem('ahsora_elite_students');
          const eliteList = eliteStr ? JSON.parse(eliteStr) : [];
          const already = Array.isArray(eliteList) && eliteList.some((s: any) => (s?.email || '').toLowerCase().trim() === rawEmail);
          if (!already) {
            eliteList.unshift({
              id: userId || `elite-${Date.now()}`,
              studentId: userId || `usr-${Date.now()}`,
              studentName: `${firstName} ${lastName}`.trim() || 'Elite Student',
              email: email,
              registeredAt: new Date().toISOString(),
              stages: {
                pre_enrollment: 'pending',
                dov_submission: 'pending',
                university_application: 'pending',
                admission_decision: 'pending',
                visa_process: 'pending',
                housing_arrival: 'pending',
              },
            });
            localStorage.setItem('ahsora_elite_students', JSON.stringify(eliteList));
          }
        } catch {}
      } else {
        try {
          const eliteStr = localStorage.getItem('ahsora_elite_students');
          if (eliteStr) {
            let eliteList = JSON.parse(eliteStr);
            if (Array.isArray(eliteList)) {
              eliteList = eliteList.filter((s: any) => (s?.email || '').toLowerCase().trim() !== rawEmail);
              localStorage.setItem('ahsora_elite_students', JSON.stringify(eliteList));
            }
          }
        } catch {}
      }
    }

    const newProfile: Profile = {
      id: userId || `usr-${Date.now()}`,
      ama_id: userAmaId || undefined,
      role: 'student',
      firstName,
      lastName: lastName || '',
      email,
      phone: userPhone,
      whatsappNumber: userPhone,
      country: userCountry,
      address: userAddress,
      targetExam: 'IMAT',
      isVerified: true,
      selectedPackage: finalPkg,
      packagePrice: finalPrice,
      createdAt: new Date().toISOString(),
    };

    activeStudentEmailRef.current = rawEmail;
    setCurrentUser(newProfile);
    if (typeof window !== 'undefined') {
      localStorage.setItem('ahsora_currentUser', JSON.stringify(newProfile));
      // Load this student's own mistakes (0 if new student)
      const userMistakes = localStorage.getItem(`ahsora_mistakes_${rawEmail}`);
      if (userMistakes) {
        try {
          const parsed = JSON.parse(userMistakes);
          setStudentMistakes(
            Array.isArray(parsed)
              ? parsed.filter((m: any) => {
                  const mEm = (m.studentEmail || m.student_email || '').toLowerCase().trim();
                  return !mEm || mEm === rawEmail;
                })
              : []
          );
        } catch {
          setStudentMistakes([]);
        }
      } else {
        setStudentMistakes([]);
      }

      // Load this student's own test attempts (0 if new student)
      try {
        const allRaw = localStorage.getItem('ahsora_all_mock_attempts');
        if (allRaw) {
          const all: TestAttempt[] = JSON.parse(allRaw);
          setTestAttempts(
            Array.isArray(all)
              ? all.filter((a) => (a.studentEmail || '').toLowerCase().trim() === rawEmail)
              : []
          );
        } else {
          setTestAttempts([]);
        }
      } catch {
        setTestAttempts([]);
      }

      // Load this student's own course progress (0% if new student)
      setCourses(getZeroedCoursesForStudent(rawEmail));
    }
    setStudentLoggedIn(true);
    setRole('student');
  };

  const logoutStudent = () => {
    setStudentLoggedIn(false);
    setCurrentUser(mockCurrentUser);
    setStudentMistakes([]);
    setTestAttempts([]);
    if (typeof window !== 'undefined') {
      localStorage.removeItem('ahsora_currentUser');
      localStorage.removeItem('ahsora_studentLoggedIn');
      localStorage.removeItem('ahsora_mistakes');
    }
  };

  const addLead = (leadData: Omit<Lead, 'id' | 'leadCode' | 'createdAt' | 'leadScore'>) => {
    const newLead: Lead = {
      ...leadData,
      id: `ld-${Date.now()}`,
      leadCode: `LEAD-2026-${Math.floor(100 + Math.random() * 900)}`,
      leadScore: 75,
      createdAt: new Date().toISOString(),
    };
    setLeads((prev) => [newLead, ...prev]);
  };

  const updateLeadStage = (id: string, stage: Lead['stage']) => {
    setLeads((prev) =>
      prev.map((l) => (l.id === id ? { ...l, stage } : l))
    );
  };

  const addDocument = (docData: Omit<StudentDocument, 'id' | 'uploadedAt' | 'version'>) => {
    const docId = `doc-${Date.now()}`;
    if (docData.fileDataUrl) {
      saveDocumentFile(docId, docData.fileDataUrl).catch(() => {});
    }
    const newDoc: StudentDocument = {
      ...docData,
      id: docId,
      version: 1,
      uploadedAt: new Date().toISOString(),
    };
    setDocuments((prev) => [newDoc, ...prev]);
  };

  const updateDocStatus = (id: string, status: StudentDocument['status'], note?: string) => {
    setDocuments((prev) =>
      prev.map((d) =>
        d.id === id
          ? {
              ...d,
              status,
              rejectionReason: note || d.rejectionReason,
              reviewedBy: 'Staff Reviewer',
            }
          : d
      )
    );
  };

  const deleteDocument = (id: string) => {
    deleteDocumentFile(id).catch(() => {});
    setDocuments((prev) => prev.filter((d) => d.id !== id));
  };

  const addDoubt = (doubtData: Omit<DoubtItem, 'id' | 'createdAt' | 'status' | 'studentName'>) => {
    const newDoubt: DoubtItem = {
      ...doubtData,
      id: `dbt-${Date.now()}`,
      studentName: `${currentUser.firstName} ${currentUser.lastName}`,
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    setDoubts((prev) => [newDoubt, ...prev]);
  };

  const recordTestAttempt = (attempt: TestAttempt) => {
    const taggedAttempt: TestAttempt = {
      ...attempt,
      studentEmail: attempt.studentEmail || currentUser?.email,
      studentId: attempt.studentId || currentUser?.id,
      studentName: attempt.studentName || `${currentUser?.firstName || ''} ${currentUser?.lastName || ''}`.trim() || 'Student',
    };
    setTestAttempts((prev) => {
      const filtered = prev.filter((a) => a.id !== taggedAttempt.id);
      return [taggedAttempt, ...filtered];
    });
    if (typeof window !== 'undefined') {
      try {
        const rawAll = localStorage.getItem('ahsora_all_mock_attempts');
        const allList: TestAttempt[] = rawAll ? JSON.parse(rawAll) : [];
        const mergedAll = [taggedAttempt, ...allList.filter((a) => a.id !== taggedAttempt.id)];
        localStorage.setItem('ahsora_all_mock_attempts', JSON.stringify(mergedAll.slice(0, 500)));
      } catch {}
    }
    fetch('/api/student/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'save_attempt', attempt: taggedAttempt }),
    }).catch((err) => console.warn('Cross-device attempt sync warning:', err));
  };

  const toggleLessonCompletion = (courseId: string, lessonId: string) => {
    setCourses((prevCourses) => {
      const nextCourses = prevCourses.map((c) => {
        if (c.id !== courseId) return c;
        let total = 0;
        let done = 0;
        const updatedModules = c.modules.map((m) => ({
          ...m,
          lessons: m.lessons.map((l) => {
            total += 1;
            const nextDone = l.id === lessonId ? !l.isCompleted : l.isCompleted;
            if (nextDone) done += 1;
            return { ...l, isCompleted: nextDone };
          }),
        }));
        const progressPercent = total > 0 ? Math.round((done / total) * 100) : 0;
        return { ...c, progressPercent, modules: updatedModules };
      });

      if (typeof window !== 'undefined') {
        const emailLower = (currentUser?.email || '').toLowerCase().trim();
        if (emailLower && emailLower !== 'student@ahsora.com') {
          const completedIds: string[] = [];
          nextCourses.forEach((c) =>
            c.modules.forEach((m) =>
              m.lessons.forEach((l) => {
                if (l.isCompleted) completedIds.push(l.id);
              })
            )
          );
          try {
            localStorage.setItem(`ahsora_completed_lessons_${emailLower}`, JSON.stringify(completedIds));
          } catch {}
        }
      }

      return nextCourses;
    });
  };

  const setStaffRole = (role: StaffRole) => {
    setStaffProfile((prev) => ({ ...prev, role }));
  };

  const registerStaffAccount = (data: Omit<StaffAccountRequest, 'id' | 'createdAt' | 'status' | 'isActive'>) => {
    const existing = staffAccounts.find((a) => a.email.toLowerCase() === data.email.toLowerCase());
    if (existing) {
      return { success: false, message: 'An account with this email address already exists.' };
    }
    const defaultPerms: StaffPermission[] = data.permissions && data.permissions.length > 0
      ? data.permissions
      : ['schedule', 'question_bank', 'doubts', 'assessments', 'students', 'attendance', 'medpath_elite'];

    const newAccount: StaffAccountRequest = {
      ...data,
      permissions: defaultPerms,
      id: `staff-${Date.now()}`,
      status: 'pending',
      isActive: false,
      createdAt: new Date().toISOString(),
    };
    
    setStaffAccounts((prev) => {
      const updated = [newAccount, ...prev];
      if (typeof window !== 'undefined') {
        localStorage.setItem('ahsora_staffAccounts', JSON.stringify(updated));
        window.dispatchEvent(new Event('storage'));
        window.dispatchEvent(new CustomEvent('ahsora_staff_updated'));
      }
      return updated;
    });

    // Fire and forget optional Supabase sync
    try {
      const supabase = createClient();
      supabase.from('portal_staff_accounts').upsert({
        id: newAccount.id,
        email: newAccount.email,
        display_name: newAccount.displayName,
        account_type: 'staff',
        role: newAccount.role,
        assigned_subjects: newAccount.assignedSubjects,
        assigned_cohorts: newAccount.assignedCohorts,
        status: newAccount.status,
        is_active: newAccount.isActive,
        permissions: newAccount.permissions,
        created_at: newAccount.createdAt,
      }).then();
    } catch {}

    return { success: true, message: 'Registration submitted! Your account request is pending Admin approval.' };
  };

  const approveStaffAccount = (id: string) => {
    setStaffAccounts((prev) => {
      const updated = prev.map((a) => (a.id === id ? { ...a, status: 'approved' as StaffAccountStatus, isActive: true } : a));
      if (typeof window !== 'undefined') {
        localStorage.setItem('ahsora_staffAccounts', JSON.stringify(updated));
        window.dispatchEvent(new Event('storage'));
        window.dispatchEvent(new CustomEvent('ahsora_staff_updated'));
      }
      return updated;
    });
  };

  const declineStaffAccount = (id: string, reason?: string) => {
    setStaffAccounts((prev) => {
      const updated = prev.map((a) =>
        a.id === id ? { ...a, status: 'rejected' as StaffAccountStatus, isActive: false, rejectionReason: reason } : a
      );
      if (typeof window !== 'undefined') {
        localStorage.setItem('ahsora_staffAccounts', JSON.stringify(updated));
        window.dispatchEvent(new Event('storage'));
        window.dispatchEvent(new CustomEvent('ahsora_staff_updated'));
      }
      return updated;
    });
  };

  const deleteStaffAccount = async (id: string, email?: string) => {
    try {
      await fetch(`/api/staff/auth?id=${encodeURIComponent(id)}&email=${encodeURIComponent(email || '')}`, {
        method: 'DELETE',
      });
    } catch (err) {
      console.warn('Staff delete API warning:', err);
    }
    setStaffAccounts((prev) => {
      const updated = prev.filter((a) => a.id !== id && (!email || a.email.toLowerCase() !== email.toLowerCase()));
      if (typeof window !== 'undefined') {
        localStorage.setItem('ahsora_staffAccounts', JSON.stringify(updated));
        try {
          const deletedRaw = localStorage.getItem('ahsora_deleted_staff_ids');
          const deletedList: string[] = deletedRaw ? JSON.parse(deletedRaw) : [];
          if (!deletedList.includes(id)) deletedList.push(id);
          if (email && !deletedList.includes(email.toLowerCase())) deletedList.push(email.toLowerCase());
          localStorage.setItem('ahsora_deleted_staff_ids', JSON.stringify(deletedList));
        } catch {}
        window.dispatchEvent(new Event('storage'));
        window.dispatchEvent(new CustomEvent('ahsora_staff_updated'));
      }
      return updated;
    });
  };

  const updateStaffPermissions = (staffId: string, permissions: StaffPermission[]) => {
    setStaffAccounts((prev) => {
      const updated = prev.map((a) => (a.id === staffId ? { ...a, permissions } : a));
      if (typeof window !== 'undefined') {
        localStorage.setItem('ahsora_staffAccounts', JSON.stringify(updated));
        window.dispatchEvent(new Event('storage'));
        window.dispatchEvent(new CustomEvent('ahsora_staff_updated'));
      }
      return updated;
    });
    setStaffProfile((prev) => (prev.id === staffId ? { ...prev, permissions } : prev));
  };

  const loginStaffAccount = (email: string, password?: string): { success: boolean; message: string; status?: StaffAccountStatus } => {
    const acc = staffAccounts.find((a) => a.email.toLowerCase() === email.toLowerCase());
    if (!acc) {
      return { success: false, message: 'No staff account found with this email address.' };
    }
    if (password && acc.password && acc.password !== password) {
      return { success: false, message: 'Incorrect password. Please check your credentials.' };
    }
    if (acc.status === 'pending') {
      return { success: false, status: 'pending' as StaffAccountStatus, message: 'Your faculty sign-up request is pending Admin approval.' };
    }
    if (acc.status === 'rejected' || !acc.isActive) {
      return { success: false, status: 'rejected' as StaffAccountStatus, message: 'Your faculty account access has been declined or disabled by an Admin.' };
    }
    setStaffProfile(acc);
    setStaffLoggedIn(true);
    if (typeof window !== 'undefined') {
      localStorage.setItem('ahsora_staffLoggedIn', 'true');
      localStorage.setItem('ahsora_staffProfile', JSON.stringify(acc));
    }
    return { success: true, message: 'Login successful!' };
  };

  const logoutStaffAccount = () => {
    setStaffLoggedIn(false);
    if (typeof window !== 'undefined') {
      localStorage.removeItem('ahsora_staffLoggedIn');
      localStorage.removeItem('ahsora_staffProfile');
    }
  };

  const answerDoubt = (doubtId: string, answerText: string) => {
    setDoubts((prev) =>
      prev.map((d) =>
        d.id === doubtId
          ? {
              ...d,
              status: 'resolved',
              answer: answerText,
              resolutionNote: answerText,
              answeredAt: new Date().toISOString(),
              facultyName: staffProfile.displayName || staffProfile.email || 'Assigned Faculty',
              assignedMentorName: staffProfile.displayName || staffProfile.email || 'Assigned Faculty',
            }
          : d
      )
    );
  };

  const markAttendance = (
    scheduleId: string,
    studentId: string,
    studentName: string,
    status: 'present' | 'absent' | 'late'
  ) => {
    setAttendances((prev) => [
      ...prev.filter((a) => !(a.scheduleId === scheduleId && a.studentId === studentId)),
      {
        id: 'att-' + Date.now() + Math.random().toString(36).substr(2, 4),
        scheduleId,
        studentId,
        studentName,
        status,
        markedAt: new Date().toISOString(),
        markedBy: staffProfile.displayName,
      },
    ]);
  };

  const createMockSnapshot = (versionLabel: string, questionIds: string[]) => {
    const newSnap: MockVersionSnapshot = {
      id: 'snap-' + Date.now(),
      versionLabel,
      questionsCount: questionIds.length || 60,
      durationMinutes: 100,
      scoringCorrect: 1.5,
      scoringIncorrect: -0.4,
      scoringBlank: 0,
      maxScore: 90,
      questionIds,
      createdBy: staffProfile.id,
      createdAt: new Date().toISOString(),
    };
    setMockSnapshots((prev) => [newSnap, ...prev]);
  };

  // ── Staff MCQ Review Workflow Actions ────────────────────────────────────────
  const addStaffQuestion = (q: Omit<StaffQuestion, 'id' | 'createdAt' | 'status'>) => {
    // Generate valid UUID for Supabase and Postgres compatibility
    const uuid = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : 'sq-' + Date.now() + Math.random().toString(36).substr(2, 4);
    const newQ: StaffQuestion = {
      ...q,
      id: uuid,
      status: 'draft',
      createdAt: new Date().toISOString(),
    };
    setStaffQuestions((prev) => [newQ, ...prev]);
  };

  const submitQuestionForReview = (id: string) => {
    setStaffQuestions((prev) =>
      prev.map((q) => q.id === id ? { ...q, status: 'in_review' as PublishingStatus, submittedAt: new Date().toISOString() } : q)
    );
  };

  const approveStaffQuestion = (id: string, note?: string) => {
    setStaffQuestions((prev) => {
      const updated = prev.map((q) => q.id === id ? { ...q, status: 'published' as PublishingStatus, reviewedAt: new Date().toISOString(), reviewNote: note } : q);

      const approvedQ = updated.find((q) => q.id === id);
      if (approvedQ) {
        // Ensure valid UUID for Postgres qb_questions table
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(approvedQ.id);
        const validId = isUuid
          ? approvedQ.id
          : (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : undefined);

        const qbFormat: any = {
          subject: approvedQ.subject,
          chapter: approvedQ.chapter || '',
          topic: approvedQ.topic || '',
          difficulty: approvedQ.difficulty,
          question_text: approvedQ.question_text,
          option_a: approvedQ.option_a || '',
          option_b: approvedQ.option_b || '',
          option_c: approvedQ.option_c || '',
          option_d: approvedQ.option_d || '',
          option_e: approvedQ.option_e || '',
          correct_option: approvedQ.correct_option,
          explanation: approvedQ.explanation || '',
          source_reference: `Staff: ${approvedQ.author || 'Faculty'}`,
          is_active: true,
          created_at: approvedQ.createdAt || new Date().toISOString(),
        };

        if (validId) {
          qbFormat.id = validId;
        }

        // Merge into local question bank pool for instant student access (at top of pool)
        try {
          const cachedPool = localStorage.getItem('ahsora_local_qb_questions');
          let poolArray = cachedPool ? JSON.parse(cachedPool) : [];
          const isDocxSynced = typeof window !== 'undefined' && localStorage.getItem('ahsora_qb_docx_synced') === 'true';
          if (!isDocxSynced) {
            poolArray = poolArray.filter((item: any) => {
              if (item.source_reference && item.source_reference.startsWith('Staff:')) return true;
              if (item.id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(item.id)) return true;
              if (item.id && !item.id.startsWith('qb-BIO-') && !item.id.startsWith('qb-CHEM-')) return true;
              return false;
            });
          }
          poolArray = poolArray.filter((item: any) => item.id !== (qbFormat.id || approvedQ.id) && item.question_text !== qbFormat.question_text);
          poolArray.unshift(qbFormat);
          localStorage.setItem('ahsora_local_qb_questions', JSON.stringify(poolArray));
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new Event('ahsora_qb_updated'));
          }
        } catch (e) {}

        // Async write to Supabase if connected
        try {
          const supabase = createClient();
          supabase.from('qb_questions').insert([qbFormat]).then(({ error }) => {
            if (error) {
              console.error('Supabase qb_questions insert error:', error);
            } else {
              console.log('Successfully saved approved staff question to Supabase!');
            }
          });
        } catch (e) {}
      }

      return updated;
    });
  };

  const declineStaffQuestion = (id: string, note: string) => {
    setStaffQuestions((prev) =>
      prev.map((q) => q.id === id ? { ...q, status: 'draft' as PublishingStatus, reviewedAt: new Date().toISOString(), reviewNote: note } : q)
    );
  };

  const deleteStaffQuestion = (id: string) => {
    setStaffQuestions((prev) => prev.filter((q) => q.id !== id));
  };

  const updateProfile = (data: Partial<Profile>) => {
    setCurrentUser((prev) => {
      const updated = { ...prev, ...data };
      if (typeof window !== 'undefined') {
        localStorage.setItem('ahsora_currentUser', JSON.stringify(updated));
      }
      return updated;
    });
  };

  return (
    <AppContext.Provider
      value={{
        currentRole,
        setRole: handleRoleChange,
        currentUser,
        updateProfile,
        courses,
        leads,
        addLead,
        updateLeadStage,
        documents,
        addDocument,
        updateDocStatus,
        deleteDocument,
        doubts,
        addDoubt,
        answerDoubt,
        testAttempts,
        recordTestAttempt,
        toggleLessonCompletion,
        studentLoggedIn,
        setStudentLoggedIn,
        adminLoggedIn,
        setAdminLoggedIn,
        staffLoggedIn,
        setStaffLoggedIn,
        staffProfile,
        setStaffProfile,
        setStaffRole,
        staffAccounts,
        registerStaffAccount,
        approveStaffAccount,
        declineStaffAccount,
        deleteStaffAccount,
        updateStaffPermissions,
        loginStaffAccount,
        logoutStaffAccount,
        registerStudent,
        loginStudent,
        logoutStudent,
        liveTestSession,
        startLiveTest,
        endLiveTest,

        schedules,
        addSchedule,
        updateSchedule,
        deleteSchedule,

        recordedLectures,
        addLecture,
        updateLecture,
        deleteLecture,

        libraryResources,
        addLibraryResource,
        updateLibraryResource,
        deleteLibraryResource,

        studentMistakes,
        addMistake,
        addMistakes,
        toggleMistakeResolved,
        deleteMistake,

        attendances,
        markAttendance,
        mockSnapshots,
        createMockSnapshot,

        staffQuestions,
        addStaffQuestion,
        submitQuestionForReview,
        approveStaffQuestion,
        declineStaffQuestion,
        deleteStaffQuestion,

        eliteStudents,
        addEliteStudent,
        updateEliteStage,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppStore() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useAppStore must be used within an AppProvider');
  }
  return context;
}
