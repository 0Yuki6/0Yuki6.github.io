/* ===================================================
   QuizForge — Storage Module
   Persistent storage via LocalStorage
   =================================================== */

const QFStorage = (() => {
  const PREFIX = 'quizforge_';

  function _key(name) {
    return PREFIX + name;
  }

  function save(name, data) {
    try {
      localStorage.setItem(_key(name), JSON.stringify(data));
      return true;
    } catch (e) {
      console.error('Storage save error:', e);
      return false;
    }
  }

  function load(name, fallback = null) {
    try {
      const raw = localStorage.getItem(_key(name));
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      console.error('Storage load error:', e);
      return fallback;
    }
  }

  function remove(name) {
    localStorage.removeItem(_key(name));
  }

  function clear() {
    const keys = Object.keys(localStorage).filter(k => k.startsWith(PREFIX));
    keys.forEach(k => localStorage.removeItem(k));
  }

  /* ---- Question Banks ---- */

  function getBanks() {
    return load('banks', []);
  }

  function saveBank(bank) {
    const banks = getBanks();
    const idx = banks.findIndex(b => b.id === bank.id);
    if (idx >= 0) {
      banks[idx] = bank;
    } else {
      banks.push(bank);
    }
    save('banks', banks);
    return bank;
  }

  function deleteBank(bankId) {
    const banks = getBanks().filter(b => b.id !== bankId);
    save('banks', banks);
  }

  function getBank(bankId) {
    return getBanks().find(b => b.id === bankId) || null;
  }

  /* ---- Settings ---- */

  function getSettings() {
    return load('settings', {
      questionCount: 10,
      difficulty: 'medium',
      questionTypes: ['mcq', 'truefalse', 'fillblank', 'shortanswer']
    });
  }

  function saveSettings(settings) {
    save('settings', settings);
  }

  /* ---- Utility ---- */

  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
  }

  return {
    save, load, remove, clear,
    getBanks, saveBank, deleteBank, getBank,
    getSettings, saveSettings,
    generateId
  };
})();
