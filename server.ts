import 'dotenv/config';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI, Type } from '@google/genai';

// Helper to get a fresh AI instance with the latest API key
function getAI() {
  const apiKey = process.env.VIDEO_KEY || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('API key is missing. Please ensure VIDEO_KEY or GEMINI_API_KEY is set.');
  }
  console.log(`Using API key of length: ${apiKey.length}, starts with: ${apiKey.substring(0, 4)}`);
  return new GoogleGenAI({ apiKey: apiKey.replace(/^"|"$/g, '').trim() });
}

// Ensure uploads directory exists
const uploadDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const upload = multer({ dest: uploadDir });

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ limit: '50mb', extended: true }));

  app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
    next();
  });

  // Validate API key at startup without crashing the server
  (async () => {
    const apiKey = process.env.VIDEO_KEY || process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.warn('⚠️ WARNING: VIDEO_KEY or GEMINI_API_KEY is not set. The application will not be able to generate PCRs until it is configured in the Secrets panel.');
      return;
    }
    
    try {
      console.log('Validating API key at startup...');
      const ai = new GoogleGenAI({ apiKey: apiKey.replace(/^"|"$/g, '').trim() });
      // Make a lightweight call to validate the key
      await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: 'test',
        config: { maxOutputTokens: 1 }
      });
      console.log('✅ API key is valid and working.');
    } catch (error: any) {
      console.error('❌ ERROR: API key validation failed at startup:', error.message);
    }
  })();

  // API Route to upload file to Gemini
  app.post('/api/upload', upload.single('file'), async (req, res) => {
    req.setTimeout(0); // Disable timeout for large uploads
    res.setTimeout(0);
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
      }

      const filePath = req.file.path;
      const mimeType = req.file.mimetype;

      console.log(`Uploading file to Gemini: ${filePath} (${mimeType})`);
      
      const uploadResult = await getAI().files.upload({
        file: filePath,
        config: {
          mimeType: mimeType,
        }
      });

      console.log(`Uploaded file as: ${uploadResult.name}`);

      // Clean up local file
      try {
        fs.unlinkSync(filePath);
      } catch (e) {
        console.error('Failed to delete file:', e);
      }

      res.json({
        name: uploadResult.name,
        uri: uploadResult.uri,
        mimeType: uploadResult.mimeType,
      });
    } catch (error: any) {
      console.error('Upload error:', error);
      res.status(500).json({ error: error.message || 'Failed to upload file' });
    }
  });

  // API Route to upload file chunk
  app.post('/api/upload/chunk', upload.single('chunk'), async (req, res) => {
    req.setTimeout(0);
    res.setTimeout(0);
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No chunk uploaded' });
      }

      const { uploadId, chunkIndex } = req.body;
      if (!uploadId || chunkIndex === undefined) {
        return res.status(400).json({ error: 'Missing uploadId or chunkIndex' });
      }

      const chunkDir = path.join(uploadDir, uploadId);
      if (!fs.existsSync(chunkDir)) {
        fs.mkdirSync(chunkDir, { recursive: true });
      }

      const chunkPath = path.join(chunkDir, chunkIndex.toString());
      try {
        fs.copyFileSync(req.file.path, chunkPath);
        fs.unlinkSync(req.file.path);
      } catch (e) {
        try {
          fs.unlinkSync(req.file.path);
        } catch (unlinkErr) {
          console.error('Failed to delete temp file after rename failed:', unlinkErr);
        }
        throw e;
      }

      res.json({ success: true });
    } catch (error: any) {
      console.error('Chunk upload error:', error);
      res.status(500).json({ error: error.message || 'Failed to upload chunk' });
    }
  });

  // API Route to complete chunked upload
  app.post('/api/upload/complete', async (req, res) => {
    req.setTimeout(0);
    res.setTimeout(0);
    try {
      const { uploadId, mimeType, originalName } = req.body;
      if (!uploadId || !mimeType) {
        return res.status(400).json({ error: 'Missing uploadId or mimeType' });
      }

      const chunkDir = path.join(uploadDir, uploadId);
      if (!fs.existsSync(chunkDir)) {
        return res.status(400).json({ error: 'Upload ID not found' });
      }

      const finalFilePath = path.join(uploadDir, `${uploadId}-${originalName || 'file'}`);
      const writeStream = fs.createWriteStream(finalFilePath);
      let writeError: Error | null = null;
      writeStream.on('error', (e) => {
        writeError = e;
        console.error('writeStream error:', e);
      });

      const files = fs.readdirSync(chunkDir).sort((a, b) => parseInt(a) - parseInt(b));

      for (const file of files) {
        const chunkPath = path.join(chunkDir, file);
        await new Promise((resolve, reject) => {
          const readStream = fs.createReadStream(chunkPath);
          readStream.pipe(writeStream, { end: false });
          readStream.on('end', () => {
            try {
              fs.unlinkSync(chunkPath);
            } catch (e) {
              console.error('Failed to delete chunk:', e);
            }
            resolve(null);
          });
          readStream.on('error', reject);
        });
      }

      await new Promise((resolve, reject) => {
        if (writeError) return reject(writeError);
        writeStream.on('finish', () => resolve(null));
        writeStream.on('error', reject);
        writeStream.end();
      });

      try {
        fs.rmdirSync(chunkDir);
      } catch (e) {
        console.error('Failed to delete chunk directory:', e);
      }

      console.log(`Uploading merged file to Gemini: ${finalFilePath} (${mimeType})`);
      
      const uploadResult = await getAI().files.upload({
        file: finalFilePath,
        config: {
          mimeType: mimeType,
        }
      });

      console.log(`Uploaded file as: ${uploadResult.name}`);

      // Clean up local file
      try {
        fs.unlinkSync(finalFilePath);
      } catch (e) {
        console.error('Failed to delete final file:', e);
      }

      res.json({
        name: uploadResult.name,
        uri: uploadResult.uri,
        mimeType: uploadResult.mimeType,
      });
    } catch (error: any) {
      console.error('Upload complete error:', error);
      res.status(500).json({ error: error.message || 'Failed to complete upload', apiKeyLength: (process.env.VIDEO_KEY || process.env.GEMINI_API_KEY)?.length, apiKeyStart: (process.env.VIDEO_KEY || process.env.GEMINI_API_KEY)?.substring(0, 4) });
    }
  });

  // In-memory job store for async processing
  const jobs = new Map<string, { status: string, result?: any, error?: string }>();

  // API Route to check job status
  app.get('/api/jobs/:jobId', (req, res) => {
    const job = jobs.get(req.params.jobId);
    if (!job) {
      return res.status(404).json({ error: 'Job not found' });
    }
    res.json(job);
  });

  // API Route to generate PCR
  app.post('/api/generate-pcr', async (req, res) => {
    req.setTimeout(0); // Disable timeout for long processing
    res.setTimeout(0);
    try {
      const { files } = req.body; // Array of { name, uri, mimeType }

      if (!files || files.length === 0) {
        return res.status(400).json({ error: 'No files provided' });
      }

      const jobId = Date.now().toString() + Math.random().toString(36).substring(2);
      jobs.set(jobId, { status: 'processing' });

      // Return immediately
      res.json({ jobId });

      // Process asynchronously
      (async () => {
        try {
          // Wait for all files to be processed by Gemini
          for (const f of files) {
            let fileState = await getAI().files.get({ name: f.name });
            while (fileState.state === 'PROCESSING') {
              console.log(`Job ${jobId}: File ${f.name} is processing, waiting 5 seconds...`);
              await new Promise((resolve) => setTimeout(resolve, 5000));
              fileState = await getAI().files.get({ name: f.name });
            }

            if (fileState.state === 'FAILED') {
              throw new Error(`File processing failed for ${f.name} on Gemini servers.`);
            }
          }

          const parts = files.map((f: any) => ({
            fileData: {
              fileUri: f.uri,
              mimeType: f.mimeType,
            },
          }));

          const prompt = `
            You are an expert Emergency Medical Services (EMS) documentation assistant.
            Analyze the provided media (video, audio recordings, and/or images) to extract patient information and generate a NEMSIS 3.5 compliant Patient Care Report (PCR).
            
            If video/audio is provided, it might be a provider dictating a report or a recording of a patient interaction.
            If images are provided, they might be photos of a scene, a patient's ID, insurance card, or an EKG strip.
            
            Extract the following NEMSIS 3.5 data elements:
            - eDispatch.01 - Dispatch Reason
            - eTimes.03 - Unit Notified by Dispatch Date/Time
            - eTimes.05 - Unit En Route Date/Time
            - eTimes.06 - Unit Arrived on Scene Date/Time
            - eTimes.07 - Arrived at Patient Date/Time
            - eTimes.09 - Unit Left Scene Date/Time
            - eTimes.11 - Patient Arrived at Destination Date/Time
            - ePatient.02 - Last Name
            - ePatient.03 - First Name
            - ePatient.04 - Address
            - ePatient.13 - Gender
            - ePatient.14 - Race
            - ePatient.15 - Age
            - ePatient.17 - Date of Birth
            - eSituation.04 - Chief Complaint
            - eSituation.11 - Provider's Primary Impression
            - eSituation.12 - Provider's Secondary Impressions
            - eHistory.08 - Medical/Surgical History (extract both medical and surgical history)
            - eHistory.06 - Medication Allergies
            - eHistory.12 - Current Medications
            - eVitals.06 - SBP (Systolic Blood Pressure)
            - eVitals.07 - DBP (Diastolic Blood Pressure)
            - eVitals.10 - Heart Rate
            - eVitals.14 - Respiratory Rate
            - eVitals.12 - Pulse Oximetry
            - eVitals.16 - End Tidal Carbon Dioxide (ETCO2)
            - eVitals.24 - Temperature
            - eVitals.18 - Blood Glucose Level
            - eVitals.27 - Pain Scale Score
            - eVitals.26 - Level of Responsiveness (AVPU)
            - eVitals.19 - Glasgow Coma Score-Eye
            - eVitals.20 - Glasgow Coma Score-Verbal
            - eVitals.21 - Glasgow Coma Score-Motor
            - eVitals.23 - Total Glasgow Coma Score
            - eVitals.03 - Cardiac Rhythm / Electrocardiography (ECG)
            - eExam.05 - Head Assessment
            - eExam.07 - Neck Assessment
            - eExam.08 - Chest Assessment
            - eExam.10 - Abdomen Assessment
            - eExam.11 - Pelvis Assessment
            - eExam.13 - Extremities Assessment
            - eExam.16 - Neurological Assessment
            - eNarrative.01 - Patient Care Report Narrative (Write a comprehensive, professional EMS narrative based on the provided information, using the SOAP format if possible).
            - Timeline Events: Extract chronological events mentioned in the recording, such as complaint onset time, time of patient contact, and times of any interventions or medications administered. Format as a list of events with time, type, and description. The time MUST be in strict HH:MM 24-hour format.
            - keyFrames: If the media contains videos, identify exact timestamps (in seconds) where important visual evidence is clearly visible (e.g., an ID card, an EKG monitor, medication bottles, mechanism of injury).
              For each key frame, provide:
              - mediaIndex: The 0-based index of the media file in the provided list.
              - timestamp: The exact time in seconds (e.g., 14.5).
              - category: The type of item (e.g., 'ID', 'EKG', 'Medication', 'Scene').
              - description: A brief description of what is visible.

            If a specific piece of information is not present in the provided media, leave the field empty string.
          `;

          console.log(`Job ${jobId}: Generating content with Gemini...`);
          const response = await getAI().models.generateContent({
            model: 'gemini-3.1-pro-preview',
            contents: {
              parts: [
                { text: prompt },
                ...parts,
              ],
            },
            config: {
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  eDispatch: {
                    type: Type.OBJECT,
                    properties: {
                      dispatchReason: { type: Type.STRING },
                    },
                  },
                  eTimes: {
                    type: Type.OBJECT,
                    properties: {
                      unitNotified: { type: Type.STRING },
                      unitEnRoute: { type: Type.STRING },
                      unitArrivedOnScene: { type: Type.STRING },
                      arrivedAtPatient: { type: Type.STRING },
                      unitLeftScene: { type: Type.STRING },
                      patientArrivedAtDestination: { type: Type.STRING },
                    },
                  },
                  ePatient: {
                    type: Type.OBJECT,
                    properties: {
                      firstName: { type: Type.STRING },
                      lastName: { type: Type.STRING },
                      address: { type: Type.STRING },
                      age: { type: Type.STRING },
                      gender: { type: Type.STRING },
                      dob: { type: Type.STRING },
                      race: { type: Type.STRING },
                    },
                  },
                  eSituation: {
                    type: Type.OBJECT,
                    properties: {
                      chiefComplaint: { type: Type.STRING },
                      primaryImpression: { type: Type.STRING },
                      secondaryImpressions: { type: Type.STRING },
                    },
                  },
                  eHistory: {
                    type: Type.OBJECT,
                    properties: {
                      medicalHistory: { type: Type.STRING },
                      surgicalHistory: { type: Type.STRING },
                      medicationAllergies: { type: Type.STRING },
                      currentMedications: { type: Type.STRING },
                    },
                  },
                  eVitals: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        time: { type: Type.STRING },
                        sbp: { type: Type.STRING },
                        dbp: { type: Type.STRING },
                        hr: { type: Type.STRING },
                        rr: { type: Type.STRING },
                        spo2: { type: Type.STRING },
                        etco2: { type: Type.STRING },
                        temp: { type: Type.STRING },
                        bgl: { type: Type.STRING },
                        painScale: { type: Type.STRING },
                        avpu: { type: Type.STRING },
                        gcsEye: { type: Type.STRING },
                        gcsVerbal: { type: Type.STRING },
                        gcsMotor: { type: Type.STRING },
                        gcsTotal: { type: Type.STRING },
                        ecgRhythm: { type: Type.STRING },
                      },
                    },
                  },
                  eExam: {
                    type: Type.OBJECT,
                    properties: {
                      head: { type: Type.STRING },
                      neck: { type: Type.STRING },
                      chest: { type: Type.STRING },
                      abdomen: { type: Type.STRING },
                      pelvis: { type: Type.STRING },
                      extremities: { type: Type.STRING },
                      neuro: { type: Type.STRING },
                    },
                  },
                  eNarrative: {
                    type: Type.OBJECT,
                    properties: {
                      narrative: { type: Type.STRING },
                    },
                  },
                  timeline: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        id: { type: Type.STRING, description: "A unique identifier for the event, e.g., a random UUID or timestamp string" },
                        time: { type: Type.STRING, description: "Time of the event, e.g., '14:30' or '10 minutes ago'" },
                        type: { type: Type.STRING, description: "Type of event: 'Onset', 'Patient Contact', 'Intervention', 'Medication', or 'Other'" },
                        description: { type: Type.STRING, description: "Description of the event or intervention" },
                      },
                    },
                  },
                  keyFrames: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        mediaIndex: { type: Type.INTEGER },
                        timestamp: { type: Type.NUMBER },
                        category: { type: Type.STRING },
                        description: { type: Type.STRING },
                      },
                    },
                  },
                },
              },
            },
          });

          let jsonStr = response.text || '{}';
          // Strip markdown code blocks if present
          jsonStr = jsonStr.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
          const result = JSON.parse(jsonStr);
          console.log(`Job ${jobId}: Completed successfully`);
          jobs.set(jobId, { status: 'completed', result });
        } catch (error: any) {
          console.error(`Job ${jobId}: Error:`, error);
          jobs.set(jobId, { status: 'failed', error: error.message || 'Failed to generate PCR' });
        }
      })();
    } catch (error: any) {
      console.error('Generation error:', error);
      res.status(500).json({ error: error.message || 'Failed to start PCR generation' });
    }
  });

  // Catch-all for unhandled API routes
  app.all('/api/*', (req, res) => {
    res.status(404).json({ error: `API route not found: ${req.method} ${req.path}` });
  });

  // Global error handler to ensure JSON responses for API errors
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error('Express error:', err);
    if (req.path.startsWith('/api/')) {
      res.status(err.status || 500).json({ error: err.message || 'Internal Server Error' });
    } else {
      next(err);
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static('dist'));
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
