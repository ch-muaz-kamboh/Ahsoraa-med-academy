'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useAppStore } from '@/lib/store';
import { X, CheckCircle, Send, Sparkles } from 'lucide-react';

interface LeadModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultExam?: string;
  defaultCountry?: string;
}

export default function LeadCaptureModal({
  isOpen,
  onClose,
  defaultExam = 'USMLE Step 1',
  defaultCountry = 'Italy',
}: LeadModalProps) {
  const { addLead } = useAppStore();
  const [submitted, setSubmitted] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    country: 'United States',
    city: '',
    academicBackground: 'High School Senior / Pre-Med',
    targetExam: defaultExam,
    targetCountry: defaultCountry,
    budgetRange: '$5,000 - $15,000/yr',
    source: 'Website Counselling Modal',
    priority: 'hot' as const,
    stage: 'new' as const,
    notes: '',
  });

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.email || !formData.phone) {
      alert('Please fill in your name, email and phone number.');
      return;
    }

    try {
      // 1. Add to local store for UI reactivity
      addLead(formData);
      
      // 2. Persist to Supabase leads table via server API
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name,
          email: formData.email,
          phone: formData.phone,
          target_exam: formData.targetExam,
          target_country: formData.targetCountry,
          academic_background: formData.academicBackground,
          source: formData.source || 'Lead Capture Modal',
          notes: formData.notes || '',
          type: 'lead',
          status: 'new',
        }),
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        console.error('Leads API error:', json.error);
        alert(`Database Error: ${json.error || 'Could not submit inquiry'}. Please try again.`);
        return; // Stop here, don't show success screen
      }

      setSubmitted(true);
    } catch (error: any) {
      console.error('Error submitting form', error);
      alert(`Connection Error: ${error.message || 'There was an issue connecting to the database.'}`);
    }
  };

  const handleResetAndClose = () => {
    setSubmitted(false);
    onClose();
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.6)',
        backdropFilter: 'blur(4px)',
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
      }}
      onClick={handleResetAndClose}
    >
      <div
        className="lead-modal-card"
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '16px',
          maxWidth: '560px',
          width: '100%',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
          overflow: 'hidden',
          animation: 'fadeIn 0.2s ease-out',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: '20px 24px',
            backgroundColor: '#F0FFF4',
            borderBottom: '1px solid #BBF7D0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                backgroundColor: '#059669',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Sparkles size={18} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.125rem', color: '#064E3B', margin: 0 }}>
                Book Free Medical Counselling
              </h3>
              <p style={{ fontSize: '0.8125rem', color: '#047857', margin: 0 }}>
                1-on-1 Strategy Session with Senior Medical Admissions Advisors
              </p>
            </div>
          </div>
          <button
            onClick={handleResetAndClose}
            style={{
              padding: '6px',
              borderRadius: '6px',
              color: '#64748B',
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Form Body */}
        <div style={{ padding: '24px', overflowY: 'auto' }}>
          {submitted ? (
            <div style={{ textAlign: 'center', padding: '24px 10px' }}>
              <div
                style={{
                  width: '64px',
                  height: '64px',
                  borderRadius: '50%',
                  backgroundColor: '#ECFDF5',
                  color: '#10B981',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 16px auto',
                }}
              >
                <CheckCircle size={36} />
              </div>
              <h4 style={{ fontSize: '1.25rem', color: '#0F172A', marginBottom: '8px' }}>
                Counselling Request Confirmed!
              </h4>
              <p style={{ color: '#64748B', fontSize: '0.9375rem', marginBottom: '20px' }}>
                Your case profile has been created and assigned to our Senior Admissions Team. A counsellor will reach out via WhatsApp and Email within 24 hours.
              </p>
              <a
                href="https://wa.me/393333444479?text=Hi%20Ahsora,%20I%20just%20submitted%20a%20counselling%20request%20on%20your%20website"
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  backgroundColor: '#16A34A',
                  color: '#FFFFFF',
                  padding: '12px 20px',
                  borderRadius: '10px',
                  fontWeight: 700,
                  fontSize: '0.9rem',
                  textDecoration: 'none',
                  width: '100%',
                  marginBottom: '10px',
                }}
              >
                Chat Directly on WhatsApp (+39 333 3444 479)
              </a>
              <button
                onClick={handleResetAndClose}
                className="btn-primary"
                style={{ width: '100%' }}
              >
                Done
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="lead-modal-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                <div className="form-group" style={{ gridColumn: 'span 2' }}>
                  <label className="form-label">Full Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Zainab Al-Mansoor"
                    className="form-input"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Email Address *</label>
                  <input
                    type="email"
                    required
                    placeholder="name@example.com"
                    className="form-input"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">WhatsApp / Phone *</label>
                  <input
                    type="tel"
                    required
                    placeholder="+1 (555) 000-0000"
                    className="form-input"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Target Medical Exam</label>
                  <select
                    className="form-select"
                    value={formData.targetExam}
                    onChange={(e) => setFormData({ ...formData, targetExam: e.target.value })}
                  >
                    <option value="USMLE Step 1">USMLE Step 1</option>
                    <option value="IMAT (Italy Medical Entrance)">IMAT (Italy MBBS)</option>
                    <option value="PLAB 1 / UKMLA">PLAB 1 / UKMLA</option>
                    <option value="NEET PG">NEET PG</option>
                    <option value="Medical German B2/C1">Medical German Approbation</option>
                    <option value="Direct University Admission">Direct University Admission</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Target Destination</label>
                  <select
                    className="form-select"
                    value={formData.targetCountry}
                    onChange={(e) => setFormData({ ...formData, targetCountry: e.target.value })}
                  >
                    <option value="Italy">Italy (Public MD)</option>
                    <option value="United Kingdom">United Kingdom</option>
                    <option value="Hungary">Hungary (Semmelweis/Debrecen)</option>
                    <option value="Germany">Germany (Residency/Approbation)</option>
                    <option value="United States">United States</option>
                    <option value="Georgia">Georgia (USMD)</option>
                  </select>
                </div>

                <div className="form-group" style={{ gridColumn: 'span 2' }}>
                  <label className="form-label">Academic Background</label>
                  <input
                    type="text"
                    placeholder="e.g. IB Diploma, A-Levels, FSc Pre-Med, MBBS Graduate"
                    className="form-input"
                    value={formData.academicBackground}
                    onChange={(e) =>
                      setFormData({ ...formData, academicBackground: e.target.value })
                    }
                  />
                </div>
              </div>

              <div style={{ marginTop: '10px' }}>
                <button
                  type="submit"
                  className="btn-primary"
                  style={{ width: '100%', padding: '12px' }}
                >
                  <Send size={16} />
                  Submit & Connect with Admissions Counsellor
                </button>
              </div>

              <div style={{ textAlign: 'center', marginTop: '12px' }}>
                <a
                  href="https://wa.me/393333444479?text=Hi%20Ahsora,%20I%20have%20an%20inquiry%20about%20courses%20and%20admissions"
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    color: '#16A34A',
                    textDecoration: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <span>Or Chat Directly on WhatsApp (+39 333 3444 479) &rarr;</span>
                </a>
              </div>

              <p
                style={{
                  fontSize: '0.75rem',
                  color: '#94A3B8',
                  textAlign: 'center',
                  marginTop: '12px',
                  marginBottom: 0,
                }}
              >
                🔒 Your information is confidential and protected by{' '}
                <Link href="/privacy" target="_blank" style={{ color: '#059669', textDecoration: 'underline' }}>
                  Ahsora Privacy Policy
                </Link>.
              </p>
            </form>
          )}
        </div>
      </div>

      <style jsx global>{`
        @media (max-width: 580px) {
          .lead-modal-card {
            max-width: calc(100vw - 24px) !important;
            margin: 12px !important;
          }
          .lead-modal-grid {
            grid-template-columns: 1fr !important;
            gap: 12px !important;
          }
          .lead-modal-grid > .form-group {
            grid-column: span 1 !important;
          }
        }
      `}</style>
    </div>
  );
}
