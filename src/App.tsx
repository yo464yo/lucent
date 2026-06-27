import React, { useState, useEffect, useRef } from 'react';
import { Video, Upload, FileText, Loader2, Trash2, CheckCircle2, PlaySquare, Download, Save, Key, Image, AlertTriangle } from 'lucide-react';
import VideoRecorder from './components/VideoRecorder';
import PcrForm from './components/PcrForm';
import { generatePcr } from './services/gemini';
import { NemsisData, MediaItem, Attachment } from './types';
import { generateNemsisXml } from './utils/nemsisExport';
import { extractFrameFromVideo } from './utils/media';

const getInitialData = (): NemsisData => ({
  eDispatch: { dispatchReason: '' },
  eTimes: { unitNotified: '', unitEnRoute: '', unitArrivedOnScene: '', arrivedAtPatient: '', unitLeftScene: '', patientArrivedAtDestination: '' },
  ePatient: { firstName: '', lastName: '', age: '', gender: '', dob: '', race: '', address: '' },
  eSituation: { chiefComplaint: '', primaryImpression: '', secondaryImpressions: '' },
  eHistory: { medicalHistory: '', surgicalHistory: '', medicationAllergies: '', currentMedications: '' },
  eVitals: [{ time: '', sbp: '', dbp: '', hr: '', rr: '', spo2: '', etco2: '', temp: '', bgl: '', painScale: '', avpu: '', gcsEye: '', gcsVerbal: '', gcsMotor: '', gcsTotal: '', ecgRhythm: '' }],
  eExam: { head: '', neck: '', chest: '', abdomen: '', pelvis: '', extremities: '', neuro: '' },
  eNarrative: { narrative: '' },
  timeline: [],
});

export default function App() {
  const [hasKey, setHasKey] = useState<boolean | null>(null);
  const [activeTab, setActiveTab] = useState<'capture' | 'document'>('capture');
  const [showRecorder, setShowRecorder] = useState(false);
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
  const [mediaToRemove, setMediaToRemove] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressMessage, setProgressMessage] = useState('');
  const [pcrData, setPcrData] = useState<NemsisData>(getInitialData);
  const [error, setError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState('');
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  useEffect(() => {
    // We are using gemini-3.1-pro-preview which is a free model,
    // so we don't need to force the user to select a paid API key.
    setHasKey(true);
  }, []);

  // Load draft from local storage on mount
  useEffect(() => {
    const saved = localStorage.getItem('lucent_pcr_draft');
    if (saved) {
      try {
        setPcrData(JSON.parse(saved));
      } catch (e) {
        console.error('Failed to parse saved PCR data');
      }
    }
  }, []);

  // Auto-save draft every 2 minutes
  const pcrDataRef = useRef(pcrData);
  useEffect(() => {
    pcrDataRef.current = pcrData;
  }, [pcrData]);

  useEffect(() => {
    const interval = setInterval(() => {
      try {
        localStorage.setItem('lucent_pcr_draft', JSON.stringify(pcrDataRef.current));
      } catch (e) {
        console.error('Auto-save failed', e);
      }
    }, 120000); // 2 minutes
    
    return () => clearInterval(interval);
  }, []);

  const handleAddMedia = (dataUrl: string, mimeType: string) => {
    let type: 'video' | 'audio' | 'image' = 'video';
    if (mimeType.startsWith('image/')) type = 'image';
    else if (mimeType.startsWith('audio/')) type = 'audio';

    setMediaItems(prev => [...prev, {
      id: Date.now().toString(),
      type,
      dataUrl,
      mimeType
    }]);
  };

  const handleRemoveMedia = (id: string) => {
    setMediaToRemove(id);
  };

  const confirmRemoveMedia = () => {
    if (mediaToRemove) {
      setMediaItems(prev => prev.filter(item => item.id !== mediaToRemove));
      setMediaToRemove(null);
    }
  };

  const handleGeneratePcr = async () => {
    if (mediaItems.length === 0) return;
    
    setIsProcessing(true);
    setProgressMessage('Starting...');
    setError(null);
    try {
      const data = await generatePcr(mediaItems, (msg) => setProgressMessage(msg));
      
      const attachments: Attachment[] = data.attachments || [];
      if (data.keyFrames && data.keyFrames.length > 0) {
        setProgressMessage('Extracting key frames from video...');
        for (const kf of data.keyFrames) {
          const mediaItem = mediaItems[kf.mediaIndex];
          if (mediaItem && mediaItem.type === 'video') {
            try {
              const dataUrl = await extractFrameFromVideo(mediaItem.dataUrl, kf.timestamp);
              attachments.push({
                id: Date.now().toString() + Math.random().toString(),
                dataUrl,
                category: kf.category,
                description: kf.description
              });
            } catch (e) {
              console.error("Failed to extract frame", e);
            }
          }
        }
      }
      
      const finalData = { ...data, attachments };
      setPcrData(finalData);
      setActiveTab('document');
      // Auto-save the generated draft
      localStorage.setItem('lucent_pcr_draft', JSON.stringify(finalData));
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to generate PCR. The file might be too large or the network timed out.");
    } finally {
      setIsProcessing(false);
      setProgressMessage('');
    }
  };

  const handleExportXml = () => {
    const xmlString = generateNemsisXml(pcrData);
    const blob = new Blob([xmlString], { type: 'application/xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `NEMSIS_PCR_${Date.now()}.xml`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleSaveDraft = () => {
    localStorage.setItem('lucent_pcr_draft', JSON.stringify(pcrData));
    setSaveMessage('Draft saved successfully!');
    setTimeout(() => setSaveMessage(''), 3000);
  };

  const handleClearForm = () => {
    setShowClearConfirm(true);
  };

  const confirmClearForm = () => {
    setPcrData(getInitialData());
    setMediaItems([]);
    localStorage.removeItem('lucent_pcr_draft');
    setActiveTab('capture');
    setShowClearConfirm(false);
  };

  return (
    <div className="min-h-screen bg-gray-50 font-sans text-gray-900">
      {/* Header */}
      <header className="bg-slate-900 text-white sticky top-0 z-40 shadow-md">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-500 flex items-center justify-center">
              <FileText size={20} className="text-white" />
            </div>
            <h1 className="text-xl font-bold tracking-tight">Lucent</h1>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex bg-slate-800 rounded-lg p-1">
              <button
                onClick={() => setActiveTab('capture')}
                className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
                  activeTab === 'capture' ? 'bg-slate-700 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Capture
              </button>
              <button
                onClick={() => setActiveTab('document')}
                className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
                  activeTab === 'document' ? 'bg-slate-700 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                ePCR
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl flex items-center gap-3">
            <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse shrink-0" />
            <p className="text-sm">{error}</p>
          </div>
        )}

        {saveMessage && (
          <div className="mb-6 p-4 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl flex items-center gap-3 transition-all">
            <CheckCircle2 size={20} className="text-emerald-500" />
            <p className="text-sm font-medium">{saveMessage}</p>
          </div>
        )}

        {activeTab === 'capture' ? (
          <div className="space-y-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-gray-900">Capture Scene</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <button
                onClick={() => setShowRecorder(true)}
                className="group relative h-48 w-full rounded-2xl border-2 border-dashed border-gray-300 bg-white hover:border-blue-500 hover:bg-blue-50 transition-all flex flex-col items-center justify-center gap-4 overflow-hidden"
              >
                <div className="w-16 h-16 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Video size={32} />
                </div>
                <div className="text-center">
                  <h3 className="font-semibold text-gray-900">Record Scene</h3>
                  <p className="text-sm text-gray-500 mt-1">Capture video and dictation</p>
                </div>
              </button>

              <label className="group relative h-48 w-full rounded-2xl border-2 border-dashed border-gray-300 bg-white hover:border-blue-500 hover:bg-blue-50 transition-all flex flex-col items-center justify-center gap-4 overflow-hidden cursor-pointer">
                <input 
                  type="file" 
                  accept="image/*" 
                  className="hidden" 
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const url = URL.createObjectURL(file);
                      handleAddMedia(url, file.type);
                    }
                  }}
                />
                <div className="w-16 h-16 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Image size={32} />
                </div>
                <div className="text-center">
                  <h3 className="font-semibold text-gray-900">Upload Image</h3>
                  <p className="text-sm text-gray-500 mt-1">Upload photos of the scene or documents</p>
                </div>
              </label>

              <label className="group relative h-48 w-full rounded-2xl border-2 border-dashed border-gray-300 bg-white hover:border-blue-500 hover:bg-blue-50 transition-all flex flex-col items-center justify-center gap-4 overflow-hidden cursor-pointer">
                <input 
                  type="file" 
                  accept="video/*,audio/*" 
                  className="hidden" 
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const url = URL.createObjectURL(file);
                      handleAddMedia(url, file.type);
                    }
                  }}
                />
                <div className="w-16 h-16 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Upload size={32} />
                </div>
                <div className="text-center">
                  <h3 className="font-semibold text-gray-900">Upload Media</h3>
                  <p className="text-sm text-gray-500 mt-1">Upload an existing video or audio file</p>
                </div>
              </label>
            </div>

            {mediaItems.length > 0 && (
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                  <h3 className="text-lg font-semibold flex items-center gap-2">
                    <Video size={20} className="text-gray-400" />
                    Captured Media ({mediaItems.length})
                  </h3>
                  <div className="flex flex-col items-end gap-2">
                    <button
                      onClick={handleGeneratePcr}
                      disabled={isProcessing}
                      className="px-6 py-2.5 bg-slate-900 text-white rounded-xl font-medium hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-colors shadow-sm"
                    >
                      {isProcessing ? (
                        <>
                          <Loader2 size={18} className="animate-spin" />
                          Processing...
                        </>
                      ) : (
                        <>
                          <Upload size={18} />
                          Generate ePCR
                        </>
                      )}
                    </button>
                    {isProcessing && progressMessage && (
                      <p className="text-sm text-blue-600 animate-pulse">{progressMessage}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                  {mediaItems.map((item) => (
                    <div key={item.id} className="relative group aspect-square rounded-xl overflow-hidden border border-gray-200 bg-gray-50 flex items-center justify-center">
                      <div className="relative w-full h-full bg-black flex items-center justify-center">
                        {item.type === 'image' ? (
                          <img src={item.dataUrl} alt="Captured scene" className="w-full h-full object-cover opacity-80" />
                        ) : (
                          <>
                            <video src={item.dataUrl} className="w-full h-full object-cover opacity-60" />
                            <PlaySquare size={32} className="text-white absolute opacity-80" />
                          </>
                        )}
                      </div>
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <button
                          onClick={() => handleRemoveMedia(item.id)}
                          className="p-2 bg-red-500 text-white rounded-full hover:bg-red-600 transform scale-90 group-hover:scale-100 transition-all shadow-lg"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between bg-white p-4 rounded-2xl shadow-sm border border-gray-100 gap-4">
              <div className="flex items-center gap-3">
                <CheckCircle2 size={24} className="text-emerald-500 shrink-0" />
                <div>
                  <h2 className="font-semibold text-gray-900">NEMSIS 3.5 Compliant PCR</h2>
                  <p className="text-sm text-gray-500">Review and edit extracted data</p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={handleClearForm}
                  className="px-4 py-2 text-red-600 bg-red-50 rounded-lg font-medium hover:bg-red-100 transition-colors text-sm"
                >
                  Clear Form
                </button>
                <button
                  onClick={handleSaveDraft}
                  className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg font-medium hover:bg-slate-200 flex items-center gap-2 transition-colors border border-slate-200 text-sm"
                >
                  <Save size={16} />
                  Save Draft
                </button>
                <button
                  onClick={handleExportXml}
                  className="px-4 py-2 bg-blue-50 text-blue-700 rounded-lg font-medium hover:bg-blue-100 flex items-center gap-2 transition-colors border border-blue-200 text-sm"
                >
                  <Download size={16} />
                  Export XML
                </button>
              </div>
            </div>
            
            <PcrForm data={pcrData} onChange={setPcrData} />
          </div>
        )}
      </main>

      {showRecorder && (
        <VideoRecorder
          onRecord={handleAddMedia}
          onClose={() => setShowRecorder(false)}
        />
      )}

      {showClearConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-xl">
            <h3 className="text-xl font-semibold text-gray-900 mb-2">Clear Form</h3>
            <p className="text-gray-500 mb-6">
              Are you sure you want to clear the current form? This action cannot be undone and all unsaved data will be lost.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowClearConfirm(false)}
                className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg font-medium hover:bg-gray-200 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmClearForm}
                className="px-4 py-2 text-white bg-red-600 rounded-lg font-medium hover:bg-red-700 transition-colors"
              >
                Clear Form
              </button>
            </div>
          </div>
        </div>
      )}

      {mediaToRemove && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-xl">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-red-100 text-red-600 rounded-full">
                <AlertTriangle size={24} />
              </div>
              <h3 className="text-xl font-semibold text-gray-900">Discard Media</h3>
            </div>
            <p className="text-gray-500 mb-6">
              Are you sure you want to discard this captured media? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setMediaToRemove(null)}
                className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg font-medium hover:bg-gray-200 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmRemoveMedia}
                className="px-4 py-2 text-white bg-red-600 rounded-lg font-medium hover:bg-red-700 transition-colors"
              >
                Discard
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
