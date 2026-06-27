import { NemsisData, MediaItem } from '../types';

const CHUNK_SIZE = 5 * 1024 * 1024; // 5MB

export async function generatePcr(
  mediaItems: MediaItem[],
  onProgress?: (status: string) => void
): Promise<NemsisData> {
  const uploadedFiles = [];

  for (let i = 0; i < mediaItems.length; i++) {
    const item = mediaItems[i];
    if (onProgress) onProgress(`Preparing file ${i + 1} of ${mediaItems.length}...`);
    
    // We need to fetch the blob from the object URL
    const response = await fetch(item.dataUrl);
    const blob = await response.blob();
    
    const totalChunks = Math.ceil(blob.size / CHUNK_SIZE);
    const uploadId = Date.now().toString() + Math.random().toString(36).substring(2);

    for (let j = 0; j < totalChunks; j++) {
      if (onProgress) onProgress(`Uploading file ${i + 1} of ${mediaItems.length}: Chunk ${j + 1} of ${totalChunks}...`);
      
      const start = j * CHUNK_SIZE;
      const end = Math.min(start + CHUNK_SIZE, blob.size);
      const chunk = blob.slice(start, end);
      
      const formData = new FormData();
      formData.append('chunk', chunk, 'chunk');
      formData.append('uploadId', uploadId);
      formData.append('chunkIndex', j.toString());
      formData.append('totalChunks', totalChunks.toString());
      
      const chunkRes = await fetch('/api/upload/chunk', {
        method: 'POST',
        body: formData,
      });

      if (!chunkRes.ok) {
        let errorMsg = `Failed to upload chunk ${j + 1}/${totalChunks}`;
        try {
          const text = await chunkRes.text();
          try {
            const err = JSON.parse(text);
            if (err.error) errorMsg = err.error;
          } catch (e) {
            console.error('Chunk upload failed with non-JSON response:', text);
            errorMsg = `Server returned ${chunkRes.status} ${chunkRes.statusText}`;
          }
        } catch (e) {
          errorMsg = `Server returned ${chunkRes.status} ${chunkRes.statusText}`;
        }
        throw new Error(errorMsg);
      }
    }

    if (onProgress) onProgress(`Processing file ${i + 1} of ${mediaItems.length} on server...`);

    const completeRes = await fetch('/api/upload/complete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        uploadId,
        mimeType: blob.type || 'application/octet-stream',
        originalName: item.id || 'media-file',
      }),
    });

    if (!completeRes.ok) {
      let errorMsg = 'Failed to complete upload';
      try {
        const text = await completeRes.text();
        try {
          const err = JSON.parse(text);
          if (err.error) errorMsg = err.error;
        } catch (e) {
          errorMsg = `Server returned ${completeRes.status} ${completeRes.statusText}`;
        }
      } catch (e) {
        errorMsg = `Server returned ${completeRes.status} ${completeRes.statusText}`;
      }
      throw new Error(errorMsg);
    }

    const completeText = await completeRes.text();
    let uploadedFile;
    try {
      uploadedFile = JSON.parse(completeText);
    } catch (e) {
      throw new Error(`Invalid JSON response from server: ${completeText.substring(0, 100)}...`);
    }
    uploadedFiles.push(uploadedFile);
  }

  if (onProgress) onProgress('Starting PCR generation...');

  const generateRes = await fetch('/api/generate-pcr', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ files: uploadedFiles }),
  });

  if (!generateRes.ok) {
    let errorMsg = 'Failed to start PCR generation';
    try {
      const text = await generateRes.text();
      try {
        const err = JSON.parse(text);
        if (err.error) errorMsg = err.error;
      } catch (e) {
        errorMsg = `Server returned ${generateRes.status} ${generateRes.statusText}`;
      }
    } catch (e) {
      errorMsg = `Server returned ${generateRes.status} ${generateRes.statusText}`;
    }
    throw new Error(errorMsg);
  }

  const generateText = await generateRes.text();
  let jobId;
  try {
    const parsed = JSON.parse(generateText);
    jobId = parsed.jobId;
  } catch (e) {
    throw new Error(`Invalid JSON response from server: ${generateText.substring(0, 100)}...`);
  }

  // Poll for job completion
  while (true) {
    if (onProgress) onProgress('Analyzing media and generating PCR... This may take a few minutes.');
    await new Promise(resolve => setTimeout(resolve, 5000)); // Poll every 5 seconds
    
    const jobRes = await fetch(`/api/jobs/${jobId}`);
    if (!jobRes.ok) {
      let errorMsg = 'Failed to check job status';
      try {
        const text = await jobRes.text();
        try {
          const err = JSON.parse(text);
          if (err.error) errorMsg = err.error;
        } catch (e) {
          errorMsg = `Server returned ${jobRes.status} ${jobRes.statusText}`;
        }
      } catch (e) {
        errorMsg = `Server returned ${jobRes.status} ${jobRes.statusText}`;
      }
      throw new Error(errorMsg);
    }

    const jobText = await jobRes.text();
    let job;
    try {
      job = JSON.parse(jobText);
    } catch (e) {
      throw new Error(`Invalid JSON response from server: ${jobText.substring(0, 100)}...`);
    }
    
    if (job.status === 'completed') {
      if (onProgress) onProgress('PCR generation complete!');
      return job.result as NemsisData;
    } else if (job.status === 'failed') {
      throw new Error(job.error || 'PCR generation failed');
    }
    // If status is 'processing', continue polling
  }
}
