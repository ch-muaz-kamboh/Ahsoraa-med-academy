'use client';

import React, { useState, useEffect } from 'react';
import { useAppStore } from '@/lib/store';
import {
  Library,
  BookOpen,
  FileText,
  Download,
  Search,
  Filter,
  Eye,
  Sparkles,
  FileCheck2,
  HardDrive,
  Lock,
  X,
  ExternalLink,
} from 'lucide-react';
import { LibraryResource } from '@/types';

export default function StudentLibraryPage() {
  const { libraryResources, currentUser } = useAppStore();
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [viewingResource, setViewingResource] = useState<LibraryResource | null>(null);
  const [safeBlobUrl, setSafeBlobUrl] = useState<string | null>(null);
  const [resolvedSizes, setResolvedSizes] = useState<Record<string, number>>({});

  // Automatically resolve real file size for items with missing or legacy placeholder sizes
  useEffect(() => {
    let active = true;
    const missing = libraryResources.filter(
      (r) => (!r.fileSizeBytes || r.fileSizeBytes === 15000000) && !resolvedSizes[r.id] && r.fileUrl
    );
    if (missing.length === 0) return;

    missing.forEach(async (item) => {
      try {
        if (item.fileUrl.startsWith('data:')) {
          const b64 = item.fileUrl.split(',')[1] || '';
          const approxBytes = Math.floor((b64.length * 3) / 4);
          if (active && approxBytes > 0) {
            setResolvedSizes((prev) => ({ ...prev, [item.id]: approxBytes }));
          }
          return;
        }
        if (/^https?:\/\//i.test(item.fileUrl)) {
          const res = await fetch(item.fileUrl, { method: 'HEAD' });
          const cl = res.headers.get('content-length');
          if (active && cl && Number(cl) > 0) {
            setResolvedSizes((prev) => ({ ...prev, [item.id]: Number(cl) }));
          }
        }
      } catch { }
    });

    return () => {
      active = false;
    };
  }, [libraryResources, resolvedSizes]);

  const isResourceReadOnly = (res: LibraryResource | null) =>
    Boolean(res && (res.allowDownload === false || res.accessMode === 'read_only'));

  const getGoogleDriveId = (url: string): string | null => {
    if (!url) return null;
    const m1 = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i);
    if (m1) return m1[1];
    const m2 = url.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/i);
    if (m2) return m2[1];
    const m3 = url.match(/drive\.google\.com\/uc\?.*id=([a-zA-Z0-9_-]+)/i);
    if (m3) return m3[1];
    return null;
  };

  const getDownloadUrl = (url: string): string => {
    const driveId = getGoogleDriveId(url);
    if (driveId) return `https://drive.google.com/uc?export=download&id=${driveId}`;
    return url;
  };

  // Convert data: URLs to temporary in-memory Blob URLs so large PDFs never hit 414 URI Too Long
  useEffect(() => {
    if (!viewingResource?.fileUrl || !viewingResource.fileUrl.startsWith('data:')) {
      setSafeBlobUrl(null);
      return;
    }
    let objectUrl: string | null = null;
    try {
      const parts = viewingResource.fileUrl.split(',');
      const mimeMatch = parts[0].match(/:(.*?);/);
      const mime = mimeMatch ? mimeMatch[1] : 'application/pdf';
      const bstr = atob(parts[1] || '');
      const u8arr = new Uint8Array(bstr.length);
      for (let i = 0; i < bstr.length; i++) u8arr[i] = bstr.charCodeAt(i);
      const blob = new Blob([u8arr], { type: mime });
      objectUrl = URL.createObjectURL(blob);
      setSafeBlobUrl(objectUrl);
    } catch {
      setSafeBlobUrl(null);
    }
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [viewingResource]);

  // Block Save/Print keyboard shortcuts while viewing a Read-Only resource
  useEffect(() => {
    if (!isResourceReadOnly(viewingResource)) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 's' || e.key.toLowerCase() === 'p')) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [viewingResource]);

  const categories: LibraryResource['category'][] = ['Book', 'PDF Notes', 'Formula Sheet', 'Past Paper'];
  const subjects = Array.from(new Set(libraryResources.map((r) => r.subject)));

  const filteredResources = libraryResources.filter((item) => {
    const matchesCategory = selectedCategory === 'all' || item.category === selectedCategory;
    const matchesSubject = selectedSubject === 'all' || item.subject === selectedSubject;
    const matchesSearch =
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.description && item.description.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (item.authorOrSource && item.authorOrSource.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCategory && matchesSubject && matchesSearch;
  });

  const formatFileSize = (bytes?: number) => {
    if (!bytes || bytes === 15000000) return '';
    if (bytes < 1024 * 1024) {
      return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    }
    const mb = bytes / (1024 * 1024);
    return `${mb.toFixed(1)} MB`;
  };

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
      {/* Top Banner */}
      <div
        style={{
          background: 'linear-gradient(135deg, #059669 0%, #10B981 50%, #34D399 100%)',
          borderRadius: '20px',
          padding: '32px 36px',
          color: '#FFFFFF',
          marginBottom: '28px',
          boxShadow: '0 10px 25px -5px rgba(16, 185, 129, 0.3)',
        }}
      >
        <div style={{ maxWidth: '680px' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              backgroundColor: 'rgba(255, 255, 255, 0.2)',
              padding: '6px 14px',
              borderRadius: '20px',
              fontSize: '0.8125rem',
              fontWeight: 700,
              marginBottom: '14px',
            }}
          >
            <Sparkles size={14} color="#FDE047" />
            <span>ACADEMIC REPOSITORY • DIGITAL LIBRARY</span>
          </div>
          <h1 style={{ fontSize: '2rem', fontWeight: 800, margin: '0 0 10px 0', letterSpacing: '-0.5px' }}>
            Books, PDF Notes & Past Papers
          </h1>
          <p style={{ fontSize: '0.95rem', opacity: 0.95, lineHeight: 1.6, margin: 0 }}>
            Access official curriculum textbooks, high-yield revision summaries, formula sheets, and past IMAT exam papers compiled by our medical faculty.
          </p>
        </div>
      </div>

      {/* Controls Bar */}
      <div
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '16px',
          padding: '20px 24px',
          border: '1px solid #E2E8F0',
          marginBottom: '24px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
        }}
      >
        {/* Search */}
        <div style={{ position: 'relative', minWidth: '280px', flex: 1 }}>
          <input
            type="text"
            placeholder="Search book titles, notes or past papers..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              padding: '10px 14px 10px 40px',
              borderRadius: '10px',
              border: '1px solid #CBD5E1',
              fontSize: '0.875rem',
              outline: 'none',
            }}
          />
          <Search size={18} color="#94A3B8" style={{ position: 'absolute', left: '12px', top: '12px' }} />
        </div>

        {/* Category Tabs */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            onClick={() => setSelectedCategory('all')}
            style={{
              padding: '8px 16px',
              borderRadius: '8px',
              fontSize: '0.8125rem',
              fontWeight: 600,
              cursor: 'pointer',
              border: '1px solid',
              borderColor: selectedCategory === 'all' ? '#10B981' : '#E2E8F0',
              backgroundColor: selectedCategory === 'all' ? '#ECFDF5' : '#FFFFFF',
              color: selectedCategory === 'all' ? '#059669' : '#64748B',
            }}
          >
            All Resources
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              style={{
                padding: '8px 16px',
                borderRadius: '8px',
                fontSize: '0.8125rem',
                fontWeight: 600,
                cursor: 'pointer',
                border: '1px solid',
                borderColor: selectedCategory === cat ? '#10B981' : '#E2E8F0',
                backgroundColor: selectedCategory === cat ? '#ECFDF5' : '#FFFFFF',
                color: selectedCategory === cat ? '#059669' : '#64748B',
              }}
            >
              {cat}s
            </button>
          ))}
        </div>

        {/* Subject Filter Dropdown */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Filter size={16} color="#64748B" />
          <select
            value={selectedSubject}
            onChange={(e) => setSelectedSubject(e.target.value)}
            style={{
              padding: '8px 12px',
              borderRadius: '8px',
              border: '1px solid #CBD5E1',
              fontSize: '0.8125rem',
              color: '#334155',
              backgroundColor: '#FFFFFF',
              outline: 'none',
              cursor: 'pointer',
            }}
          >
            <option value="all">All Subjects</option>
            {subjects.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Library Grid */}
      {filteredResources.length === 0 ? (
        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '16px',
            padding: '48px 24px',
            textAlign: 'center',
            border: '1px dashed #CBD5E1',
          }}
        >
          <Library size={48} color="#94A3B8" style={{ marginBottom: '12px' }} />
          <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#334155', margin: '0 0 6px 0' }}>
            No library books or PDF notes uploaded yet
          </h3>
          <p style={{ fontSize: '0.875rem', color: '#64748B', margin: '0 0 16px 0' }}>
            The digital repository is empty. Faculty and admins can upload books, notes, and past papers from the Admin Panel.
          </p>
          <a
            href="/admin/learn/library"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 16px',
              borderRadius: '8px',
              backgroundColor: '#ECFDF5',
              color: '#059669',
              fontWeight: 700,
              fontSize: '0.8125rem',
              textDecoration: 'none',
            }}
          >
            + Upload Books & Notes in Admin Panel →
          </a>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: '20px' }}>
          {filteredResources.map((item) => {
            const isReadOnly = isResourceReadOnly(item);
            return (
              <div
                key={item.id}
                style={{
                  backgroundColor: '#FFFFFF',
                  borderRadius: '16px',
                  border: isReadOnly ? '1px solid #FDE68A' : '1px solid #E2E8F0',
                  padding: '24px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
                  position: 'relative',
                }}
              >
                <div>
                  {/* Header Meta */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span
                        style={{
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          padding: '4px 10px',
                          borderRadius: '6px',
                          backgroundColor: '#ECFDF5',
                          color: '#059669',
                        }}
                      >
                        {item.category}
                      </span>
                      {isReadOnly ? (
                        <span
                          style={{
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            padding: '3px 8px',
                            borderRadius: '6px',
                            backgroundColor: '#FEF3C7',
                            color: '#B45309',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            border: '1px solid #FDE68A',
                          }}
                        >
                          <Lock size={11} /> Read-Only
                        </span>
                      ) : (
                        <span
                          style={{
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            padding: '3px 8px',
                            borderRadius: '6px',
                            backgroundColor: '#F0FDF4',
                            color: '#15803D',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            border: '1px solid #BBF7D0',
                          }}
                        >
                          <Download size={11} /> Downloadable
                        </span>
                      )}
                    </div>
                    <span style={{ fontSize: '0.75rem', color: '#64748B', fontWeight: 600 }}>
                      {item.subject}
                    </span>
                  </div>

                  {/* Title */}
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0F172A', lineHeight: 1.4, margin: '0 0 10px 0' }}>
                    {item.title}
                  </h3>

                  {/* Description */}
                  {item.description && (
                    <p style={{ fontSize: '0.875rem', color: '#64748B', lineHeight: 1.5, margin: '0 0 16px 0' }}>
                      {item.description}
                    </p>
                  )}

                  {/* File Info */}
                  <div style={{ display: 'flex', gap: '16px', fontSize: '0.8125rem', color: '#475569', marginBottom: '20px', flexWrap: 'wrap' }}>
                    {Boolean(item.pagesCount && item.pagesCount > 0) && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <FileText size={14} color="#10B981" />
                        <span>{item.pagesCount} pages</span>
                      </div>
                    )}
                    {(() => {
                      const sizeLabel = formatFileSize(resolvedSizes[item.id] || item.fileSizeBytes);
                      if (!sizeLabel) return null;
                      return (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <HardDrive size={14} color="#10B981" />
                          <span>{sizeLabel}</span>
                        </div>
                      );
                    })()}
                  </div>
                </div>

                {/* Action Buttons */}
                <div style={{ paddingTop: '16px', borderTop: '1px solid #F1F5F9' }}>
                  {isReadOnly ? (
                    <div>
                      <button
                        onClick={() => setViewingResource(item)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '8px',
                          width: '100%',
                          padding: '12px',
                          borderRadius: '10px',
                          backgroundColor: '#0F172A',
                          color: '#FFFFFF',
                          fontWeight: 700,
                          fontSize: '0.875rem',
                          border: 'none',
                          cursor: 'pointer',
                          transition: 'all 0.2s ease',
                        }}
                      >
                        <Eye size={16} color="#FBBF24" />
                        <span>Read in Portal Viewer</span>
                      </button>
                      <div style={{ fontSize: '0.72rem', color: '#94A3B8', textAlign: 'center', marginTop: '6px' }}>
                        🔒 Protected resource — direct file download disabled
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <button
                        onClick={() => setViewingResource(item)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '6px',
                          padding: '11px',
                          borderRadius: '10px',
                          backgroundColor: '#F8FAFC',
                          color: '#0F172A',
                          fontWeight: 700,
                          fontSize: '0.8125rem',
                          border: '1px solid #CBD5E1',
                          cursor: 'pointer',
                        }}
                      >
                        <Eye size={15} color="#475569" />
                        <span>Read Online</span>
                      </button>
                      <a
                        href={getDownloadUrl(item.fileUrl)}
                        target={getGoogleDriveId(item.fileUrl) ? '_blank' : undefined}
                        rel={getGoogleDriveId(item.fileUrl) ? 'noopener noreferrer' : undefined}
                        download={!getGoogleDriveId(item.fileUrl)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '6px',
                          padding: '11px',
                          borderRadius: '10px',
                          backgroundColor: '#10B981',
                          color: '#FFFFFF',
                          fontWeight: 700,
                          fontSize: '0.8125rem',
                          textDecoration: 'none',
                          textAlign: 'center',
                        }}
                      >
                        <Download size={15} />
                        <span>Download PDF</span>
                      </a>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* In-Browser Document Reader Modal */}
      {viewingResource && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.85)',
            zIndex: 100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
            backdropFilter: 'blur(4px)',
          }}
        >
          <div
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '20px',
              width: '100%',
              maxWidth: '1000px',
              height: '90vh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
            }}
          >
            {/* Modal Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '18px 24px',
                borderBottom: '1px solid #E2E8F0',
                backgroundColor: '#F8FAFC',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                <div
                  style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: '10px',
                    backgroundColor: isResourceReadOnly(viewingResource) ? '#FEF3C7' : '#ECFDF5',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {isResourceReadOnly(viewingResource) ? (
                    <Lock size={20} color="#B45309" />
                  ) : (
                    <BookOpen size={20} color="#059669" />
                  )}
                </div>
                <div style={{ minWidth: 0 }}>
                  <h3
                    style={{
                      fontSize: '1.05rem',
                      fontWeight: 800,
                      color: '#0F172A',
                      margin: 0,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      maxWidth: '550px',
                    }}
                  >
                    {viewingResource.title}
                  </h3>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.75rem', color: '#64748B', marginTop: '3px' }}>
                    <span>{viewingResource.subject}</span>
                    <span>•</span>
                    <span>{viewingResource.category}</span>
                    {viewingResource.pagesCount && (
                      <>
                        <span>•</span>
                        <span>{viewingResource.pagesCount} pages</span>
                      </>
                    )}
                    <span>•</span>
                    {isResourceReadOnly(viewingResource) ? (
                      <span style={{ color: '#B45309', fontWeight: 700 }}>🔒 Read-Only Document</span>
                    ) : (
                      <span style={{ color: '#059669', fontWeight: 700 }}>📥 Download Allowed</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Header Right Actions */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                {!isResourceReadOnly(viewingResource) && (
                  <a
                    href={getDownloadUrl(viewingResource.fileUrl)}
                    target={getGoogleDriveId(viewingResource.fileUrl) ? '_blank' : undefined}
                    rel={getGoogleDriveId(viewingResource.fileUrl) ? 'noopener noreferrer' : undefined}
                    download={!getGoogleDriveId(viewingResource.fileUrl)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '8px 14px',
                      borderRadius: '8px',
                      backgroundColor: '#10B981',
                      color: '#FFFFFF',
                      fontSize: '0.8125rem',
                      fontWeight: 700,
                      textDecoration: 'none',
                    }}
                  >
                    <Download size={15} /> Download PDF
                  </a>
                )}
                <button
                  onClick={() => setViewingResource(null)}
                  style={{
                    border: 'none',
                    backgroundColor: '#E2E8F0',
                    width: '34px',
                    height: '34px',
                    borderRadius: '8px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    color: '#475569',
                  }}
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Viewer Body */}
            <div
              style={{
                flex: 1,
                backgroundColor: '#1E293B',
                position: 'relative',
                display: 'flex',
                flexDirection: 'column',
                userSelect: isResourceReadOnly(viewingResource) ? 'none' : 'auto',
              }}
              onContextMenu={isResourceReadOnly(viewingResource) ? (e) => e.preventDefault() : undefined}
            >
              <iframe
                src={(() => {
                  const url = viewingResource.fileUrl;
                  const readOnly = isResourceReadOnly(viewingResource);
                  const driveId = getGoogleDriveId(url);
                  if (driveId) {
                    return `https://drive.google.com/file/d/${driveId}/preview`;
                  }
                  const isOfficeDoc = /\.(docx?|pptx?|xlsx?)(\?|$)/i.test(url);
                  if (url.startsWith('data:')) {
                    return `${safeBlobUrl || url}${readOnly ? '#toolbar=0&navpanes=0' : ''}`;
                  }
                  if (url.startsWith('blob:')) {
                    return `${url}${readOnly ? '#toolbar=0&navpanes=0' : ''}`;
                  }
                  if (isOfficeDoc && /^https?:\/\//i.test(url)) {
                    return `https://docs.google.com/gview?url=${encodeURIComponent(url)}&embedded=true`;
                  }
                  return `/api/library/view?url=${encodeURIComponent(url)}${readOnly ? '&readOnly=1#toolbar=0&navpanes=0' : ''}`;
                })()}
                title={viewingResource.title}
                style={{
                  width: '100%',
                  height: '100%',
                  border: 'none',
                  backgroundColor: '#FFFFFF',
                }}
              />
              {isResourceReadOnly(viewingResource) && (
                <div
                  style={{
                    position: 'absolute',
                    bottom: '12px',
                    right: '24px',
                    pointerEvents: 'none',
                    backgroundColor: 'rgba(15, 23, 42, 0.72)',
                    color: '#FDE68A',
                    padding: '5px 12px',
                    borderRadius: '8px',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    letterSpacing: '0.03em',
                    border: '1px solid rgba(251, 191, 36, 0.35)',
                  }}
                >
                  🔒 PROTECTED VIEWER • {currentUser?.email || 'STUDENT'} • DOWNLOAD DISABLED
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
