/* ===================================================
   QuizForge — Question Bank Manager
   CRUD operations and UI rendering for question banks
   =================================================== */

const QFQuestionBank = (() => {

  let currentBankId = null;

  /* ---- Create ---- */

  function createBank(name, questions, sourceText) {
    const bank = {
      id: QFStorage.generateId(),
      name: name || `Bank ${new Date().toLocaleDateString()}`,
      questions: questions || [],
      sourceText: sourceText || '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    QFStorage.saveBank(bank);
    currentBankId = bank.id;
    return bank;
  }

  /* ---- Read ---- */

  function getAllBanks() {
    return QFStorage.getBanks();
  }

  function getBank(bankId) {
    return QFStorage.getBank(bankId);
  }

  function getCurrentBank() {
    if (!currentBankId) return null;
    return QFStorage.getBank(currentBankId);
  }

  function setCurrentBank(bankId) {
    currentBankId = bankId;
  }

  /* ---- Update ---- */

  function updateBank(bankId, updates) {
    const bank = QFStorage.getBank(bankId);
    if (!bank) return null;
    Object.assign(bank, updates, { updatedAt: new Date().toISOString() });
    QFStorage.saveBank(bank);
    return bank;
  }

  function updateQuestion(bankId, questionId, questionData) {
    const bank = QFStorage.getBank(bankId);
    if (!bank) return null;
    const idx = bank.questions.findIndex(q => q.id === questionId);
    if (idx < 0) return null;
    bank.questions[idx] = { ...bank.questions[idx], ...questionData };
    bank.updatedAt = new Date().toISOString();
    QFStorage.saveBank(bank);
    return bank;
  }

  function addQuestion(bankId, question) {
    const bank = QFStorage.getBank(bankId);
    if (!bank) return null;
    question.id = question.id || QFStorage.generateId();
    bank.questions.push(question);
    bank.updatedAt = new Date().toISOString();
    QFStorage.saveBank(bank);
    return bank;
  }

  /* ---- Delete ---- */

  function deleteBank(bankId) {
    QFStorage.deleteBank(bankId);
    if (currentBankId === bankId) currentBankId = null;
  }

  function deleteQuestion(bankId, questionId) {
    const bank = QFStorage.getBank(bankId);
    if (!bank) return null;
    bank.questions = bank.questions.filter(q => q.id !== questionId);
    bank.updatedAt = new Date().toISOString();
    QFStorage.saveBank(bank);
    return bank;
  }

  /* ---- Rendering ---- */

  function renderBankList(container) {
    const banks = getAllBanks();

    if (banks.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <path d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m5.231 13.481L15 17.25m-4.5-15H5.625c-.621 0-1.125.504-1.125 1.125v16.5c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9zm3.75 11.625a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z"/>
          </svg>
          <h3>No Question Banks Yet</h3>
          <p>Scan a book, capture a screen, or upload a PDF to create your first question bank.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = banks.map(bank => `
      <div class="question-card" data-bank-id="${bank.id}">
        <div class="question-card-header">
          <div>
            <h3 style="font-size:0.95rem;font-weight:600;margin-bottom:4px;">${escapeHtml(bank.name)}</h3>
            <p style="font-size:0.72rem;color:var(--text-tertiary)">
              ${bank.questions.length} questions • ${new Date(bank.createdAt).toLocaleDateString()}
            </p>
          </div>
          <div class="btn-group">
            <button class="btn btn-sm btn-ghost bank-view-btn" data-bank-id="${bank.id}">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>
              View
            </button>
            <button class="btn btn-sm btn-danger bank-delete-btn" data-bank-id="${bank.id}">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg>
            </button>
          </div>
        </div>
        <div class="bank-stats" style="margin-top:8px;">
          ${getTypeStats(bank.questions)}
        </div>
      </div>
    `).join('');
  }

  function getTypeStats(questions) {
    const counts = { mcq: 0, truefalse: 0, fillblank: 0, shortanswer: 0 };
    questions.forEach(q => { if (counts[q.type] !== undefined) counts[q.type]++; });

    return Object.entries(counts)
      .filter(([, c]) => c > 0)
      .map(([type, count]) => {
        const labels = { mcq: 'MCQ', truefalse: 'T/F', fillblank: 'Fill', shortanswer: 'Short' };
        const badgeClass = `badge-${type}`;
        return `<span class="question-type-badge ${badgeClass}">${labels[type]} ${count}</span>`;
      }).join('');
  }

  function renderQuestions(container, bank, filter = 'all') {
    if (!bank || bank.questions.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <path d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9 5.25h.008v.008H12v-.008z"/>
          </svg>
          <h3>No Questions</h3>
          <p>Generate questions from scanned or uploaded content.</p>
        </div>
      `;
      return;
    }

    const filtered = filter === 'all'
      ? bank.questions
      : bank.questions.filter(q => q.type === filter);

    container.innerHTML = filtered.map((q, i) => renderQuestionCard(q, i, bank.id)).join('');
  }

  function renderQuestionCard(q, index, bankId) {
    const typeLabels = {
      mcq: 'MCQ', truefalse: 'True/False', fillblank: 'Fill Blank', shortanswer: 'Short Answer'
    };
    const badgeClass = `badge-${q.type}`;

    let optionsHtml = '';
    if (q.type === 'mcq' && q.options.length > 0) {
      optionsHtml = `<div class="question-options">
        ${q.options.map((opt, oi) => {
          const letter = String.fromCharCode(65 + oi);
          const isCorrect = oi === q.correctAnswer;
          return `<div class="question-option${isCorrect ? ' correct' : ''}">
            <span class="option-letter">${letter}</span>
            <span>${escapeHtml(opt)}</span>
          </div>`;
        }).join('')}
      </div>`;
    } else if (q.type === 'truefalse') {
      optionsHtml = `<div class="question-options">
        ${q.options.map((opt, oi) => {
          const isCorrect = oi === q.correctAnswer;
          return `<div class="question-option${isCorrect ? ' correct' : ''}">
            <span class="option-letter">${opt[0]}</span>
            <span>${opt}</span>
          </div>`;
        }).join('')}
      </div>`;
    } else {
      optionsHtml = `<div class="question-answer">
        <strong>Answer: </strong>${escapeHtml(q.answer)}
      </div>`;
    }

    return `
      <div class="question-card" data-question-id="${q.id}">
        <div class="question-card-header">
          <span class="question-number">Q${index + 1}</span>
          <span class="question-type-badge ${badgeClass}">${typeLabels[q.type]}</span>
        </div>
        <p class="question-text">${escapeHtml(q.question)}</p>
        ${optionsHtml}
        <div class="question-actions">
          <button class="btn btn-sm btn-ghost edit-question-btn" data-bank-id="${bankId}" data-question-id="${q.id}">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
            Edit
          </button>
          <button class="btn btn-sm btn-danger delete-question-btn" data-bank-id="${bankId}" data-question-id="${q.id}">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg>
          </button>
        </div>
      </div>
    `;
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  return {
    createBank,
    getAllBanks,
    getBank,
    getCurrentBank,
    setCurrentBank,
    updateBank,
    updateQuestion,
    addQuestion,
    deleteBank,
    deleteQuestion,
    renderBankList,
    renderQuestions,
    renderQuestionCard,
    escapeHtml
  };
})();
