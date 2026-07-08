/* ===================================================
   QuizForge — Scanner Module
   Camera capture and image OCR via Tesseract.js
   =================================================== */

const QFScanner = (() => {
  let stream = null;
  let videoEl = null;

  /* ---- Camera ---- */

  async function openCamera(videoElement) {
    videoEl = videoElement;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'environment',
          width: { ideal: 1920 },
          height: { ideal: 1080 }
        }
      });
      videoEl.srcObject = stream;
      await videoEl.play();
      return true;
    } catch (err) {
      console.error('Camera error:', err);
      throw new Error('Could not access camera. Please grant camera permissions and try again.');
    }
  }

  function closeCamera() {
    if (stream) {
      stream.getTracks().forEach(t => t.stop());
      stream = null;
    }
    if (videoEl) {
      videoEl.srcObject = null;
      videoEl = null;
    }
  }

  function captureFrame() {
    if (!videoEl) throw new Error('Camera not active');

    const canvas = document.createElement('canvas');
    canvas.width = videoEl.videoWidth;
    canvas.height = videoEl.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(videoEl, 0, 0);
    return canvas;
  }

  /* ---- Image OCR ---- */

  async function recognizeImage(imageSource, onProgress) {
    if (typeof Tesseract === 'undefined') {
      throw new Error('Tesseract.js library not loaded');
    }

    const worker = await Tesseract.createWorker('eng', 1, {
      logger: m => {
        if (m.status === 'recognizing text' && onProgress) {
          onProgress(Math.round(m.progress * 100));
        }
      }
    });

    try {
      const { data: { text } } = await worker.recognize(imageSource);
      await worker.terminate();
      return text.trim();
    } catch (err) {
      await worker.terminate();
      throw new Error('OCR failed: ' + err.message);
    }
  }

  /* ---- Process from Camera ---- */

  async function captureAndRecognize(onProgress) {
    const canvas = captureFrame();
    closeCamera();

    if (onProgress) onProgress(0);
    const text = await recognizeImage(canvas, onProgress);
    return text;
  }

  /* ---- Process from File ---- */

  async function recognizeFile(file, onProgress) {
    if (!file.type.startsWith('image/')) {
      throw new Error('Please select an image file.');
    }

    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const text = await recognizeImage(e.target.result, onProgress);
          resolve(text);
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });
  }

  return {
    openCamera,
    closeCamera,
    captureFrame,
    captureAndRecognize,
    recognizeImage,
    recognizeFile
  };
})();
