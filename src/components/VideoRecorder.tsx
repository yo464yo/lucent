import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Video, Square, Trash2, Check, RefreshCw, X } from 'lucide-react';

interface VideoRecorderProps {
  onRecord: (dataUrl: string, mimeType: string) => void;
  onClose: () => void;
}

export default function VideoRecorder({ onRecord, onClose }: VideoRecorderProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const playbackRef = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [videoData, setVideoData] = useState<{ url: string, mimeType: string } | null>(null);
  const [recordingTime, setRecordingTime] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const startCamera = useCallback(async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { 
          facingMode: 'environment',
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: true,
      });
      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
      setError(null);
    } catch (err: any) {
      console.error("Error accessing camera/mic:", err);
      setError("Could not access camera or microphone. Please check permissions.");
    }
  }, []);

  useEffect(() => {
    startCamera();
    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [startCamera]);

  const startRecording = () => {
    if (!stream) return;
    chunksRef.current = [];
    
    let options: MediaRecorderOptions = { videoBitsPerSecond: 1000000 }; // 1 Mbps
    if (MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')) {
      options = { ...options, mimeType: 'video/webm;codecs=vp9,opus' };
    } else if (MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')) {
      options = { ...options, mimeType: 'video/webm;codecs=vp8,opus' };
    } else if (MediaRecorder.isTypeSupported('video/mp4')) {
      options = { ...options, mimeType: 'video/mp4' };
    }

    const mediaRecorder = new MediaRecorder(stream, options);
    mediaRecorderRef.current = mediaRecorder;

    mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };

    mediaRecorder.onstop = () => {
      const mimeType = mediaRecorder.mimeType || 'video/webm';
      const blob = new Blob(chunksRef.current, { type: mimeType });
      const url = URL.createObjectURL(blob);
      setVideoData({ url, mimeType });
    };

    mediaRecorder.start();
    setIsRecording(true);
    setRecordingTime(0);
    timerRef.current = setInterval(() => {
      setRecordingTime(prev => prev + 1);
    }, 1000);
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerRef.current) clearInterval(timerRef.current);
    }
  };

  const handleSave = () => {
    if (videoData) {
      onRecord(videoData.url, videoData.mimeType);
      onClose();
    }
  };

  const handleDiscard = () => {
    setVideoData(null);
    setRecordingTime(0);
    chunksRef.current = [];
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col">
      <div className="flex justify-between items-center p-4 text-white absolute top-0 left-0 right-0 z-10 bg-gradient-to-b from-black/60 to-transparent">
        <h2 className="text-lg font-semibold">Record Scene</h2>
        <button onClick={onClose} className="p-2 bg-black/50 rounded-full hover:bg-black/70 backdrop-blur-sm">
          <X size={24} />
        </button>
      </div>

      <div className="flex-1 relative overflow-hidden flex items-center justify-center bg-gray-900">
        {error ? (
          <div className="text-red-400 p-4 text-center z-10">
            <p>{error}</p>
            <button onClick={startCamera} className="mt-4 px-4 py-2 bg-gray-800 rounded-lg flex items-center justify-center gap-2 mx-auto">
              <RefreshCw size={16} /> Retry
            </button>
          </div>
        ) : videoData ? (
          <video ref={playbackRef} src={videoData.url} controls className="w-full h-full object-contain" />
        ) : (
          <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
        )}

        {isRecording && !videoData && (
          <div className="absolute top-20 left-1/2 -translate-x-1/2 bg-red-500/80 backdrop-blur-sm text-white px-4 py-1.5 rounded-full font-mono font-medium flex items-center gap-2 shadow-lg">
            <div className="w-2.5 h-2.5 rounded-full bg-white animate-pulse" />
            {formatTime(recordingTime)}
          </div>
        )}
      </div>

      <div className="p-6 pb-12 flex justify-center bg-black">
        {!videoData ? (
          <button
            onClick={isRecording ? stopRecording : startRecording}
            disabled={!!error}
            className={`w-16 h-16 rounded-full border-4 flex items-center justify-center transition-all ${
              isRecording 
                ? 'bg-red-500 border-red-200 hover:bg-red-600' 
                : 'bg-white border-gray-300 hover:bg-gray-200'
            } disabled:opacity-50`}
          >
            {isRecording ? <Square size={24} className="text-white" fill="currentColor" /> : <Video size={24} className="text-black" />}
          </button>
        ) : (
          <div className="flex gap-4 w-full max-w-md">
            <button
              onClick={handleDiscard}
              className="flex-1 py-3 px-4 rounded-xl bg-gray-800 text-white font-medium flex items-center justify-center gap-2 hover:bg-gray-700"
            >
              <Trash2 size={18} /> Discard
            </button>
            <button
              onClick={handleSave}
              className="flex-1 py-3 px-4 rounded-xl bg-green-600 text-white font-medium flex items-center justify-center gap-2 hover:bg-green-700"
            >
              <Check size={18} /> Save
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
