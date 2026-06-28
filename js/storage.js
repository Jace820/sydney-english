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

  init() {
    // Set plan start date if not set
    if (!this.get(this.KEYS.PLAN_START)) {
      // Plan: June 29 → July 30 (4 days before Aug 3 orientation)
      const now = new Date();
      const planStart = new Date(2026, 5, 29); // June 29, 2026
      // If we're already past July 30, keep the plan but adjust display
      this.set(this.KEYS.PLAN_START, planStart.toISOString().split('T')[0]);
      // Calculate current day based on plan start
      const diffDays = Math.floor((now - planStart) / (1000 * 60 * 60 * 24));
      const currentDay = Math.max(0, Math.min(32, diffDays + 1));
      this.set(this.KEYS.CURRENT_DAY, currentDay);
    }
    if (!this.get(this.KEYS.CURRENT_DAY)) {
      this.set(this.KEYS.CURRENT_DAY, 0);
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
  getCurrentDay() { return this.get(this.KEYS.CURRENT_DAY) || 0; },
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
      // Check if any review is due
      const dueReviews = w.reviewSchedule.filter(r => r.day <= today && !r.done);
      return dueReviews.length > 0;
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
      // Check if all reviews done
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
    } else if (lastActive === today) {
      // Already active today
    } else {
      const lastDate = new Date(lastActive);
      const todayDate = new Date(today);
      const diffDays = Math.round((todayDate - lastDate) / (1000 * 60 * 60 * 24));
      
      if (diffDays === 1) {
        this.set(this.KEYS.STREAK, (this.get(this.KEYS.STREAK) || 0) + 1);
      } else {
        this.set(this.KEYS.STREAK, 1); // Streak broken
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
    // Keep last 100 entries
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
    
    return { total, mastered, learned, daysStudied, streak: this.getStreak() };
  },

  // ── Reset ──
  resetAll() {
    Object.values(this.KEYS).forEach(k => localStorage.removeItem(k));
    this.init();
  }
};

// Auto-init
Storage.init();

if (typeof module !== 'undefined') module.exports = Storage;
