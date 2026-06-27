export const extractFrameFromVideo = (videoUrl: string, timestamp: number): Promise<string> => {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.src = videoUrl;
    video.crossOrigin = 'anonymous';
    video.muted = true;
    video.playsInline = true;

    // We need to wait for metadata to be loaded to know the video dimensions
    video.onloadedmetadata = () => {
      // If the timestamp is beyond the video duration, clamp it
      const targetTime = Math.min(timestamp, video.duration - 0.1);
      video.currentTime = targetTime;
    };

    video.onseeked = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.8));
        } else {
          reject(new Error('Could not get canvas context'));
        }
      } catch (err) {
        reject(err);
      }
    };

    video.onerror = (e) => {
      reject(new Error('Error loading video for frame extraction'));
    };

    // Trigger load
    video.load();
  });
};
