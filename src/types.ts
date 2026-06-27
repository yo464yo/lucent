declare global {
  interface Window {
    aistudio: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}

export interface TimelineEvent {
  id: string;
  time: string;
  type: string;
  description: string;
}

export interface VitalSigns {
  time: string;
  sbp: string;
  dbp: string;
  hr: string;
  rr: string;
  spo2: string;
  etco2: string;
  temp: string;
  bgl: string;
  painScale: string;
  avpu: string;
  gcsEye: string;
  gcsVerbal: string;
  gcsMotor: string;
  gcsTotal: string;
  ecgRhythm: string;
}

export interface Attachment {
  id: string;
  dataUrl: string;
  category: string;
  description: string;
}

export interface KeyFrame {
  mediaIndex: number;
  timestamp: number;
  category: string;
  description: string;
}

export interface NemsisData {
  eDispatch: {
    dispatchReason: string;
  };
  eTimes: {
    unitNotified: string;
    unitEnRoute: string;
    unitArrivedOnScene: string;
    arrivedAtPatient: string;
    unitLeftScene: string;
    patientArrivedAtDestination: string;
  };
  ePatient: {
    firstName: string;
    lastName: string;
    age: string;
    gender: string;
    dob: string;
    race: string;
    address: string;
  };
  eSituation: {
    chiefComplaint: string;
    primaryImpression: string;
    secondaryImpressions: string;
  };
  eHistory: {
    medicalHistory: string;
    surgicalHistory: string;
    medicationAllergies: string;
    currentMedications: string;
  };
  eVitals: VitalSigns[];
  eExam: {
    head: string;
    neck: string;
    chest: string;
    abdomen: string;
    pelvis: string;
    extremities: string;
    neuro: string;
  };
  eNarrative: {
    narrative: string;
  };
  timeline: TimelineEvent[];
  attachments?: Attachment[];
  keyFrames?: KeyFrame[];
}

export interface MediaItem {
  id: string;
  type: 'image' | 'audio' | 'video';
  dataUrl: string; // base64
  mimeType: string;
}
