/**
 * LocalStorage persistence layer for Sydney English App
 * All data is stored client-side — no backend needed
 */

const Storage = {
  KEYS: {
    PLAN_START: 'se_plan_start',
    CURRENT_DAY: 'se_current_day',
    VOCABULARY: 'se_vocabulary',
    QUIZ_RESULTS: 'se_quiz_results',
    DAILY_PROGRESS: 'se_daily_progress',
    STREAK: 'se_streak',
    LAST_ACTIVE: 'se_last_active',
    SETTINGS: 'se_settings',
    VOICE_HISTORY: 'se_voice_history'
  },

  _initialized: false,

  init() {
    if (this._initialized) return;
    this._initialized = true;

    // ── CRITICAL: Load VOCABULARY_DATA into localStorage on first run ──
    if (!this.get(this.KEYS.VOCABULARY)) {
      if (typeof VOCABULARY_DATA !== 'undefined' && VOCABULARY_DATA.length > 0) {
        this.set(this.KEYS.VOCABULARY, VOCABULARY_DATA);
        console.log('✅ Loaded ' + VOCABULARY_DATA.length + ' words into storage');
      } else {
        console.error('❌ VOCABULARY_DATA not found! Check vocabulary.js');
        return;
      }
    }

    // Set plan start date if not set
    if (!this.get(this.KEYS.PLAN_START)) {
      // Start today so words are immediately available
      const today = new Date();
      const planStart = today.toISOString().split('T')[0];
      this.set(this.KEYS.PLAN_START, planStart);
      this.set(this.KEYS.CURRENT_DAY, 1);
    }
    
    // Calculate current day if not set
    if (this.get(this.KEYS.CURRENT_DAY) === null || this.get(this.KEYS.CURRENT_DAY) === undefined) {
      const startStr = this.get(this.KEYS.PLAN_START);
      const start = new Date(startStr + 'T00:00:00');
      const now = new Date();
      const diffDays = Math.floor((now - start) / (1000 * 60 * 60 * 24));
      const currentDay = Math.max(1, Math.min(32, diffDays + 1));
      this.set(this.KEYS.CURRENT_DAY, currentDay);
    }

    if (this.get(this.KEYS.STREAK) === null) {
      this.set(this.KEYS.STREAK, 0);
    }
    if (!this.get(this.KEYS.SETTINGS)) {
      this.set(this.KEYS.SETTINGS, {
        dailyGoal: 50,
        voiceSpeed: 1.0,
        quizSize: 20
      });
    }
    this.updateStreak();
  },

  get(key) {
    try {
      const val = localStorage.getItem(key);
      return val ? JSON.parse(val) : null;
    } catch { return null; }
  },

  set(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  },

  // ── Plan ──
  getPlanStart() { return this.get(this.KEYS.PLAN_START); },
  setPlanStart(date) { this.set(this.KEYS.PLAN_START, date); },
  getCurrentDay() { return this.get(this.KEYS.CURRENT_DAY) || 1; },
  setCurrentDay(day) { this.set(this.KEYS.CURRENT_DAY, day); },

  // ── Vocabulary ──
  getVocabulary() { return this.get(this.KEYS.VOCABULARY) || []; },
  saveVocabulary(vocab) { this.set(this.KEYS.VOCABULARY, vocab); },

  getWordsForDay(day) {
    return this.getVocabulary().filter(w => w.day === day);
  },

  getReviewQueue() {
    const today = this.getCurrentDay();
    return this.getVocabulary().filter(w => {
      if (w.mastered) return false;
      // Only include words that have been learned (reviewCount > 0)
      if (!w.reviewCount || w.reviewCount === 0) return false;
      // Check if any review interval is due
      return w.reviewSchedule.some(r => {
        if (r.done) return false;
        const reviewDay = w.day + r.dayOffset;
        return reviewDay <= today;
      });
    });
  },

  markWordReviewed(wordId, scheduleIdx) {
    const vocab = this.getVocabulary();
    const word = vocab.find(w => w.id === wordId);
    if (!word) return;
    if (word.reviewSchedule[scheduleIdx]) {
      word.reviewSchedule[scheduleIdx].done = true;
      word.reviewSchedule[scheduleIdx].reviewedAt = new Date().toISOString();
      word.reviewCount = (word.reviewCount || 0) + 1;
      if (word.reviewSchedule.every(r => r.done)) {
        word.mastered = true;
      }
    }
    this.saveVocabulary(vocab);
  },

  // ── Progress ──
  getDailyProgress() { return this.get(this.KEYS.DAILY_PROGRESS) || {}; },
  
  saveDailyProgress(date, data) {
    const progress = this.getDailyProgress();
    progress[date] = { ...(progress[date] || {}), ...data };
    this.set(this.KEYS.DAILY_PROGRESS, progress);
  },

  getTodayProgress() {
    const today = new Date().toISOString().split('T')[0];
    return this.getDailyProgress()[today] || { learned: 0, reviewed: 0, quizDone: false };
  },

  // ── Quiz ──
  getQuizResults() { return this.get(this.KEYS.QUIZ_RESULTS) || []; },
  saveQuizResult(result) {
    const results = this.getQuizResults();
    results.push({ ...result, timestamp: new Date().toISOString() });
    this.set(this.KEYS.QUIZ_RESULTS, results);
  },

  // ── Streak ──
  updateStreak() {
    const lastActive = this.get(this.KEYS.LAST_ACTIVE);
    const today = new Date().toISOString().split('T')[0];
    
    if (!lastActive) {
      this.set(this.KEYS.STREAK, 1);
    } else if (lastActive !== today) {
      const lastDate = new Date(lastActive);
      const todayDate = new Date(today);
      const diffDays = Math.round((todayDate - lastDate) / (1000 * 60 * 60 * 24));
      
      if (diffDays === 1) {
        this.set(this.KEYS.STREAK, (this.get(this.KEYS.STREAK) || 0) + 1);
      } else if (diffDays > 1) {
        this.set(this.KEYS.STREAK, 1);
      }
    }
    this.set(this.KEYS.LAST_ACTIVE, today);
  },

  getStreak() { return this.get(this.KEYS.STREAK) || 0; },

  // ── Settings ──
  getSettings() { return this.get(this.KEYS.SETTINGS) || {}; },
  saveSettings(settings) { this.set(this.KEYS.SETTINGS, settings); },

  // ── Voice ──
  getVoiceHistory() { return this.get(this.KEYS.VOICE_HISTORY) || []; },
  saveVoiceEntry(entry) {
    const history = this.getVoiceHistory();
    history.push({ ...entry, timestamp: new Date().toISOString() });
    if (history.length > 100) history.shift();
    this.set(this.KEYS.VOICE_HISTORY, history);
  },

  // ── Stats ──
  getStats() {
    const vocab = this.getVocabulary();
    const total = vocab.length;
    const mastered = vocab.filter(w => w.mastered).length;
    const learned = vocab.filter(w => w.reviewCount > 0).length;
    const progress = this.getDailyProgress();
    const daysStudied = Object.keys(progress).length;
    
    return { total: total || 1, mastered, learned, daysStudied, streak: this.getStreak() };
  },

  // ── Reset ──
  resetAll() {
    Object.values(this.KEYS).forEach(k => localStorage.removeItem(k));
    this._initialized = false;
    this.init();
  }
};

// Auto-init — but vocabulary.js must load first, so init is called from App.init()
if (typeof module !== 'undefined') module.exports = Storage;
