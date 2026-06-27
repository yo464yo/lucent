import React, { useState, useEffect } from 'react';
import { NemsisData, TimelineEvent } from '../types';
import { Clock, Plus, Trash2, Activity, User, FileText, AlertCircle, Stethoscope, FileSignature, Radio, ClipboardList, Image as ImageIcon } from 'lucide-react';

interface PcrFormProps {
  data: NemsisData;
  onChange: (data: NemsisData) => void;
}

export default function PcrForm({ data, onChange }: PcrFormProps) {
  const vitalsArray = Array.isArray(data.eVitals) ? data.eVitals : (data.eVitals ? [data.eVitals] : []);
  const [activeSection, setActiveSection] = useState('dispatch');

  useEffect(() => {
    const handleScroll = () => {
      const sections = Array.from(document.querySelectorAll('section[id]'));
      if (sections.length === 0) return;

      let current = activeSection;
      
      // Find the section that is currently in view (near the top)
      // On mobile, scroll-mt is 160px (40). On desktop, it's 96px (24).
      const isMobile = window.innerWidth < 768;
      const offset = isMobile ? 180 : 120;
      const scrollPosition = window.scrollY + offset;

      // If we are at the bottom of the page, select the last section
      const isAtBottom = window.innerHeight + window.scrollY >= document.body.offsetHeight - 20;
      
      if (isAtBottom) {
        current = sections[sections.length - 1].id;
      } else {
        for (let i = sections.length - 1; i >= 0; i--) {
          const section = sections[i] as HTMLElement;
          const absoluteTop = section.getBoundingClientRect().top + window.scrollY;
          if (absoluteTop <= scrollPosition) {
            current = section.id;
            break;
          }
        }
      }

      if (current !== activeSection) {
        setActiveSection(current);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    // Initial check
    handleScroll();

    return () => window.removeEventListener('scroll', handleScroll);
  }, [activeSection]);

  const scrollToSection = (id: string) => {
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const navItems = [
    { id: 'dispatch', label: 'Dispatch', icon: Radio },
    { id: 'times', label: 'Times', icon: Clock },
    { id: 'patient', label: 'Patient', icon: User },
    { id: 'situation', label: 'Situation', icon: AlertCircle },
    { id: 'history', label: 'History', icon: ClipboardList },
    { id: 'vitals', label: 'Vitals', icon: Activity },
    { id: 'exam', label: 'Exam', icon: Stethoscope },
    { id: 'timeline', label: 'Timeline', icon: Clock },
    { id: 'narrative', label: 'Narrative', icon: FileSignature },
    { id: 'attachments', label: 'Attachments', icon: ImageIcon },
  ];

  const handleChange = (section: keyof NemsisData, field: string, value: string) => {
    onChange({
      ...data,
      [section]: {
        ...(data[section] as any),
        [field]: value,
      },
    });
  };

  const handleTimelineChange = (index: number, field: keyof TimelineEvent, value: string) => {
    const newTimeline = [...(data.timeline || [])];
    newTimeline[index] = { ...newTimeline[index], [field]: value };
    onChange({ ...data, timeline: newTimeline });
  };

  const handleVitalsChange = (index: number, field: string, value: string) => {
    const newVitals = [...vitalsArray];
    newVitals[index] = { ...newVitals[index], [field]: value };
    onChange({ ...data, eVitals: newVitals });
  };

  const handleNumericVitalsChange = (index: number, field: string, value: string, allowDecimal: boolean = false) => {
    if (value === '') {
      handleVitalsChange(index, field, value);
      return;
    }
    const regex = allowDecimal ? /^\d*\.?\d*$/ : /^\d+$/;
    if (regex.test(value)) {
      handleVitalsChange(index, field, value);
    }
  };

  const addVitals = () => {
    onChange({
      ...data,
      eVitals: [...vitalsArray, { time: '', sbp: '', dbp: '', hr: '', rr: '', spo2: '', etco2: '', temp: '', bgl: '', painScale: '', avpu: '', gcsEye: '', gcsVerbal: '', gcsMotor: '', gcsTotal: '', ecgRhythm: '' }]
    });
  };

  const removeVitals = (index: number) => {
    const newVitals = [...vitalsArray];
    newVitals.splice(index, 1);
    onChange({ ...data, eVitals: newVitals });
  };

  const isValidTime = (time: string) => {
    if (!time) return true; // Allow empty
    // Matches HH:MM in 24-hour format
    return /^([01]\d|2[0-3]):([0-5]\d)$/.test(time);
  };

  const addTimelineEvent = () => {
    onChange({
      ...data,
      timeline: [...(data.timeline || []), { id: Date.now().toString(), time: '', type: 'Other', description: '' }]
    });
  };

  const removeTimelineEvent = (id: string) => {
    onChange({
      ...data,
      timeline: (data.timeline || []).filter(event => event.id !== id)
    });
  };

  return (
    <div className="flex flex-col md:flex-row gap-8 items-start relative">
      {/* Sidebar Navigation */}
      <div className="hidden md:block w-64 shrink-0 sticky top-24">
        <nav className="bg-white rounded-2xl shadow-sm border border-gray-100 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                onClick={() => scrollToSection(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${
                  isActive 
                    ? 'bg-slate-900 text-white shadow-md' 
                    : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                }`}
              >
                <Icon size={18} className={isActive ? 'text-white' : 'text-gray-400'} />
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Mobile Navigation Dropdown */}
      <div className="md:hidden w-full sticky top-16 z-30 bg-gray-50 pt-4 pb-2">
        <select
          value={activeSection}
          onChange={(e) => scrollToSection(e.target.value)}
          className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl shadow-sm focus:ring-2 focus:ring-slate-500 font-medium"
        >
          {navItems.map((item) => (
            <option key={item.id} value={item.id}>{item.label}</option>
          ))}
        </select>
      </div>

      {/* Form Content */}
      <div className="flex-1 space-y-8 pb-24 w-full">
        {/* eDispatch */}
        <section id="dispatch" className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden scroll-mt-40 md:scroll-mt-24">
        <div className="bg-slate-50 px-6 py-4 border-b border-slate-100">
          <h2 className="text-lg font-semibold text-slate-900">eDispatch</h2>
        </div>
        <div className="p-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">eDispatch.01 - Dispatch Reason</label>
          <input
            type="text"
            value={data.eDispatch?.dispatchReason || ''}
            onChange={(e) => handleChange('eDispatch', 'dispatchReason', e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-500 focus:border-slate-500 transition-colors"
            placeholder="e.g., Chest Pain (Non-Traumatic)"
          />
        </div>
      </section>

      {/* eTimes */}
      <section id="times" className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden scroll-mt-40 md:scroll-mt-24">
        <div className="bg-slate-50 px-6 py-4 border-b border-slate-100">
          <h2 className="text-lg font-semibold text-slate-900">eTimes</h2>
        </div>
        <div className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">eTimes.03 - Unit Notified</label>
            <input
              type="time"
              value={data.eTimes?.unitNotified || ''}
              onChange={(e) => handleChange('eTimes', 'unitNotified', e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-500 focus:border-slate-500 transition-colors"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">eTimes.05 - Unit En Route</label>
            <input
              type="time"
              value={data.eTimes?.unitEnRoute || ''}
              onChange={(e) => handleChange('eTimes', 'unitEnRoute', e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-500 focus:border-slate-500 transition-colors"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">eTimes.06 - Unit Arrived on Scene</label>
            <input
              type="time"
              value={data.eTimes?.unitArrivedOnScene || ''}
              onChange={(e) => handleChange('eTimes', 'unitArrivedOnScene', e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-500 focus:border-slate-500 transition-colors"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">eTimes.07 - Arrived at Patient</label>
            <input
              type="time"
              value={data.eTimes?.arrivedAtPatient || ''}
              onChange={(e) => handleChange('eTimes', 'arrivedAtPatient', e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-500 focus:border-slate-500 transition-colors"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">eTimes.09 - Unit Left Scene</label>
            <input
              type="time"
              value={data.eTimes?.unitLeftScene || ''}
              onChange={(e) => handleChange('eTimes', 'unitLeftScene', e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-500 focus:border-slate-500 transition-colors"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">eTimes.11 - Patient Arrived at Dest.</label>
            <input
              type="time"
              value={data.eTimes?.patientArrivedAtDestination || ''}
              onChange={(e) => handleChange('eTimes', 'patientArrivedAtDestination', e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-500 focus:border-slate-500 transition-colors"
            />
          </div>
        </div>
      </section>

      {/* ePatient */}
      <section id="patient" className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden scroll-mt-40 md:scroll-mt-24">
        <div className="bg-blue-50 px-6 py-4 border-b border-blue-100">
          <h2 className="text-lg font-semibold text-blue-900">ePatient (Demographics)</h2>
        </div>
        <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">ePatient.03 - First Name</label>
            <input
              type="text"
              value={data.ePatient?.firstName || ''}
              onChange={(e) => handleChange('ePatient', 'firstName', e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">ePatient.02 - Last Name</label>
            <input
              type="text"
              value={data.ePatient?.lastName || ''}
              onChange={(e) => handleChange('ePatient', 'lastName', e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">ePatient.15 - Age</label>
            <input
              type="text"
              value={data.ePatient?.age || ''}
              onChange={(e) => handleChange('ePatient', 'age', e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
              placeholder="e.g., 45"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">ePatient.13 - Gender</label>
            <select
              value={data.ePatient?.gender || ''}
              onChange={(e) => handleChange('ePatient', 'gender', e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
            >
              <option value="">Select Gender</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Unknown">Unknown</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">ePatient.17 - Date of Birth</label>
            <input
              type="date"
              value={data.ePatient?.dob || ''}
              onChange={(e) => handleChange('ePatient', 'dob', e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">ePatient.14 - Race</label>
            <input
              type="text"
              value={data.ePatient?.race || ''}
              onChange={(e) => handleChange('ePatient', 'race', e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-sm font-medium text-gray-700 mb-2">ePatient.04 - Address</label>
            <input
              type="text"
              value={data.ePatient?.address || ''}
              onChange={(e) => handleChange('ePatient', 'address', e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
              placeholder="e.g., 123 Main St, City, ST 12345"
            />
          </div>
        </div>
      </section>

      {/* eSituation */}
      <section id="situation" className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden scroll-mt-40 md:scroll-mt-24">
        <div className="bg-emerald-50 px-6 py-4 border-b border-emerald-100">
          <h2 className="text-lg font-semibold text-emerald-900">eSituation (Assessment)</h2>
        </div>
        <div className="p-6 space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">eSituation.04 - Chief Complaint</label>
            <input
              type="text"
              value={data.eSituation?.chiefComplaint || ''}
              onChange={(e) => handleChange('eSituation', 'chiefComplaint', e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-colors"
              placeholder="e.g., Chest Pain"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">eSituation.11 - Provider's Primary Impression</label>
            <input
              type="text"
              value={data.eSituation?.primaryImpression || ''}
              onChange={(e) => handleChange('eSituation', 'primaryImpression', e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-colors"
              placeholder="e.g., Acute Myocardial Infarction"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">eSituation.12 - Provider's Secondary Impressions</label>
            <input
              type="text"
              value={data.eSituation?.secondaryImpressions || ''}
              onChange={(e) => handleChange('eSituation', 'secondaryImpressions', e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-colors"
            />
          </div>
        </div>
      </section>

      {/* eHistory */}
      <section id="history" className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden scroll-mt-40 md:scroll-mt-24">
        <div className="bg-indigo-50 px-6 py-4 border-b border-indigo-100">
          <h2 className="text-lg font-semibold text-indigo-900">eHistory (Past Medical History)</h2>
        </div>
        <div className="p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">eHistory.08 - Medical History</label>
              <textarea
                value={data.eHistory?.medicalHistory || ''}
                onChange={(e) => handleChange('eHistory', 'medicalHistory', e.target.value)}
                rows={3}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors resize-none"
                placeholder="e.g., Hypertension, Type 2 Diabetes"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">eHistory.08 - Surgical History</label>
              <textarea
                value={data.eHistory?.surgicalHistory || ''}
                onChange={(e) => handleChange('eHistory', 'surgicalHistory', e.target.value)}
                rows={3}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors resize-none"
                placeholder="e.g., Appendectomy (2015)"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">eHistory.06 - Medication Allergies</label>
              <textarea
                value={data.eHistory?.medicationAllergies || ''}
                onChange={(e) => handleChange('eHistory', 'medicationAllergies', e.target.value)}
                rows={3}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors resize-none"
                placeholder="e.g., Penicillin (Hives), Sulfa"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">eHistory.12 - Current Medications</label>
              <textarea
                value={data.eHistory?.currentMedications || ''}
                onChange={(e) => handleChange('eHistory', 'currentMedications', e.target.value)}
                rows={3}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors resize-none"
                placeholder="e.g., Lisinopril 10mg daily, Metformin 500mg BID"
              />
            </div>
          </div>
        </div>
      </section>

      {/* eVitals */}
      <section id="vitals" className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden scroll-mt-40 md:scroll-mt-24">
        <div className="bg-rose-50 px-6 py-4 border-b border-rose-100 flex justify-between items-center">
          <h2 className="text-lg font-semibold text-rose-900">eVitals (Vital Signs)</h2>
          <button
            onClick={addVitals}
            className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-rose-700 bg-rose-100 rounded-lg hover:bg-rose-200 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Vitals
          </button>
        </div>
        <div className="p-6 space-y-8">
          {vitalsArray.map((vitals, index) => (
            <div key={index} className="relative border border-rose-100 rounded-xl p-4 bg-rose-50/30">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-md font-medium text-rose-800">Set {index + 1}</h3>
                {vitalsArray.length > 1 && (
                  <button
                    onClick={() => removeVitals(index)}
                    className="text-rose-400 hover:text-rose-600 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
              <div className="space-y-6">
                {/* General & Time */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Time</label>
                    <input
                      type="time"
                      value={vitals.time || ''}
                      onChange={(e) => handleVitalsChange(index, 'time', e.target.value)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-rose-500 transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">eVitals.26 - AVPU</label>
                    <select
                      value={vitals.avpu || ''}
                      onChange={(e) => handleVitalsChange(index, 'avpu', e.target.value)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-rose-500 transition-colors"
                    >
                      <option value="">Select AVPU</option>
                      <option value="Alert">Alert</option>
                      <option value="Verbal">Verbal</option>
                      <option value="Pain">Pain</option>
                      <option value="Unresponsive">Unresponsive</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">eVitals.03 - ECG</label>
                    <input
                      type="text"
                      value={vitals.ecgRhythm || ''}
                      onChange={(e) => handleVitalsChange(index, 'ecgRhythm', e.target.value)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-rose-500 transition-colors"
                      placeholder="e.g., Normal Sinus Rhythm"
                    />
                  </div>
                </div>

                {/* Hemodynamics & Respiratory */}
                <div className="bg-white p-5 rounded-xl border border-rose-100 shadow-sm">
                  <h4 className="text-sm font-semibold text-rose-800 mb-4 uppercase tracking-wider">Hemodynamics & Respiratory</h4>
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-gray-500 mb-1">SBP</label>
                      <div className="relative">
                        <input
                          type="text"
                          value={vitals.sbp || ''}
                          onChange={(e) => handleNumericVitalsChange(index, 'sbp', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-rose-500 transition-colors text-sm"
                          placeholder="120"
                        />
                        <span className="absolute right-2 top-2 text-gray-400 text-xs">mmHg</span>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-500 mb-1">DBP</label>
                      <div className="relative">
                        <input
                          type="text"
                          value={vitals.dbp || ''}
                          onChange={(e) => handleNumericVitalsChange(index, 'dbp', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-rose-500 transition-colors text-sm"
                          placeholder="80"
                        />
                        <span className="absolute right-2 top-2 text-gray-400 text-xs">mmHg</span>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-500 mb-1">HR</label>
                      <div className="relative">
                        <input
                          type="text"
                          value={vitals.hr || ''}
                          onChange={(e) => handleNumericVitalsChange(index, 'hr', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-rose-500 transition-colors text-sm"
                          placeholder="80"
                        />
                        <span className="absolute right-2 top-2 text-gray-400 text-xs">bpm</span>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-500 mb-1">RR</label>
                      <div className="relative">
                        <input
                          type="text"
                          value={vitals.rr || ''}
                          onChange={(e) => handleNumericVitalsChange(index, 'rr', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-rose-500 transition-colors text-sm"
                          placeholder="16"
                        />
                        <span className="absolute right-2 top-2 text-gray-400 text-xs">/min</span>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-500 mb-1">SpO2</label>
                      <div className="relative">
                        <input
                          type="text"
                          value={vitals.spo2 || ''}
                          onChange={(e) => handleNumericVitalsChange(index, 'spo2', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-rose-500 transition-colors text-sm"
                          placeholder="98"
                        />
                        <span className="absolute right-2 top-2 text-gray-400 text-xs">%</span>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-500 mb-1">ETCO2</label>
                      <div className="relative">
                        <input
                          type="text"
                          value={vitals.etco2 || ''}
                          onChange={(e) => handleNumericVitalsChange(index, 'etco2', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-rose-500 transition-colors text-sm"
                          placeholder="35"
                        />
                        <span className="absolute right-2 top-2 text-gray-400 text-xs">mmHg</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Other Vitals */}
                  <div className="bg-white p-5 rounded-xl border border-rose-100 shadow-sm">
                    <h4 className="text-sm font-semibold text-rose-800 mb-4 uppercase tracking-wider">Other Vitals</h4>
                    <div className="grid grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-gray-500 mb-1">Temp</label>
                        <div className="relative">
                          <input
                            type="text"
                            value={vitals.temp || ''}
                            onChange={(e) => handleNumericVitalsChange(index, 'temp', e.target.value, true)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-rose-500 transition-colors text-sm"
                            placeholder="98.6"
                          />
                          <span className="absolute right-2 top-2 text-gray-400 text-xs">°F</span>
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-500 mb-1">BGL</label>
                        <div className="relative">
                          <input
                            type="text"
                            value={vitals.bgl || ''}
                            onChange={(e) => handleNumericVitalsChange(index, 'bgl', e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-rose-500 transition-colors text-sm"
                            placeholder="100"
                          />
                          <span className="absolute right-2 top-2 text-gray-400 text-xs">mg/dL</span>
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-500 mb-1">Pain</label>
                        <input
                          type="text"
                          value={vitals.painScale || ''}
                          onChange={(e) => handleNumericVitalsChange(index, 'painScale', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-rose-500 transition-colors text-sm"
                          placeholder="0-10"
                        />
                      </div>
                    </div>
                  </div>

                  {/* GCS */}
                  <div className="bg-white p-5 rounded-xl border border-rose-100 shadow-sm">
                    <h4 className="text-sm font-semibold text-rose-800 mb-4 uppercase tracking-wider">Glasgow Coma Scale</h4>
                    <div className="grid grid-cols-4 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-gray-500 mb-1">Eye</label>
                        <input
                          type="text"
                          value={vitals.gcsEye || ''}
                          onChange={(e) => handleNumericVitalsChange(index, 'gcsEye', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-rose-500 transition-colors text-sm"
                          placeholder="4"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-500 mb-1">Verbal</label>
                        <input
                          type="text"
                          value={vitals.gcsVerbal || ''}
                          onChange={(e) => handleNumericVitalsChange(index, 'gcsVerbal', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-rose-500 transition-colors text-sm"
                          placeholder="5"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-500 mb-1">Motor</label>
                        <input
                          type="text"
                          value={vitals.gcsMotor || ''}
                          onChange={(e) => handleNumericVitalsChange(index, 'gcsMotor', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-rose-500 transition-colors text-sm"
                          placeholder="6"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-500 mb-1">Total</label>
                        <input
                          type="text"
                          value={vitals.gcsTotal || ''}
                          onChange={(e) => handleNumericVitalsChange(index, 'gcsTotal', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-rose-500 transition-colors text-sm font-semibold bg-gray-50"
                          placeholder="15"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* eExam */}
      <section id="exam" className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden scroll-mt-40 md:scroll-mt-24">
        <div className="bg-purple-50 px-6 py-4 border-b border-purple-100">
          <h2 className="text-lg font-semibold text-purple-900">eExam (Patient Assessment)</h2>
        </div>
        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">eExam.04 - Head</label>
            <input
              type="text"
              value={data.eExam?.head || ''}
              onChange={(e) => handleChange('eExam', 'head', e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-colors"
              placeholder="e.g., Unremarkable"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">eExam.05 - Neck</label>
            <input
              type="text"
              value={data.eExam?.neck || ''}
              onChange={(e) => handleChange('eExam', 'neck', e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-colors"
              placeholder="e.g., Unremarkable"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">eExam.06 - Chest</label>
            <input
              type="text"
              value={data.eExam?.chest || ''}
              onChange={(e) => handleChange('eExam', 'chest', e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-colors"
              placeholder="e.g., Clear bilaterally"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">eExam.07 - Abdomen</label>
            <input
              type="text"
              value={data.eExam?.abdomen || ''}
              onChange={(e) => handleChange('eExam', 'abdomen', e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-colors"
              placeholder="e.g., Soft, non-tender"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">eExam.08 - Pelvis</label>
            <input
              type="text"
              value={data.eExam?.pelvis || ''}
              onChange={(e) => handleChange('eExam', 'pelvis', e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-colors"
              placeholder="e.g., Stable"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">eExam.09 - Extremities</label>
            <input
              type="text"
              value={data.eExam?.extremities || ''}
              onChange={(e) => handleChange('eExam', 'extremities', e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-colors"
              placeholder="e.g., Moves all x4"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-2">eExam.10 - Neuro</label>
            <input
              type="text"
              value={data.eExam?.neuro || ''}
              onChange={(e) => handleChange('eExam', 'neuro', e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-colors"
              placeholder="e.g., A&O x4, no deficits"
            />
          </div>
        </div>
      </section>

      {/* Timeline */}
      <section id="timeline" className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden scroll-mt-40 md:scroll-mt-24">
        <div className="bg-indigo-50 px-6 py-4 border-b border-indigo-100 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-indigo-900 flex items-center gap-2">
            <Clock size={20} />
            Timeline & Interventions
          </h2>
          <button
            onClick={addTimelineEvent}
            className="flex items-center gap-1 px-3 py-1.5 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition-colors"
          >
            <Plus size={16} /> Add Event
          </button>
        </div>
        <div className="p-6">
          {(!data.timeline || data.timeline.length === 0) ? (
            <div className="text-center py-8 text-gray-500">
              No timeline events recorded. Add an event to track patient contact, interventions, etc.
            </div>
          ) : (
            <div className="space-y-4">
              {data.timeline.map((event, index) => (
                <div key={event.id} className="flex items-start gap-4 p-4 border border-gray-200 rounded-xl bg-gray-50">
                  <div className="w-32 shrink-0 relative">
                    <label className="block text-xs font-medium text-gray-500 mb-1">Time (HH:MM)</label>
                    <input
                      type="text"
                      value={event.time}
                      onChange={(e) => handleTimelineChange(index, 'time', e.target.value)}
                      className={`w-full px-3 py-1.5 border rounded-md focus:ring-2 focus:ring-indigo-500 text-sm ${
                        isValidTime(event.time)
                          ? 'border-gray-300 focus:border-indigo-500'
                          : 'border-red-500 focus:border-red-500 text-red-600'
                      }`}
                      placeholder="e.g. 14:30"
                    />
                    {!isValidTime(event.time) && (
                      <p className="text-[10px] text-red-500 mt-1 absolute">Invalid format</p>
                    )}
                  </div>
                  <div className="w-40 shrink-0">
                    <label className="block text-xs font-medium text-gray-500 mb-1">Type</label>
                    <select
                      value={event.type}
                      onChange={(e) => handleTimelineChange(index, 'type', e.target.value)}
                      className="w-full px-3 py-1.5 border border-gray-300 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm"
                    >
                      <option value="Onset">Onset</option>
                      <option value="Patient Contact">Patient Contact</option>
                      <option value="Intervention">Intervention</option>
                      <option value="Medication">Medication</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div className="flex-1">
                    <label className="block text-xs font-medium text-gray-500 mb-1">Description</label>
                    <input
                      type="text"
                      value={event.description}
                      onChange={(e) => handleTimelineChange(index, 'description', e.target.value)}
                      className="w-full px-3 py-1.5 border border-gray-300 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm"
                      placeholder="Event description..."
                    />
                  </div>
                  <button
                    onClick={() => removeTimelineEvent(event.id)}
                    className="mt-6 p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-colors"
                    title="Delete Event"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* eNarrative */}
      <section id="narrative" className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden scroll-mt-40 md:scroll-mt-24">
        <div className="bg-amber-50 px-6 py-4 border-b border-amber-100">
          <h2 className="text-lg font-semibold text-amber-900">eNarrative (Patient Care Report)</h2>
        </div>
        <div className="p-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">eNarrative.01 - Narrative</label>
          <textarea
            value={data.eNarrative?.narrative || ''}
            onChange={(e) => handleChange('eNarrative', 'narrative', e.target.value)}
            rows={8}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition-colors font-mono text-sm leading-relaxed resize-y"
            placeholder="Enter patient care narrative..."
          />
        </div>
      </section>

      {/* Attachments */}
      <section id="attachments" className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden scroll-mt-40 md:scroll-mt-24">
        <div className="bg-slate-50 px-6 py-4 border-b border-slate-100">
          <h2 className="text-lg font-semibold text-slate-900">Extracted Attachments</h2>
        </div>
        <div className="p-6">
          {(!data.attachments || data.attachments.length === 0) ? (
            <div className="text-center py-8 text-gray-500">
              <ImageIcon size={48} className="mx-auto mb-4 text-gray-300" />
              <p>No attachments extracted from media.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
              {data.attachments.map((attachment) => (
                <div key={attachment.id} className="relative group rounded-xl overflow-hidden border border-gray-200 bg-gray-50 flex flex-col">
                  <div className="relative aspect-video bg-black flex items-center justify-center">
                    <img src={attachment.dataUrl} alt={attachment.description} className="w-full h-full object-contain" />
                  </div>
                  <div className="p-3 bg-white">
                    <span className="inline-block px-2 py-1 bg-slate-100 text-slate-700 text-xs font-medium rounded mb-1">
                      {attachment.category}
                    </span>
                    <p className="text-sm text-gray-700 line-clamp-2" title={attachment.description}>
                      {attachment.description}
                    </p>
                  </div>
                  <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => {
                        const newAttachments = data.attachments?.filter(a => a.id !== attachment.id);
                        onChange({ ...data, attachments: newAttachments });
                      }}
                      className="p-1.5 bg-red-500 text-white rounded-full hover:bg-red-600 shadow-md"
                      title="Remove Attachment"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
      </div>
    </div>
  );
}
