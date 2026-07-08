/* ===================================================
   QuizForge — Main App Controller
   Navigation, event handling, view orchestration
   =================================================== */

const QFApp = (() => {

  let currentView = 'scan';
  let extractedText = '';
  let selectedExportBank = null;

  /* ---- Toast System ---- */

  function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;

    const icons = {
      success: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2"><path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><path d="M22 4L12 14.01l-3-3"/></svg>',
      error: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#f43f5e" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M15 9l-6 6M9 9l6 6"/></svg>',
      info: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#8b5cf6" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>',
      warning: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><path d="M12 9v4M12 17h.01"/></svg>'
    };

    toast.innerHTML = `${icons[type] || icons.info}<span>${message}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('toast-out');
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }

  /* ---- Navigation ---- */

  function navigateTo(viewName) {
    currentView = viewName;

    // Update views
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    const targetView = document.getElementById(`view-${viewName}`);
    if (targetView) targetView.classList.add('active');

    // Update nav
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    const navItem = document.querySelector(`.nav-item[data-view="${viewName}"]`);
    if (navItem) navItem.classList.add('active');

    // Refresh view content
    if (viewName === 'bank') refreshBankView();
    if (viewName === 'export') refreshExportView();
  }

  /* ---- Scan View Logic ---- */

  async function handleCameraScan() {
    const cameraContainer = document.getElementById('camera-container');
    const videoEl = document.getElementById('camera-video');

    try {
      cameraContainer.classList.add('active');
      await QFScanner.openCamera(videoEl);
    } catch (err) {
      cameraContainer.classList.remove('active');
      showToast(err.message, 'error');
    }
  }

  function handleCloseCamera() {
    QFScanner.closeCamera();
    document.getElementById('camera-container').classList.remove('active');
  }

  async function handleCapture() {
    const processingCard = document.getElementById('processing-card');
    const progressFill = document.getElementById('progress-fill');
    const processingText = document.getElementById('processing-text');

    processingCard.classList.add('active');
    document.getElementById('camera-container').classList.remove('active');
    processingText.textContent = 'Extracting text with OCR...';

    try {
      extractedText = await QFScanner.captureAndRecognize((progress) => {
        progressFill.style.width = progress + '%';
      });

      processingCard.classList.remove('active');

      if (extractedText.length < 20) {
        showToast('Very little text was detected. Try again with better lighting.', 'warning');
        return;
      }

      showExtractedText(extractedText);
      showToast('Text extracted successfully!', 'success');
    } catch (err) {
      processingCard.classList.remove('active');
      showToast('OCR failed: ' + err.message, 'error');
    }
  }

  async function handleImageUpload(file) {
    const processingCard = document.getElementById('processing-card');
    const progressFill = document.getElementById('progress-fill');
    const processingText = document.getElementById('processing-text');

    processingCard.classList.add('active');
    processingText.textContent = 'Extracting text from image...';
    progressFill.style.width = '0%';

    try {
      extractedText = await QFScanner.recognizeFile(file, (progress) => {
        progressFill.style.width = progress + '%';
      });

      processingCard.classList.remove('active');

      if (extractedText.length < 20) {
        showToast('Very little text detected. Try a clearer image.', 'warning');
        return;
      }

      showExtractedText(extractedText);
      showToast('Text extracted from image!', 'success');
    } catch (err) {
      processingCard.classList.remove('active');
      showToast(err.message, 'error');
    }
  }

  async function handlePdfUpload(file) {
    const error = QFPdfHandler.validateFile(file);
    if (error) {
      showToast(error, 'error');
      return;
    }

    const processingCard = document.getElementById('processing-card');
    const progressFill = document.getElementById('progress-fill');
    const processingText = document.getElementById('processing-text');

    processingCard.classList.add('active');
    processingText.textContent = 'Extracting text from PDF...';
    progressFill.style.width = '0%';

    try {
      extractedText = await QFPdfHandler.extractText(file, (progress) => {
        progressFill.style.width = progress + '%';
      });

      processingCard.classList.remove('active');
      showExtractedText(extractedText);
      showToast(`PDF processed — ${extractedText.length} characters extracted!`, 'success');
    } catch (err) {
      processingCard.classList.remove('active');
      showToast(err.message, 'error');
    }
  }

  function showExtractedText(text) {
    const preview = document.getElementById('text-preview');
    const content = document.getElementById('text-preview-content');
    content.textContent = text.substring(0, 2000) + (text.length > 2000 ? '\n\n... (truncated)' : '');
    preview.classList.add('active');
  }

  /* ---- Generate Questions ---- */

  function handleGenerateQuestions() {
    if (!extractedText || extractedText.length < 50) {
      showToast('Please scan or upload content first.', 'warning');
      return;
    }

    const settings = QFStorage.getSettings();
    const result = QFQuestionGenerator.generate(extractedText, {
      count: settings.questionCount,
      types: settings.questionTypes,
      difficulty: settings.difficulty
    });

    if (result.error) {
      showToast(result.error, 'error');
      return;
    }

    if (result.questions.length === 0) {
      showToast('Could not generate questions from this text.', 'warning');
      return;
    }

    // Show naming modal
    showBankNameModal(result.questions);
  }

  function showBankNameModal(questions) {
    const modal = document.getElementById('modal-overlay');
    const modalContent = document.getElementById('modal-content');

    modalContent.innerHTML = `
      <div class="modal-handle"></div>
      <h2 class="modal-title">Save Question Bank</h2>
      <div class="input-group">
        <label class="input-label">Bank Name</label>
        <input type="text" class="input-field" id="bank-name-input"
               placeholder="e.g., Biology Chapter 5" value="Question Bank ${QFQuestionBank.getAllBanks().length + 1}">
      </div>
      <p style="font-size:0.82rem;color:var(--text-secondary);margin-bottom:20px;">
        Generated <strong style="color:var(--primary-light)">${questions.length}</strong> questions from the extracted text.
      </p>
      <div class="btn-group" style="justify-content:flex-end;">
        <button class="btn btn-ghost" id="modal-cancel-btn">Cancel</button>
        <button class="btn btn-primary" id="modal-save-btn">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/></svg>
          Save Bank
        </button>
      </div>
    `;

    modal.classList.add('active');

    document.getElementById('modal-cancel-btn').addEventListener('click', () => {
      modal.classList.remove('active');
    });

    document.getElementById('modal-save-btn').addEventListener('click', () => {
      const name = document.getElementById('bank-name-input').value.trim() || 'Untitled Bank';
      const bank = QFQuestionBank.createBank(name, questions, extractedText);
      modal.classList.remove('active');
      showToast(`"${name}" saved with ${questions.length} questions!`, 'success');

      // Reset
      extractedText = '';
      document.getElementById('text-preview').classList.remove('active');

      // Navigate to bank view
      navigateTo('bank');
      showBankDetail(bank.id);
    });

    // Focus the input
    setTimeout(() => document.getElementById('bank-name-input').focus(), 100);
  }

  /* ---- Bank View ---- */

  let currentBankFilter = 'all';
  let viewingBankId = null;

  function refreshBankView() {
    const bankList = document.getElementById('bank-list');
    const bankDetail = document.getElementById('bank-detail');

    if (viewingBankId) {
      showBankDetail(viewingBankId);
    } else {
      bankDetail.style.display = 'none';
      bankList.style.display = 'block';
      QFQuestionBank.renderBankList(document.getElementById('bank-list-content'));
    }
  }

  function showBankDetail(bankId) {
    viewingBankId = bankId;
    const bank = QFQuestionBank.getBank(bankId);
    if (!bank) {
      viewingBankId = null;
      refreshBankView();
      return;
    }

    document.getElementById('bank-list').style.display = 'none';
    const detail = document.getElementById('bank-detail');
    detail.style.display = 'block';

    document.getElementById('detail-bank-name').textContent = bank.name;
    document.getElementById('detail-question-count').textContent = bank.questions.length;

    // Render filter tabs
    const tabBar = document.getElementById('question-filter-tabs');
    tabBar.innerHTML = `
      <button class="tab-item ${currentBankFilter === 'all' ? 'active' : ''}" data-filter="all">All</button>
      <button class="tab-item ${currentBankFilter === 'mcq' ? 'active' : ''}" data-filter="mcq">MCQ</button>
      <button class="tab-item ${currentBankFilter === 'truefalse' ? 'active' : ''}" data-filter="truefalse">T/F</button>
      <button class="tab-item ${currentBankFilter === 'fillblank' ? 'active' : ''}" data-filter="fillblank">Fill</button>
      <button class="tab-item ${currentBankFilter === 'shortanswer' ? 'active' : ''}" data-filter="shortanswer">Short</button>
    `;

    QFQuestionBank.renderQuestions(
      document.getElementById('questions-container'),
      bank,
      currentBankFilter
    );
  }

  function goBackToBankList() {
    viewingBankId = null;
    currentBankFilter = 'all';
    refreshBankView();
  }

  /* ---- Edit Question ---- */

  function showEditModal(bankId, questionId) {
    const bank = QFQuestionBank.getBank(bankId);
    if (!bank) return;
    const question = bank.questions.find(q => q.id === questionId);
    if (!question) return;

    const modal = document.getElementById('modal-overlay');
    const modalContent = document.getElementById('modal-content');

    let optionsHtml = '';
    if (question.type === 'mcq') {
      optionsHtml = `
        <div class="input-group">
          <label class="input-label">Options (select the correct answer)</label>
          <div class="edit-options-list">
            ${question.options.map((opt, i) => `
              <div class="edit-option-row">
                <input type="radio" name="correct-answer" value="${i}" ${i === question.correctAnswer ? 'checked' : ''}>
                <input type="text" class="edit-option-input" data-index="${i}" value="${QFQuestionBank.escapeHtml(opt)}">
              </div>
            `).join('')}
          </div>
        </div>
      `;
    } else if (question.type === 'truefalse') {
      optionsHtml = `
        <div class="input-group">
          <label class="input-label">Correct Answer</label>
          <div class="edit-options-list">
            <div class="edit-option-row">
              <input type="radio" name="correct-answer" value="0" ${question.correctAnswer === 0 ? 'checked' : ''}>
              <span style="font-size:0.88rem">True</span>
            </div>
            <div class="edit-option-row">
              <input type="radio" name="correct-answer" value="1" ${question.correctAnswer === 1 ? 'checked' : ''}>
              <span style="font-size:0.88rem">False</span>
            </div>
          </div>
        </div>
      `;
    } else {
      optionsHtml = `
        <div class="input-group">
          <label class="input-label">Answer</label>
          <textarea class="input-field" id="edit-answer" rows="2">${QFQuestionBank.escapeHtml(question.answer)}</textarea>
        </div>
      `;
    }

    modalContent.innerHTML = `
      <div class="modal-handle"></div>
      <h2 class="modal-title">Edit Question</h2>
      <div class="edit-form">
        <div class="input-group">
          <label class="input-label">Question</label>
          <textarea class="input-field" id="edit-question" rows="3">${QFQuestionBank.escapeHtml(question.question)}</textarea>
        </div>
        ${optionsHtml}
        <div class="btn-group" style="justify-content:flex-end;margin-top:20px;">
          <button class="btn btn-ghost" id="edit-cancel-btn">Cancel</button>
          <button class="btn btn-primary" id="edit-save-btn">Save Changes</button>
        </div>
      </div>
    `;

    modal.classList.add('active');

    document.getElementById('edit-cancel-btn').onclick = () => modal.classList.remove('active');
    document.getElementById('edit-save-btn').onclick = () => {
      const updatedQ = { question: document.getElementById('edit-question').value };

      if (question.type === 'mcq') {
        const optInputs = modalContent.querySelectorAll('.edit-option-input');
        updatedQ.options = Array.from(optInputs).map(inp => inp.value);
        const checked = modalContent.querySelector('input[name="correct-answer"]:checked');
        updatedQ.correctAnswer = checked ? parseInt(checked.value) : 0;
        updatedQ.answer = updatedQ.options[updatedQ.correctAnswer];
      } else if (question.type === 'truefalse') {
        const checked = modalContent.querySelector('input[name="correct-answer"]:checked');
        updatedQ.correctAnswer = checked ? parseInt(checked.value) : 0;
        updatedQ.answer = updatedQ.correctAnswer === 0 ? 'True' : 'False';
      } else {
        updatedQ.answer = document.getElementById('edit-answer').value;
      }

      QFQuestionBank.updateQuestion(bankId, questionId, updatedQ);
      modal.classList.remove('active');
      showToast('Question updated!', 'success');
      showBankDetail(bankId);
    };
  }

  /* ---- Export View ---- */

  function refreshExportView() {
    const banks = QFQuestionBank.getAllBanks();
    const bankSelector = document.getElementById('export-bank-selector');

    if (banks.length === 0) {
      bankSelector.innerHTML = `
        <div class="empty-state">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="width:48px;height:48px">
            <path d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m5.231 13.481L15 17.25m-4.5-15H5.625c-.621 0-1.125.504-1.125 1.125v16.5c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z"/>
          </svg>
          <h3>No Banks to Export</h3>
          <p>Create a question bank first.</p>
        </div>
      `;
      document.getElementById('export-actions').style.display = 'none';
      return;
    }

    document.getElementById('export-actions').style.display = 'block';

    bankSelector.innerHTML = banks.map(bank => `
      <div class="bank-select-item ${selectedExportBank === bank.id ? 'selected' : ''}" data-bank-id="${bank.id}">
        <div class="bank-select-info">
          <h4>${QFQuestionBank.escapeHtml(bank.name)}</h4>
          <p>${bank.questions.length} questions • ${new Date(bank.createdAt).toLocaleDateString()}</p>
        </div>
        <div class="bank-select-check">
          ${selectedExportBank === bank.id ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3"><path d="M20 6L9 17l-5-5"/></svg>' : ''}
        </div>
      </div>
    `).join('');

    // Auto-select first bank if none selected
    if (!selectedExportBank && banks.length > 0) {
      selectedExportBank = banks[0].id;
      refreshExportView();
    }
  }

  function handleExport(format) {
    if (!selectedExportBank) {
      showToast('Please select a question bank to export.', 'warning');
      return;
    }

    const bank = QFQuestionBank.getBank(selectedExportBank);
    if (!bank || bank.questions.length === 0) {
      showToast('Selected bank has no questions.', 'warning');
      return;
    }

    try {
      switch (format) {
        case 'csv':  QFExport.exportCSV(bank); break;
        case 'xlsx': QFExport.exportXLSX(bank); break;
        case 'pdf':  QFExport.exportPDF(bank); break;
        case 'doc':  QFExport.exportDOC(bank); break;
      }
      showToast(`Exported as ${format.toUpperCase()} successfully!`, 'success');
    } catch (err) {
      showToast('Export failed: ' + err.message, 'error');
    }
  }

  /* ---- Settings ---- */

  function showSettingsModal() {
    const settings = QFStorage.getSettings();
    const modal = document.getElementById('modal-overlay');
    const modalContent = document.getElementById('modal-content');

    modalContent.innerHTML = `
      <div class="modal-handle"></div>
      <h2 class="modal-title">Generation Settings</h2>

      <div class="input-group">
        <label class="input-label">Number of Questions</label>
        <div style="display:flex;align-items:center;gap:12px">
          <input type="range" class="range-slider" id="setting-count" min="3" max="30" value="${settings.questionCount}" style="flex:1">
          <span id="setting-count-val" style="font-size:0.9rem;font-weight:600;color:var(--primary-light);min-width:24px">${settings.questionCount}</span>
        </div>
      </div>

      <div class="input-group">
        <label class="input-label">Difficulty</label>
        <select class="input-field" id="setting-difficulty">
          <option value="easy" ${settings.difficulty === 'easy' ? 'selected' : ''}>Easy</option>
          <option value="medium" ${settings.difficulty === 'medium' ? 'selected' : ''}>Medium</option>
          <option value="hard" ${settings.difficulty === 'hard' ? 'selected' : ''}>Hard</option>
        </select>
      </div>

      <div class="input-group">
        <label class="input-label">Question Types</label>
        <div class="checkbox-group">
          <label class="checkbox-pill ${settings.questionTypes.includes('mcq') ? 'checked' : ''}">
            <input type="checkbox" value="mcq" ${settings.questionTypes.includes('mcq') ? 'checked' : ''}> MCQ
          </label>
          <label class="checkbox-pill ${settings.questionTypes.includes('truefalse') ? 'checked' : ''}">
            <input type="checkbox" value="truefalse" ${settings.questionTypes.includes('truefalse') ? 'checked' : ''}> True/False
          </label>
          <label class="checkbox-pill ${settings.questionTypes.includes('fillblank') ? 'checked' : ''}">
            <input type="checkbox" value="fillblank" ${settings.questionTypes.includes('fillblank') ? 'checked' : ''}> Fill Blank
          </label>
          <label class="checkbox-pill ${settings.questionTypes.includes('shortanswer') ? 'checked' : ''}">
            <input type="checkbox" value="shortanswer" ${settings.questionTypes.includes('shortanswer') ? 'checked' : ''}> Short Answer
          </label>
        </div>
      </div>

      <div class="btn-group" style="justify-content:flex-end;margin-top:20px;">
        <button class="btn btn-ghost" id="settings-cancel-btn">Cancel</button>
        <button class="btn btn-primary" id="settings-save-btn">Save Settings</button>
      </div>
    `;

    modal.classList.add('active');

    // Range slider live update
    const rangeEl = document.getElementById('setting-count');
    const rangeVal = document.getElementById('setting-count-val');
    rangeEl.addEventListener('input', () => rangeVal.textContent = rangeEl.value);

    // Checkbox pill toggle
    modalContent.querySelectorAll('.checkbox-pill').forEach(pill => {
      pill.addEventListener('click', (e) => {
        if (e.target.tagName === 'INPUT') return;
        const cb = pill.querySelector('input');
        cb.checked = !cb.checked;
        pill.classList.toggle('checked', cb.checked);
      });
    });

    document.getElementById('settings-cancel-btn').onclick = () => modal.classList.remove('active');
    document.getElementById('settings-save-btn').onclick = () => {
      const types = Array.from(modalContent.querySelectorAll('.checkbox-pill input:checked'))
        .map(cb => cb.value);

      if (types.length === 0) {
        showToast('Select at least one question type.', 'warning');
        return;
      }

      QFStorage.saveSettings({
        questionCount: parseInt(rangeEl.value),
        difficulty: document.getElementById('setting-difficulty').value,
        questionTypes: types
      });

      modal.classList.remove('active');
      showToast('Settings saved!', 'success');
    };
  }

  /* ---- Paste Text Option ---- */

  function showPasteModal() {
    const modal = document.getElementById('modal-overlay');
    const modalContent = document.getElementById('modal-content');

    modalContent.innerHTML = `
      <div class="modal-handle"></div>
      <h2 class="modal-title">Paste Text</h2>
      <p style="font-size:0.82rem;color:var(--text-secondary);margin-bottom:16px;">
        Paste or type any text content to generate questions from it.
      </p>
      <div class="input-group">
        <textarea class="input-field" id="paste-text-input" rows="8" placeholder="Paste your text here..."></textarea>
      </div>
      <div class="btn-group" style="justify-content:flex-end;">
        <button class="btn btn-ghost" id="paste-cancel-btn">Cancel</button>
        <button class="btn btn-primary" id="paste-submit-btn">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8"/></svg>
          Use This Text
        </button>
      </div>
    `;

    modal.classList.add('active');

    document.getElementById('paste-cancel-btn').onclick = () => modal.classList.remove('active');
    document.getElementById('paste-submit-btn').onclick = () => {
      const text = document.getElementById('paste-text-input').value.trim();
      if (!text || text.length < 50) {
        showToast('Please enter at least a few sentences of text.', 'warning');
        return;
      }
      extractedText = text;
      modal.classList.remove('active');
      showExtractedText(text);
      showToast('Text loaded! Ready to generate questions.', 'success');
    };

    setTimeout(() => document.getElementById('paste-text-input').focus(), 100);
  }

  /* ---- Event Binding ---- */

  function init() {
    // PDF.js worker
    if (typeof pdfjsLib !== 'undefined') {
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168/pdf.worker.min.mjs';
    }

    // Navigation
    document.querySelectorAll('.nav-item').forEach(item => {
      item.addEventListener('click', () => navigateTo(item.dataset.view));
    });

    // Scan options
    document.getElementById('btn-camera')?.addEventListener('click', handleCameraScan);
    document.getElementById('btn-image-upload')?.addEventListener('click', () => {
      document.getElementById('image-file-input').click();
    });
    document.getElementById('btn-pdf-upload')?.addEventListener('click', () => {
      document.getElementById('pdf-file-input').click();
    });
    document.getElementById('btn-paste-text')?.addEventListener('click', showPasteModal);

    // File inputs
    document.getElementById('image-file-input')?.addEventListener('change', (e) => {
      if (e.target.files[0]) handleImageUpload(e.target.files[0]);
      e.target.value = '';
    });

    document.getElementById('pdf-file-input')?.addEventListener('change', (e) => {
      if (e.target.files[0]) handlePdfUpload(e.target.files[0]);
      e.target.value = '';
    });

    // PDF drop zone
    const dropZone = document.getElementById('pdf-drop-zone');
    if (dropZone) {
      ['dragenter', 'dragover'].forEach(evt => {
        dropZone.addEventListener(evt, (e) => {
          e.preventDefault();
          dropZone.classList.add('dragover');
        });
      });
      ['dragleave', 'drop'].forEach(evt => {
        dropZone.addEventListener(evt, (e) => {
          e.preventDefault();
          dropZone.classList.remove('dragover');
        });
      });
      dropZone.addEventListener('drop', (e) => {
        const file = e.dataTransfer.files[0];
        if (file) {
          if (file.type === 'application/pdf' || file.name.endsWith('.pdf')) {
            handlePdfUpload(file);
          } else if (file.type.startsWith('image/')) {
            handleImageUpload(file);
          } else {
            showToast('Please drop a PDF or image file.', 'warning');
          }
        }
      });
      dropZone.addEventListener('click', () => {
        document.getElementById('pdf-file-input').click();
      });
    }

    // Camera controls
    document.getElementById('capture-btn')?.addEventListener('click', handleCapture);
    document.getElementById('close-camera-btn')?.addEventListener('click', handleCloseCamera);

    // Generate button
    document.getElementById('btn-generate')?.addEventListener('click', handleGenerateQuestions);

    // Settings
    document.getElementById('btn-settings')?.addEventListener('click', showSettingsModal);

    // Bank view — event delegation
    document.getElementById('bank-list-content')?.addEventListener('click', (e) => {
      const viewBtn = e.target.closest('.bank-view-btn');
      const deleteBtn = e.target.closest('.bank-delete-btn');

      if (viewBtn) {
        showBankDetail(viewBtn.dataset.bankId);
      } else if (deleteBtn) {
        const bankId = deleteBtn.dataset.bankId;
        showConfirmModal('Delete this question bank?', () => {
          QFQuestionBank.deleteBank(bankId);
          showToast('Bank deleted.', 'success');
          refreshBankView();
        });
      }
    });

    // Back to bank list
    document.getElementById('btn-back-to-banks')?.addEventListener('click', goBackToBankList);

    // Question filter tabs
    document.getElementById('question-filter-tabs')?.addEventListener('click', (e) => {
      const tab = e.target.closest('.tab-item');
      if (tab) {
        currentBankFilter = tab.dataset.filter;
        showBankDetail(viewingBankId);
      }
    });

    // Question actions (edit/delete) — event delegation
    document.getElementById('questions-container')?.addEventListener('click', (e) => {
      const editBtn = e.target.closest('.edit-question-btn');
      const deleteBtn = e.target.closest('.delete-question-btn');

      if (editBtn) {
        showEditModal(editBtn.dataset.bankId, editBtn.dataset.questionId);
      } else if (deleteBtn) {
        showConfirmModal('Delete this question?', () => {
          QFQuestionBank.deleteQuestion(deleteBtn.dataset.bankId, deleteBtn.dataset.questionId);
          showToast('Question deleted.', 'success');
          showBankDetail(viewingBankId);
        });
      }
    });

    // Export bank selector
    document.getElementById('export-bank-selector')?.addEventListener('click', (e) => {
      const item = e.target.closest('.bank-select-item');
      if (item) {
        selectedExportBank = item.dataset.bankId;
        refreshExportView();
      }
    });

    // Export format buttons
    document.querySelectorAll('.export-card').forEach(card => {
      card.addEventListener('click', () => {
        handleExport(card.dataset.format);
      });
    });

    // Modal overlay click to close
    document.getElementById('modal-overlay')?.addEventListener('click', (e) => {
      if (e.target.id === 'modal-overlay') {
        e.target.classList.remove('active');
      }
    });

    // Initialize first view
    navigateTo('scan');
  }

  /* ---- Confirm Dialog ---- */

  function showConfirmModal(message, onConfirm) {
    const modal = document.getElementById('modal-overlay');
    const modalContent = document.getElementById('modal-content');

    modalContent.innerHTML = `
      <div class="modal-handle"></div>
      <div class="confirm-dialog">
        <h2 class="modal-title" style="text-align:center">Confirm</h2>
        <p>${message}</p>
        <div class="btn-group">
          <button class="btn btn-ghost" id="confirm-cancel">Cancel</button>
          <button class="btn btn-danger" id="confirm-ok">Delete</button>
        </div>
      </div>
    `;

    modal.classList.add('active');

    document.getElementById('confirm-cancel').onclick = () => modal.classList.remove('active');
    document.getElementById('confirm-ok').onclick = () => {
      modal.classList.remove('active');
      onConfirm();
    };
  }

  return { init, navigateTo, showToast };
})();

// Boot the app
document.addEventListener('DOMContentLoaded', QFApp.init);
