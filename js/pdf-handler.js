/* ===================================================
   QuizForge — PDF Handler Module
   PDF text extraction via PDF.js
   =================================================== */

const QFPdfHandler = (() => {

  /* ---- Extract text from PDF ---- */

  async function extractText(file, onProgress) {
    if (typeof pdfjsLib === 'undefined') {
      throw new Error('PDF.js library not loaded');
    }

    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const totalPages = pdf.numPages;
    let fullText = '';

    for (let i = 1; i <= totalPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = textContent.items
        .map(item => item.str)
        .join(' ');

      fullText += pageText + '\n\n';

      if (onProgress) {
        onProgress(Math.round((i / totalPages) * 100));
      }
    }

    const cleanedText = fullText.trim();

    // If very little text was extracted, it might be a scanned PDF
    if (cleanedText.length < 50 && totalPages > 0) {
      throw new Error('This PDF appears to be image-based (scanned). Please use the camera scanner or upload images of each page instead.');
    }

    return cleanedText;
  }

  /* ---- Validate PDF file ---- */

  function validateFile(file) {
    if (!file) return 'No file selected';
    if (file.type !== 'application/pdf' && !file.name.endsWith('.pdf')) {
      return 'Please select a PDF file';
    }
    if (file.size > 50 * 1024 * 1024) {
      return 'File is too large (max 50MB)';
    }
    return null;
  }

  return { extractText, validateFile };
})();
