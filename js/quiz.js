/**
 * Quiz System for Sydney English App
 * - Mini quiz every 3 days (covers recent 3 days, 20 questions)
 * - Major quiz every 7 days (comprehensive, 40 questions)
 * - Final exam on day 32 (all words, 50 questions)
 * - Question types: word→definition, definition→word, fill in example
 */

const Quiz = {
  currentQuiz: null,
  currentIndex: 0,
  answers: [],
  timerInterval: null,
  startTime: null,

  /**
   * Generate a quiz for today based on the schedule
   */
  generate(day) {
    const schedule = QUIZ_SCHEDULE.find(q => q.day === day);
    if (!schedule) return null;

    const vocab = Storage.getVocabulary();
    let pool = [];
    
    if (schedule.type === 'final') {
      pool = [...vocab]; // All words
    } else if (schedule.type === 'major') {
      // Words from day 1 to current
      pool = vocab.filter(w => w.day <= day);
    } else {
      // Mini: words from last 3 days
      pool = vocab.filter(w => w.day >= day - 2 && w.day <= day);
    }

    if (pool.length === 0) return null;

    // Shuffle and pick questions
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    const size = schedule.type === 'final' ? 50 
      : schedule.type === 'major' ? 40 : 20;
    const selected = shuffled.slice(0, Math.min(size, shuffled.length));

    // Generate questions
    const questions = selected.map(word => {
      const qTypes = ['wordToMeaning', 'meaningToWord', 'fillExample'];
      const type = qTypes[Math.floor(Math.random() * qTypes.length)];
      
      // Pick 3 wrong options from the pool
      const wrongs = pool
        .filter(w => w.id !== word.id)
        .sort(() => Math.random() - 0.5)
        .slice(0, 3);

      let question, options, correctAnswer;

      switch (type) {
        case 'wordToMeaning':
          question = `"${word.word}" means:`;
          options = [word.chinese, ...wrongs.map(w => w.chinese)];
          correctAnswer = word.chinese;
          break;
        case 'meaningToWord':
          question = `Which word means "${word.chinese}"?`;
          options = [word.word, ...wrongs.map(w => w.word)];
          correctAnswer = word.word;
          break;
        case 'fillExample':
          question = `Fill in: "${word.example.replace(word.word, '_____')}"`;
          options = [word.word, ...wrongs.map(w => w.word)];
          correctAnswer = word.word;
          break;
      }

      // Shuffle options
      const shuffled = options.sort(() => Math.random() - 0.5);

      return {
        wordId: word.id,
        type,
        question,
        options: shuffled,
        correctAnswer,
        example: word.example
      };
    });

    return {
      day,
      type: schedule.type,
      description: schedule.description,
      questions,
      totalQuestions: questions.length
    };
  },

  start(quiz) {
    this.currentQuiz = quiz;
    this.currentIndex = 0;
    this.answers = [];
    this.startTime = Date.now();
    
    document.getElementById('quiz-modal').classList.add('active');
    document.getElementById('quiz-progress-text').textContent = 
      `Question 1 / ${quiz.totalQuestions}`;
    document.getElementById('quiz-type-badge').textContent = 
      quiz.type === 'final' ? '🏆 Final Exam' : 
      quiz.type === 'major' ? '📋 Major Quiz' : '✏️ Mini Quiz';
    
    this.showQuestion();
    this.startTimer();
  },

  showQuestion() {
    if (this.currentIndex >= this.currentQuiz.questions.length) {
      this.finish();
      return;
    }

    const q = this.currentQuiz.questions[this.currentIndex];
    const container = document.getElementById('quiz-question-area');
    const progress = ((this.currentIndex / this.currentQuiz.totalQuestions) * 100);
    
    document.getElementById('quiz-progress-fill').style.width = progress + '%';
    document.getElementById('quiz-progress-text').textContent = 
      `Question ${this.currentIndex + 1} / ${this.currentQuiz.totalQuestions}`;

    container.innerHTML = `
      <div class="quiz-question-card">
        <p class="quiz-q-text">${q.question}</p>
        <div class="quiz-options">
          ${q.options.map((opt, i) => `
            <button class="quiz-option" onclick="Quiz.selectAnswer(${i}, '${opt.replace(/'/g, "\\'")}')">
              <span class="quiz-option-letter">${String.fromCharCode(65 + i)}</span>
              ${opt}
            </button>
          `).join('')}
        </div>
        <p class="quiz-hint" style="display:none;margin-top:12px;color:#888;font-size:13px;">
          💡 ${q.example}
        </p>
        <button class="quiz-hint-btn" onclick="document.querySelector('.quiz-hint').style.display='block';this.style.display='none'">
          Show example
        </button>
      </div>
    `;
  },

  selectAnswer(index, answer) {
    const q = this.currentQuiz.questions[this.currentIndex];
    const isCorrect = answer === q.correctAnswer;
    
    this.answers.push({
      questionIndex: this.currentIndex,
      selected: answer,
      correct: q.correctAnswer,
      isCorrect,
      wordId: q.wordId
    });

    // Visual feedback
    const options = document.querySelectorAll('.quiz-option');
    options.forEach((opt, i) => {
      opt.disabled = true;
      if (opt.textContent.trim().includes(q.correctAnswer)) {
        opt.classList.add('correct');
      }
      if (i === index && !isCorrect) {
        opt.classList.add('wrong');
      }
    });

    // If correct, mark word as reviewed
    if (isCorrect) {
      this.markWordProgress(q.wordId);
    }

    // Next question after brief delay
    setTimeout(() => {
      this.currentIndex++;
      this.showQuestion();
    }, isCorrect ? 600 : 1200);
  },

  markWordProgress(wordId) {
    const vocab = Storage.getVocabulary();
    const word = vocab.find(w => w.id === wordId);
    if (word) {
      word.reviewCount = (word.reviewCount || 0) + 1;
      word.mastered = word.reviewCount >= 3;
      Storage.saveVocabulary(vocab);
    }
  },

  startTimer() {
    const timerEl = document.getElementById('quiz-timer');
    this.timerInterval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - this.startTime) / 1000);
      const mins = Math.floor(elapsed / 60).toString().padStart(2, '0');
      const secs = (elapsed % 60).toString().padStart(2, '0');
      timerEl.textContent = `${mins}:${secs}`;
    }, 1000);
  },

  finish() {
    clearInterval(this.timerInterval);
    const elapsed = Math.floor((Date.now() - this.startTime) / 1000);
    const total = this.answers.length;
    const correct = this.answers.filter(a => a.isCorrect).length;
    const score = Math.round((correct / total) * 100);
    
    const quiz = this.currentQuiz;
    
    // Save result
    Storage.saveQuizResult({
      day: quiz.day,
      type: quiz.type,
      score,
      correct,
      total,
      time: elapsed
    });

    // Update daily progress
    const today = new Date().toISOString().split('T')[0];
    Storage.saveDailyProgress(today, { quizDone: true, quizScore: score });

    // Show results
    this.showResults(score, correct, total, elapsed);
  },

  showResults(score, correct, total, elapsed) {
    const mins = Math.floor(elapsed / 60);
    const secs = elapsed % 60;
    
    let emoji, message;
    if (score >= 90) { emoji = '🌟'; message = 'Excellent! You\'re killing it!'; }
    else if (score >= 70) { emoji = '👍'; message = 'Good job! Keep it up!'; }
    else if (score >= 50) { emoji = '💪'; message = 'Not bad — room for improvement!'; }
    else { emoji = '📚'; message = 'Keep studying — you\'ll get there!'; }

    const container = document.getElementById('quiz-question-area');
    container.innerHTML = `
      <div class="quiz-result">
        <div class="quiz-result-emoji">${emoji}</div>
        <div class="quiz-result-score">${score}%</div>
        <div class="quiz-result-detail">${correct} / ${total} correct</div>
        <div class="quiz-result-time">⏱ ${mins}m ${secs}s</div>
        <p class="quiz-result-msg">${message}</p>
        <div class="quiz-result-stats">
          <div>Type: ${this.currentQuiz.type === 'final' ? 'Final' : this.currentQuiz.type === 'major' ? 'Major' : 'Mini'}</div>
        </div>
        <div class="quiz-review-section">
          <h4>Review Mistakes</h4>
          ${this.answers.filter(a => !a.isCorrect).map(a => {
            const q = this.currentQuiz.questions[a.questionIndex];
            return `<div class="quiz-review-item">
              <span class="review-q">${q.question}</span>
              <span class="review-wrong">❌ ${a.selected}</span>
              <span class="review-correct">✅ ${a.correct}</span>
            </div>`;
          }).join('') || '<p style="color:#4caf50">🎉 Perfect score — no mistakes!</p>'}
        </div>
        <button class="quiz-close-btn" onclick="Quiz.close()">Close</button>
      </div>
    `;

    document.getElementById('quiz-progress-fill').style.width = '100%';
    document.getElementById('quiz-progress-text').textContent = 'Complete!';
    document.getElementById('quiz-timer').textContent = '';
  },

  close() {
    document.getElementById('quiz-modal').classList.remove('active');
    this.currentQuiz = null;
    this.answers = [];
    this.currentIndex = 0;
    // Refresh dashboard
    if (typeof App !== 'undefined') App.renderDashboard();
  },

  /** Check if a quiz is due today and prompt */
  checkToday() {
    const day = Storage.getCurrentDay();
    if (!day || day < 1 || day > 32) return false;
    
    const today = new Date().toISOString().split('T')[0];
    const progress = Storage.getDailyProgress();
    
    // Check if quiz already done today
    if (progress[today]?.quizDone) return false;
    
    const schedule = QUIZ_SCHEDULE.find(q => q.day === day);
    return schedule || null;
  }
};
