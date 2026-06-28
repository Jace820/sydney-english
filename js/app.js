/**
 * Sydney English App — Main Controller
 * SPA router, dashboard, flashcard system, review engine
 */

const App = {
  currentView: 'dashboard',
  currentFlashcardIndex: 0,
  todayWords: [],
  reviewQueue: [],
  reviewIndex: 0,

  // ── INIT ──
  init() {
    // Storage must init first to load vocabulary into localStorage
    if (!Storage._initialized) {
      Storage.init();
    }
    this.loadTodayWords();
    this.setupNavigation();
    this.renderDashboard();
    this.checkQuizPrompt();
    this.showStreakNotification();
  },

  loadTodayWords() {
    const day = Storage.getCurrentDay();
    // Day should always be >= 1 after Storage.init()
    if (day < 1 || day > 32) {
      this.todayWords = [];
      this.reviewQueue = [];
      return;
    }
    this.todayWords = Storage.getWordsForDay(day);
    this.reviewQueue = Storage.getReviewQueue();
    console.log('Day ' + day + ': ' + this.todayWords.length + ' words, ' + this.reviewQueue.length + ' to review');
  },

  // ── NAVIGATION ──
  setupNavigation() {
    document.querySelectorAll('.nav-item').forEach(item => {
      item.addEventListener('click', () => {
        const view = item.dataset.view;
        this.navigate(view);
      });
    });
  },

  navigate(view) {
    this.currentView = view;
    
    // Update nav
    document.querySelectorAll('.nav-item').forEach(item => {
      item.classList.toggle('active', item.dataset.view === view);
    });

    // Update content
    document.querySelectorAll('.view-container').forEach(v => v.classList.remove('active'));
    const target = document.getElementById(`view-${view}`);
    if (target) target.classList.add('active');

    // Stash/restore scroll
    switch (view) {
      case 'dashboard': this.renderDashboard(); break;
      case 'learn': this.renderLearnView(); break;
      case 'review': this.renderReviewView(); break;
      case 'voice': this.renderVoiceView(); break;
      case 'plan': this.renderPlanView(); break;
      case 'words': this.renderWordsView(); break;
    }
  },

  // ══════════════════════════════════════
  // DASHBOARD
  // ══════════════════════════════════════
  renderDashboard() {
    const stats = Storage.getStats();
    const day = Storage.getCurrentDay();
    const today = new Date().toISOString().split('T')[0];
    const progress = Storage.getDailyProgress()[today] || { learned: 0, reviewed: 0 };
    const reviewCount = Storage.getReviewQueue().length;

    const planStart = new Date(Storage.getPlanStart());
    const planEnd = new Date(planStart);
    planEnd.setDate(planEnd.getDate() + 31);
    const todayDate = new Date();
    
    // Calculate days remaining
    const daysLeft = Math.max(0, Math.ceil((planEnd - todayDate) / (1000 * 60 * 60 * 24)));
    const totalDays = 32;
    const daysDone = totalDays - daysLeft;

    const container = document.getElementById('view-dashboard');
    container.innerHTML = `
      <div class="dashboard-hero">
        <div class="hero-stats">
          <div class="hero-stat">
            <span class="hero-stat-num">${stats.streak}🔥</span>
            <span class="hero-stat-label">Day Streak</span>
          </div>
          <div class="hero-stat">
            <span class="hero-stat-num">${stats.mastered}</span>
            <span class="hero-stat-label">Mastered</span>
          </div>
          <div class="hero-stat">
            <span class="hero-stat-num">${reviewCount}</span>
            <span class="hero-stat-label">To Review</span>
          </div>
          <div class="hero-stat">
            <span class="hero-stat-num">${daysLeft}d</span>
            <span class="hero-stat-label">Remaining</span>
          </div>
        </div>
        <div class="hero-plan-info">
          📅 Plan: ${Storage.getPlanStart()} → ${planEnd.toISOString().split('T')[0]} · Day ${Math.min(day, totalDays)}/${totalDays}
        </div>
      </div>

      <div class="dashboard-grid">
        <div class="dash-card" onclick="App.navigate('learn')">
          <div class="dash-card-icon">📖</div>
          <div class="dash-card-title">Today's Words</div>
          <div class="dash-card-desc">Day ${day}: ${DAILY_THEMES[day] || 'Getting Started'}</div>
          <div class="dash-card-progress">
            <div class="mini-progress-bar">
              <div class="mini-progress-fill" style="width:${this.todayWords.length ? (progress.learned/this.todayWords.length*100) : 0}%"></div>
            </div>
            <span>${progress.learned || 0}/${this.todayWords.length} learned</span>
          </div>
        </div>

        <div class="dash-card" onclick="App.navigate('review')">
          <div class="dash-card-icon">🔄</div>
          <div class="dash-card-title">Review Queue</div>
          <div class="dash-card-desc">Spaced repetition — words due for review</div>
          <div class="dash-card-count">${reviewCount} words</div>
        </div>

        <div class="dash-card" onclick="Quiz.checkToday() ? Quiz.start(Quiz.generate(App.getTodayQuizDay())) : App.showNoQuiz()">
          <div class="dash-card-icon">✍️</div>
          <div class="dash-card-title">Today's Quiz</div>
          <div class="dash-card-desc">${this.getQuizStatus()}</div>
          <div class="dash-card-count">${this.getQuizScoreDisplay()}</div>
        </div>

        <div class="dash-card" onclick="App.navigate('voice')">
          <div class="dash-card-icon">🎤</div>
          <div class="dash-card-title">Voice Practice</div>
          <div class="dash-card-desc">Speak English → get spoken responses</div>
          <div class="dash-card-desc-sub">3 modes: free talk · repeat · roleplay</div>
        </div>
      </div>

      <div class="dashboard-bottom">
        <div class="dash-stats-card">
          <h3>📊 Your Progress</h3>
          <div class="stats-row">
            <div class="stat-item">
              <span class="stat-value">${stats.total}</span>
              <span class="stat-label">Total Words</span>
            </div>
            <div class="stat-item">
              <span class="stat-value">${stats.mastered}</span>
              <span class="stat-label">Mastered</span>
            </div>
            <div class="stat-item">
              <span class="stat-value">${stats.total ? Math.round(stats.mastered/stats.total*100) : 0}%</span>
              <span class="stat-label">Mastery Rate</span>
            </div>
            <div class="stat-item">
              <span class="stat-value">${stats.daysStudied}</span>
              <span class="stat-label">Days Studied</span>
            </div>
          </div>
        </div>

        <div class="dash-stats-card">
          <h3>🏆 Recent Quiz Results</h3>
          ${this.renderRecentQuizzes()}
        </div>
      </div>
    `;
  },

  getTodayQuizDay() {
    const day = Storage.getCurrentDay();
    return day;
  },

  getQuizStatus() {
    const today = new Date().toISOString().split('T')[0];
    const progress = Storage.getDailyProgress();
    if (progress[today]?.quizDone) return '✅ Completed today';
    
    const day = Storage.getCurrentDay();
    const schedule = QUIZ_SCHEDULE.find(q => q.day === day);
    if (schedule) return `📋 ${schedule.description} — ready!`;
    return 'No quiz scheduled today';
  },

  getQuizScoreDisplay() {
    const today = new Date().toISOString().split('T')[0];
    const progress = Storage.getDailyProgress();
    if (progress[today]?.quizScore) return `${progress[today].quizScore}%`;
    const day = Storage.getCurrentDay();
    const schedule = QUIZ_SCHEDULE.find(q => q.day === day);
    return schedule ? 'Start Quiz' : '';
  },

  showNoQuiz() {
    alert('No quiz is scheduled for today. Check back on quiz days!');
  },

  renderRecentQuizzes() {
    const results = Storage.getQuizResults().slice(-5).reverse();
    if (results.length === 0) {
      return '<p style="color:#888;text-align:center;padding:20px;">No quizzes taken yet. Your first quiz is on Day 3!</p>';
    }
    return results.map(r => `
      <div class="quiz-history-item">
        <span>Day ${r.day} · ${r.type}</span>
        <span class="quiz-history-score ${r.score >= 70 ? 'good' : r.score >= 50 ? 'ok' : 'bad'}">${r.score}%</span>
        <span>${r.correct}/${r.total}</span>
      </div>
    `).join('');
  },

  checkQuizPrompt() {
    const scheduled = Quiz.checkToday();
    if (scheduled) {
      setTimeout(() => {
        if (confirm(`📋 Quiz time! Today is Day ${Storage.getCurrentDay()}. Take the ${scheduled.type} quiz now?`)) {
          const quiz = Quiz.generate(Storage.getCurrentDay());
          if (quiz) Quiz.start(quiz);
        }
      }, 500);
    }
  },

  showStreakNotification() {
    const streak = Storage.getStreak();
    if (streak > 0 && streak % 5 === 0) {
      setTimeout(() => {
        const toast = document.getElementById('toast');
        if (toast) {
          toast.textContent = `🔥 ${streak} day streak! Keep it up!`;
          toast.classList.add('show');
          setTimeout(() => toast.classList.remove('show'), 2500);
        }
      }, 300);
    }
  },

  // ══════════════════════════════════════
  // LEARN VIEW — Flashcards
  // ══════════════════════════════════════
  renderLearnView() {
    const day = Storage.getCurrentDay();
    if (day === 0 || day > 32) {
      document.getElementById('view-learn').innerHTML = `
        <div class="empty-state">
          <p>📅 Set your start date first. Go to Plan view.</p>
        </div>`;
      return;
    }

    if (this.todayWords.length === 0) {
      document.getElementById('view-learn').innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">📖</div>
          <h3>Day ${day}: ${DAILY_THEMES[day] || 'Getting Started'}</h3>
          <p>Loading today's vocabulary...</p>
          <p style="color:#888">If this persists, go to Plan view and check your start date.</p>
          <button class="btn-primary" onclick="App.navigate('plan')">Go to Plan</button>
        </div>`;
      return;
    }

    this.currentFlashcardIndex = 0;
    this.showFlashcard();
  },

  showFlashcard() {
    const container = document.getElementById('view-learn');
    const vocab = Storage.getVocabulary();
    
    const day = Storage.getCurrentDay();
    // Get today's words, split into learned and unlearned
    const todaysWords = vocab.filter(w => w.day === day && !w.mastered);
    const learned = todaysWords.filter(w => w.reviewCount > 0);
    const rawUnlearned = todaysWords.filter(w => !w.reviewCount || w.reviewCount === 0);
    // Words marked _retry go to the end (user clicked "Still Learning")
    const unlearned = [
      ...rawUnlearned.filter(w => !w._retry),
      ...rawUnlearned.filter(w => w._retry)
    ];
    
    if (unlearned.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">🎉</div>
          <h3>Day ${day}: All Words Learned!</h3>
          <p>You've gone through <strong>${learned.length}</strong> new words today.</p>
          <p style="color:#888">${Storage.getReviewQueue().length} words in your review queue — spaced reviews kick in tomorrow.</p>
          <div style="display:flex;gap:12px;justify-content:center;margin-top:16px;">
            <button class="btn-secondary" onclick="App.startReviewToday()">🔁 Re-review Today's Words</button>
            <button class="btn-primary" onclick="App.navigate('review')">Go to Review Queue</button>
          </div>
        </div>`;
      return;
    }

    const word = unlearned[0]; // Always first unlearned word
    const totalNew = unlearned.length;
    const alreadyDone = learned.length;

    container.innerHTML = `
      <div class="learn-header">
        <h2>Day ${day}: ${DAILY_THEMES[day]}</h2>
        <span class="learn-counter">${alreadyDone} done · ${totalNew} remaining</span>
      </div>
      
      <div class="flashcard" id="flashcard" onclick="App.flipCard()">
        <div class="flashcard-inner">
          <div class="flashcard-front">
            <span class="flashcard-cat">${word.category}</span>
            <h2 class="flashcard-word">${word.word}</h2>
            <p class="flashcard-hint">Tap to reveal</p>
          </div>
          <div class="flashcard-back">
            <span class="flashcard-cat-back">${word.category}</span>
            <h3 class="flashcard-chinese">${word.chinese}</h3>
            <p class="flashcard-example">💡 ${word.example}</p>
          </div>
        </div>
      </div>

      <div class="flashcard-actions">
        <button class="btn-skip" onclick="App.nextCard(false)">Still Learning</button>
        <button class="btn-know" onclick="App.nextCard(true)">I Know It ✓</button>
      </div>

      <div class="learn-progress">
        <div class="progress-bar">
          <div class="progress-fill" style="width:${(alreadyDone/(alreadyDone+totalNew)*100)}%"></div>
        </div>
        <span>${alreadyDone} learned · ${totalNew} to go</span>
      </div>
    `;

    // Reset card flip state
    const card = document.getElementById('flashcard');
    if (card) card.classList.remove('flipped');

    // Swipe support
    this.setupCardSwipe();
  },

  /** Re-review today's already-learned words */
  startReviewToday() {
    const day = Storage.getCurrentDay();
    const vocab = Storage.getVocabulary();
    const learned = vocab.filter(w => w.day === day && w.reviewCount > 0 && !w.mastered);
    
    if (learned.length === 0) {
      alert('No words to re-review. All are either unlearned or mastered.');
      return;
    }

    this.reviewQueue = learned;
    this.reviewIndex = 0;
    this.navigate('review');
  },

  flipCard() {
    const card = document.getElementById('flashcard');
    if (card) card.classList.toggle('flipped');
  },

  nextCard(knew) {
    const vocab = Storage.getVocabulary();
    const day = Storage.getCurrentDay();
    // Apply SAME ordering as showFlashcard: _retry words at the end
    const allUnlearned = vocab.filter(w => w.day === day && !w.mastered && (!w.reviewCount || w.reviewCount === 0));
    const ordered = [
      ...allUnlearned.filter(w => !w._retry),
      ...allUnlearned.filter(w => w._retry)
    ];
    const word = ordered[0]; // First non-retry word

    if (word) {
      // Clear _retry on this word now that we're processing it
      delete word._retry;
      
      if (knew) {
        const wasUnlearned = !word.reviewCount || word.reviewCount === 0;
        word.reviewCount = (word.reviewCount || 0) + 1;
        word.learned = true;
        if (word.reviewCount >= 4) {
          word.mastered = true;
        }
        Storage.saveVocabulary(vocab);
        
        if (wasUnlearned) {
          const today = new Date().toISOString().split('T')[0];
          const dp = Storage.getDailyProgress();
          Storage.saveDailyProgress(today, { learned: (dp[today]?.learned || 0) + 1 });
        }
      }
      if (!knew && ordered.length > 1) {
        // Mark to rotate to end on next display
        word._retry = true;
        Storage.saveVocabulary(vocab);
      }
    }

    this.showFlashcard();
  },

  setupCardSwipe() {
    const card = document.getElementById('flashcard');
    if (!card) return;

    let startX = 0;
    
    card.addEventListener('touchstart', (e) => {
      startX = e.touches[0].clientX;
    });

    card.addEventListener('touchend', (e) => {
      const diff = e.changedTouches[0].clientX - startX;
      if (Math.abs(diff) > 80) {
        this.nextCard(diff > 0); // Swipe right = knew, left = still learning
      }
    });
  },

  // ══════════════════════════════════════
  // REVIEW VIEW — Spaced Repetition
  // ══════════════════════════════════════
  renderReviewView() {
    this.reviewQueue = Storage.getReviewQueue();
    this.reviewIndex = 0;

    const container = document.getElementById('view-review');

    if (this.reviewQueue.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">✅</div>
          <h3>All caught up!</h3>
          <p>No words due for review right now.</p>
          <p style="color:#888">Reviews are spaced 1, 3, 7, and 14 days after learning.</p>
        </div>`;
      return;
    }

    this.showReviewCard();
  },

  showReviewCard() {
    const container = document.getElementById('view-review');
    
    if (this.reviewIndex >= this.reviewQueue.length) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">🎉</div>
          <h3>Review Complete!</h3>
          <p>You reviewed ${this.reviewQueue.length} words.</p>
          <button class="btn-primary" onclick="App.navigate('dashboard')">Back to Dashboard</button>
        </div>`;
      
      // Save review progress
      const today = new Date().toISOString().split('T')[0];
      Storage.saveDailyProgress(today, { reviewed: this.reviewQueue.length });
      return;
    }

    const word = this.reviewQueue[this.reviewIndex];
    const nextReview = word.reviewSchedule.find(r => !r.done);
    const nextDay = nextReview ? nextReview.dayOffset : 'Mastered!';
    const reviewPass = word.reviewCount || 0;
    const passLabel = reviewPass === 1 ? '1st Review' : reviewPass === 2 ? '2nd Review' : reviewPass === 3 ? '3rd Review' : '4th Review';

    container.innerHTML = `
      <div class="review-header">
        <h2>Review Queue</h2>
        <span class="review-counter">${this.reviewIndex + 1}/${this.reviewQueue.length}</span>
      </div>

      <div class="flashcard review-card" id="review-card" onclick="App.flipReviewCard()">
        <div class="flashcard-inner">
          <div class="flashcard-front review-front">
            <span class="flashcard-cat">${word.category} · Learned Day ${word.day} · <strong>${passLabel}</strong></span>
            <h2 class="flashcard-word">${word.word}</h2>
            <p class="flashcard-hint">Tap to check</p>
          </div>
          <div class="flashcard-back review-back">
            <h3 class="flashcard-chinese">${word.chinese}</h3>
            <p class="flashcard-example">💡 ${word.example}</p>
            <p class="review-schedule">${typeof nextDay === 'number' ? `Next review: Day ${word.day + nextDay}` : nextDay}</p>
          </div>
        </div>
      </div>

      <div class="review-actions">
        <button class="btn-forgot" onclick="App.reviewResult(false)">Forgot 😰</button>
        <button class="btn-remembered" onclick="App.reviewResult(true)">Remembered ✓</button>
      </div>

      <div class="review-progress">
        <div class="progress-bar">
          <div class="progress-fill" style="width:${(this.reviewIndex/this.reviewQueue.length*100)}%"></div>
        </div>
      </div>
    `;
  },

  flipReviewCard() {
    const card = document.getElementById('review-card');
    if (card) card.classList.toggle('flipped');
  },

  reviewResult(remembered) {
    const word = this.reviewQueue[this.reviewIndex];
    if (!word) return;

    const vocab = Storage.getVocabulary();
    const w = vocab.find(v => v.id === word.id);
    if (!w) return;

    if (remembered) {
      // Mark the current review interval as done
      const pending = w.reviewSchedule.findIndex(r => !r.done);
      if (pending >= 0) {
        Storage.markWordReviewed(w.id, pending);
      }
    } else {
      // Reset review schedule — start over
      w.reviewSchedule = [
        { dayOffset: 1, done: false, reviewedAt: null },
        { dayOffset: 3, done: false, reviewedAt: null },
        { dayOffset: 7, done: false, reviewedAt: null },
        { dayOffset: 14, done: false, reviewedAt: null },
      ];
      w.reviewCount = 0;
      w.mastered = false;
      Storage.saveVocabulary(vocab);
    }

    this.reviewIndex++;
    this.showReviewCard();
  },

  // ══════════════════════════════════════
  // VOICE VIEW
  // ══════════════════════════════════════
  renderVoiceView() {
    if (!Voice.recognition) {
      Voice.init();
    }

    const container = document.getElementById('view-voice');
    container.innerHTML = `
      <div class="voice-container">
        <h2>🎤 Voice Practice</h2>
        <p style="color:#888;margin-bottom:20px;">Use Chrome/Edge for best results. Allow microphone access.</p>
        
        <div class="voice-mode-select">
          <button class="voice-mode-btn active" onclick="Voice.setMode('free');App.updateVoiceModeBtns('free')">🗣 Free Talk</button>
          <button class="voice-mode-btn" onclick="Voice.setMode('repeat');App.updateVoiceModeBtns('repeat')">🔁 Repeat After Me</button>
          <button class="voice-mode-btn" onclick="Voice.setMode('roleplay');App.updateVoiceModeBtns('roleplay')">🎭 Roleplay</button>
        </div>

        <div id="voice-prompt">
          <div class="voice-prompt-card">
            <span class="voice-prompt-label">🗣 Free Conversation</span>
            <p class="voice-prompt-text">Press the mic and speak naturally. I'll respond!</p>
          </div>
        </div>

        <div class="voice-controls">
          <button id="voice-mic-btn" class="voice-mic" onclick="Voice.toggleMic()">🎤 Speak</button>
        </div>

        <div id="voice-transcript" class="voice-transcript">
          <p style="color:#888;">Your speech will appear here...</p>
        </div>
      </div>
    `;
  },

  updateVoiceModeBtns(mode) {
    document.querySelectorAll('.voice-mode-btn').forEach(btn => {
      const btnMode = btn.textContent.includes('Free') ? 'free' 
        : btn.textContent.includes('Repeat') ? 'repeat' : 'roleplay';
      btn.classList.toggle('active', btnMode === mode);
    });
  },

  // ══════════════════════════════════════
  // WORDS VIEW — All learned vocabulary
  // ══════════════════════════════════════
  wordsFilter: 'all', // 'all' | 'mastered' | 'learning'

  renderWordsView() {
    const container = document.getElementById('view-words');
    const vocab = Storage.getVocabulary();
    const learned = vocab.filter(w => w.reviewCount > 0);
    
    if (learned.length === 0) {
      container.innerHTML = `
        <div class="words-empty">
          <div style="font-size:48px;margin-bottom:12px;">📭</div>
          <h3>No words learned yet</h3>
          <p>Start learning on the <strong>Learn</strong> page!</p>
          <button class="btn-primary" onclick="App.navigate('learn')" style="margin-top:12px;">Go to Learn</button>
        </div>`;
      return;
    }

    let filtered;
    if (this.wordsFilter === 'mastered') {
      filtered = learned.filter(w => w.mastered);
    } else if (this.wordsFilter === 'learning') {
      filtered = learned.filter(w => !w.mastered);
    } else {
      filtered = learned;
    }

    // Group by day
    const byDay = {};
    filtered.forEach(w => {
      if (!byDay[w.day]) byDay[w.day] = [];
      byDay[w.day].push(w);
    });

    const masteredTotal = learned.filter(w => w.mastered).length;
    const learningTotal = learned.filter(w => !w.mastered).length;

    container.innerHTML = `
      <h2>📚 My Words</h2>
      <p style="color:var(--text-secondary);font-size:13px;margin-bottom:12px;">
        ${learned.length} learned — 
        <span style="color:var(--success);">${masteredTotal} mastered</span> · 
        <span style="color:var(--primary);">${learningTotal} in progress</span>
      </p>

      <div class="words-filter">
        <button class="words-filter-btn ${this.wordsFilter === 'all' ? 'active' : ''}" 
          onclick="App.wordsFilter='all';App.renderWordsView()">All (${learned.length})</button>
        <button class="words-filter-btn ${this.wordsFilter === 'mastered' ? 'active' : ''}" 
          onclick="App.wordsFilter='mastered';App.renderWordsView()">⭐ Mastered (${masteredTotal})</button>
        <button class="words-filter-btn ${this.wordsFilter === 'learning' ? 'active' : ''}" 
          onclick="App.wordsFilter='learning';App.renderWordsView()">📖 In Progress (${learningTotal})</button>
      </div>

      ${filtered.length === 0 ? `<div class="words-empty">No words match this filter.</div>` : ''}
      
      ${Object.keys(byDay).sort((a,b) => a-b).map(day => {
        const words = byDay[day];
        return `
          <div class="words-day-group">
            <div class="words-day-header" onclick="this.nextElementSibling.classList.toggle('open')">
              <span>Day ${day}: ${DAILY_THEMES[day] || 'Study'}</span>
              <span class="words-day-count">${words.length} words</span>
            </div>
            <div class="words-list open">
              ${words.map(w => {
                let badge;
                if (w.mastered) badge = '<span class="words-item-badge mastered">⭐ Mastered</span>';
                else if (w.reviewCount >= 2) badge = '<span class="words-item-badge review">🔄 Review ×' + w.reviewCount + '</span>';
                else badge = '<span class="words-item-badge learned">📖 Learning</span>';
                return `
                  <div class="words-item">
                    <span class="words-item-eng">${w.word}</span>
                    <span class="words-item-chn">${w.chinese}</span>
                    <span class="words-item-example" title="${w.example}">${w.example}</span>
                    ${badge}
                  </div>`;
              }).join('')}
            </div>
          </div>`;
      }).join('')}
    `;
  },

  // ══════════════════════════════════════
  // PLAN VIEW — 32-Day Calendar
  // ══════════════════════════════════════
  renderPlanView() {
    const container = document.getElementById('view-plan');
    const startDate = Storage.getPlanStart();
    const start = new Date(startDate);
    const currentDay = Storage.getCurrentDay();
    const today = new Date();
    const progress = Storage.getDailyProgress();

    let html = `
      <h2>📅 32-Day Learning Plan</h2>
      <p style="color:#888;margin-bottom:20px;">
        Start: ${startDate} → End: ${new Date(start.getTime() + 31*86400000).toISOString().split('T')[0]}
        · Day ${Math.min(currentDay, 32)}/32
      </p>
      <div class="plan-legend">
        <span>📖 Today</span> <span>✅ Done</span> <span>⏳ Upcoming</span> <span>📋 Quiz Day</span>
      </div>
      <div class="plan-grid">
    `;

    for (let d = 1; d <= 32; d++) {
      const dayDate = new Date(start);
      dayDate.setDate(start.getDate() + d - 1);
      const dateStr = dayDate.toISOString().split('T')[0];
      const dp = progress[dateStr] || {};
      const isToday = dateStr === today.toISOString().split('T')[0];
      const isPast = dayDate < today;
      const isDone = dp.learned > 0 || dp.reviewed > 0;
      const hasQuiz = QUIZ_SCHEDULE.find(q => q.day === d);

      let statusClass = 'upcoming';
      if (isToday) statusClass = 'today';
      else if (isDone && (dp.learned >= 20 || dp.reviewed >= 5)) statusClass = 'done';
      else if (isPast) statusClass = 'missed';
      if (hasQuiz) statusClass += ' quiz-day';

      html += `
        <div class="plan-day ${statusClass}">
          <div class="plan-day-num">Day ${d}</div>
          <div class="plan-day-date">${dateStr.slice(5)}</div>
          <div class="plan-day-theme">${DAILY_THEMES[d] || 'Review'}</div>
          ${hasQuiz ? `<div class="plan-day-quiz">📋 ${hasQuiz.type}</div>` : ''}
          ${dp.learned ? `<div class="plan-day-stat">📖 ${dp.learned} learned</div>` : ''}
          ${dp.reviewed ? `<div class="plan-day-stat">🔄 ${dp.reviewed} reviewed</div>` : ''}
          ${dp.quizDone ? `<div class="plan-day-stat">✍️ Quiz: ${dp.quizScore}%</div>` : ''}
        </div>
      `;
    }

    html += `
      </div>
      <div style="margin-top:30px;text-align:center;">
        <button class="btn-secondary btn-small" onclick="if(confirm('Reset ALL progress? This cannot be undone.')) { Storage.resetAll(); App.init(); App.navigate('plan'); }">
          🔄 Reset All Progress
        </button>
        <button class="btn-secondary btn-small" onclick="const d=prompt('Jump to day (1-32):');if(d&&d>=1&&d<=32){Storage.setCurrentDay(parseInt(d));App.init();App.navigate('plan');}">
          ⏩ Jump to Day
        </button>
      </div>
    `;

    container.innerHTML = html;
  },

  // ── Keyboard shortcuts ──
  setupKeyboard() {
    document.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      switch (e.key) {
        case '1': this.navigate('dashboard'); break;
        case '2': this.navigate('learn'); break;
        case '3': this.navigate('review'); break;
        case '4': this.navigate('voice'); break;
        case '5': this.navigate('plan'); break;
        case '6': this.navigate('words'); break;
        case ' ': // Space
          if (this.currentView === 'learn') this.flipCard();
          else if (this.currentView === 'review') this.flipReviewCard();
          e.preventDefault();
          break;
        case 'ArrowLeft':
          if (this.currentView === 'learn') this.nextCard(false);
          else if (this.currentView === 'review') this.reviewResult(false);
          break;
        case 'ArrowRight':
          if (this.currentView === 'learn') this.nextCard(true);
          else if (this.currentView === 'review') this.reviewResult(true);
          break;
      }
    });
  }
};

// ── Boot ──
document.addEventListener('DOMContentLoaded', () => {
  App.init();
  Voice.init();
  App.setupKeyboard();
});
