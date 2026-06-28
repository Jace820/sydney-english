/**
 * Voice Interaction System — Sydney English App
 * Uses Web Speech API (SpeechRecognition + SpeechSynthesis)
 * - Speak English → recognized as text → AI response → spoken back
 * - Also supports practice modes: repeat after me, free conversation
 */

const Voice = {
  recognition: null,
  synthesis: null,
  isListening: false,
  isSpeaking: false,
  transcript: '',
  conversationHistory: [],
  currentMode: 'free', // 'free' | 'repeat' | 'roleplay'
  
  // Practice prompts for 'repeat after me' mode
  practicePhrases: [
    "G'day mate, how ya going?",
    "Could I get a flat white and a banana bread, please?",
    "I'm doing a maths major at USyd.",
    "No worries, she'll be right.",
    "I reckon the exam was harder than expected.",
    "Would you mind explaining that again?",
    "I'm keen for the beach this weekend.",
    "Good on ya, that's a great result!",
    "Is there a student discount for this?",
    "I'm still trying to wrap my head around this concept.",
    "Let's grab a coffee after the tutorial.",
    "How much is the rent? Utilities included?",
    "I've been flat out with assignments this week.",
    "Fair dinkum? That's incredible!",
    "Could you speak up a bit? It's quite noisy in here."
  ],

  // Roleplay scenarios
  roleplayScenarios: [
    {
      name: "Ordering Coffee",
      context: "You walk into a busy Sydney cafe. The barista asks what you want.",
      aiRole: "You are a friendly Sydney barista. Start by greeting the customer and asking for their order."
    },
    {
      name: "First Day at Uni",
      context: "You're at USyd O-Week and meet another first-year student.",
      aiRole: "You are a friendly first-year student at USyd. Start by introducing yourself and asking what they're studying."
    },
    {
      name: "Office Hours",
      context: "You visit your math professor during office hours to ask about a concept you don't understand.",
      aiRole: "You are a patient math professor. Ask what concept the student is struggling with."
    },
    {
      name: "Flat Inspection",
      context: "You're inspecting a share house in Newtown. The current tenant shows you around.",
      aiRole: "You are the current tenant showing the house. Describe the rooms, bills, and flatmates."
    },
    {
      name: "Making Weekend Plans",
      context: "A classmate asks what you're doing this weekend.",
      aiRole: "You are a classmate. Suggest going to Bondi Beach or checking out a new cafe."
    }
  ],

  init() {
    // Check browser support
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      console.warn('Speech Recognition not supported in this browser');
      return false;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    this.recognition = new SpeechRecognition();
    this.recognition.continuous = true;
    this.recognition.interimResults = true;
    this.recognition.lang = 'en-AU'; // Australian English

    this.synthesis = window.speechSynthesis;

    this.setupRecognition();
    this.setupSynthesis();
    
    // Load voice history
    this.conversationHistory = Storage.getVoiceHistory();
    
    return true;
  },

  setupRecognition() {
    if (!this.recognition) return;

    this.recognition.onresult = (event) => {
      let interim = '';
      let final = '';
      
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          final += event.results[i][0].transcript;
        } else {
          interim += event.results[i][0].transcript;
        }
      }

      if (final) {
        this.transcript = final;
        this.onUserSpeech(final);
      }
      
      // Update UI with interim results
      const display = document.getElementById('voice-transcript');
      if (display) {
        display.textContent = this.transcript || interim || 'Listening...';
      }
    };

    this.recognition.onerror = (event) => {
      console.error('Speech recognition error:', event.error);
      this.isListening = false;
      this.updateMicButton(false);
      
      const display = document.getElementById('voice-transcript');
      if (display) {
        if (event.error === 'no-speech') {
          display.textContent = 'No speech detected. Try again.';
        } else if (event.error === 'not-allowed') {
          display.textContent = '⚠️ Microphone access denied. Please allow mic access.';
        } else {
          display.textContent = `Error: ${event.error}. Click mic to try again.`;
        }
      }
    };

    this.recognition.onend = () => {
      this.isListening = false;
      this.updateMicButton(false);
    };
  },

  setupSynthesis() {
    if (!this.synthesis) return;
    
    // Prefer Australian English voice
    this.synthesis.onvoiceschanged = () => {
      // Voices loaded — no action needed, will pick on speak
    };
  },

  getBestVoice() {
    if (!this.synthesis) return null;
    const voices = this.synthesis.getVoices();
    
    // Preference order: Australian > UK > US English
    const auVoice = voices.find(v => v.lang.startsWith('en-AU'));
    if (auVoice) return auVoice;
    
    const ukVoice = voices.find(v => v.lang.startsWith('en-GB'));
    if (ukVoice) return ukVoice;
    
    const usVoice = voices.find(v => v.lang.startsWith('en-US'));
    if (usVoice) return usVoice;
    
    return voices[0];
  },

  // ── Microphone Toggle ──
  toggleMic() {
    if (!this.recognition) {
      alert('Speech recognition is not supported in your browser. Please use Chrome or Edge.');
      return;
    }

    if (this.isListening) {
      this.stopListening();
    } else {
      this.startListening();
    }
  },

  startListening() {
    if (this.isListening) return;
    
    // Cancel any ongoing speech
    if (this.synthesis && this.synthesis.speaking) {
      this.synthesis.cancel();
    }

    this.transcript = '';
    try {
      this.recognition.start();
      this.isListening = true;
      this.updateMicButton(true);
      
      const display = document.getElementById('voice-transcript');
      if (display) display.textContent = '🎤 Listening...';
    } catch (e) {
      console.error('Failed to start recognition:', e);
    }
  },

  stopListening() {
    if (!this.isListening) return;
    try {
      this.recognition.stop();
    } catch (e) {}
    this.isListening = false;
    this.updateMicButton(false);
  },

  updateMicButton(active) {
    const btn = document.getElementById('voice-mic-btn');
    if (!btn) return;
    
    if (active) {
      btn.classList.add('active');
      btn.innerHTML = '🔴 Stop';
    } else {
      btn.classList.remove('active');
      btn.innerHTML = '🎤 Speak';
    }
  },

  // ── Speech Output ──
  speak(text) {
    if (!this.synthesis) return;
    
    // Cancel any ongoing speech
    this.synthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = this.getBestVoice();
    utterance.rate = Storage.getSettings().voiceSpeed || 1.0;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;

    this.isSpeaking = true;
    
    utterance.onend = () => {
      this.isSpeaking = false;
      // Auto-restart listening in free/roleplay modes
      if ((this.currentMode === 'free' || this.currentMode === 'roleplay') && !this.isListening) {
        setTimeout(() => this.startListening(), 500);
      }
    };

    this.synthesis.speak(utterance);
  },

  // ── Handle User Speech ──
  onUserSpeech(text) {
    this.addToHistory('user', text);
    
    switch (this.currentMode) {
      case 'repeat':
        this.handleRepeatMode(text);
        break;
      case 'roleplay':
        this.handleRoleplayMode(text);
        break;
      default:
        this.handleFreeMode(text);
    }
  },

  // ── Repeat After Me Mode ──
  currentPhraseIndex: 0,

  startRepeatMode() {
    this.currentMode = 'repeat';
    this.currentPhraseIndex = 0;
    this.showNextPhrase();
  },

  showNextPhrase() {
    if (this.currentPhraseIndex >= this.practicePhrases.length) {
      this.currentPhraseIndex = 0; // Loop
    }
    
    const phrase = this.practicePhrases[this.currentPhraseIndex];
    const container = document.getElementById('voice-prompt');
    if (container) {
      container.innerHTML = `
        <div class="voice-prompt-card">
          <span class="voice-prompt-label">Repeat after me:</span>
          <p class="voice-prompt-text">"${phrase}"</p>
          <button onclick="Voice.speak(Voice.practicePhrases[Voice.currentPhraseIndex])">
            🔊 Hear it first
          </button>
          <button onclick="Voice.startListening()">
            🎤 My turn
          </button>
        </div>
      `;
    }
  },

  handleRepeatMode(text) {
    const target = this.practicePhrases[this.currentPhraseIndex];
    const similarity = this.calculateSimilarity(text.toLowerCase(), target.toLowerCase());
    
    // Save to history
    Storage.saveVoiceEntry({
      mode: 'repeat',
      target,
      spoken: text,
      similarity: Math.round(similarity * 100)
    });

    if (similarity > 0.7) {
      this.speak("Well done! That was great.");
      this.currentPhraseIndex++;
      setTimeout(() => this.showNextPhrase(), 1500);
    } else {
      this.speak("Good try! Let me say it again.");
      setTimeout(() => {
        this.speak(target);
        setTimeout(() => this.startListening(), target.length * 80);
      }, 800);
    }
  },

  calculateSimilarity(a, b) {
    // Simple word overlap similarity
    const wordsA = new Set(a.replace(/[^\w\s]/g, '').split(/\s+/));
    const wordsB = new Set(b.replace(/[^\w\s]/g, '').split(/\s+/));
    const intersection = [...wordsA].filter(w => wordsB.has(w));
    const union = new Set([...wordsA, ...wordsB]);
    return intersection.length / union.size;
  },

  // ── Roleplay Mode ──
  currentScenario: null,

  startRoleplay(scenarioIndex = 0) {
    this.currentMode = 'roleplay';
    this.currentScenario = this.roleplayScenarios[scenarioIndex];
    this.conversationHistory = [{
      role: 'system',
      content: this.currentScenario.aiRole
    }];

    const container = document.getElementById('voice-prompt');
    if (container) {
      container.innerHTML = `
        <div class="voice-prompt-card">
          <span class="voice-prompt-label">🎭 Roleplay: ${this.currentScenario.name}</span>
          <p class="voice-prompt-text">${this.currentScenario.context}</p>
          <p style="color:#888;font-size:13px;">The AI will start the conversation. Respond naturally!</p>
          <div class="voice-scenario-select">
            ${this.roleplayScenarios.map((s, i) => `
              <button class="${i === scenarioIndex ? 'active' : ''}" 
                onclick="Voice.startRoleplay(${i})">${s.name}</button>
            `).join('')}
          </div>
        </div>
      `;
    }

    // AI starts the conversation
    const greeting = this.generateRoleplayResponse("Hello!");
    setTimeout(() => this.speak(greeting), 500);
  },

  handleRoleplayMode(text) {
    this.addToHistory('user', text);
    const response = this.generateRoleplayResponse(text);
    
    // Display response
    const transcript = document.getElementById('voice-transcript');
    if (transcript) {
      transcript.innerHTML = `
        <div class="voice-msg user">🧑 You: ${text}</div>
        <div class="voice-msg ai">🤖 AI: ${response}</div>
      `;
    }

    setTimeout(() => this.speak(response), 300);
  },

  generateRoleplayResponse(userText) {
    // Simple rule-based responses for roleplay scenarios
    // In a production app, you'd call an AI API here
    const responses = {
      "Ordering Coffee": [
        "G'day! What can I get for you today?",
        "Sure thing! Would you like that to have here or takeaway?",
        "That'll be $5.50. Tap when you're ready!",
        "Any sugar with that?",
        "Here you go — have a good one!",
        "No worries! Enjoy your coffee.",
      ],
      "First Day at Uni": [
        "Hey! I'm Sarah. What are you studying?",
        "Oh cool, I know a few people doing maths!",
        "How are you finding O-Week? Pretty overwhelming, right?",
        "We should grab a coffee sometime — Manning Bar is great.",
        "Have you joined any clubs yet?",
        "Welcome to USyd! You're gonna love it here.",
      ],
      "Office Hours": [
        "Come in! What can I help you with today?",
        "Which part are you struggling with exactly?",
        "Let me draw this on the board — it helps to visualise.",
        "That's a really good question. Let's work through it.",
        "Don't worry — this concept takes time to sink in.",
        "Does that make more sense now?",
      ],
      "Flat Inspection": [
        "Hey! Come on in — I'll show you around.",
        "This is the living room — it's pretty spacious.",
        "Rent is $350 a week, bills included.",
        "My flatmates are pretty chill — one's a nurse, one's in IT.",
        "The room gets great afternoon light.",
        "Any questions? Happy to answer anything!",
      ],
      "Making Weekend Plans": [
        "Hey! Any plans for the weekend?",
        "A few of us are heading to Bondi if you're keen!",
        "The surf forecast looks decent on Saturday.",
        "We could grab brunch at this new place in Surry Hills first.",
        "Text me if you're coming — we'll sort out the details!",
        "Sounds like a plan! See you Saturday.",
      ]
    };

    const pool = responses[this.currentScenario?.name] || responses["First Day at Uni"];
    return pool[Math.floor(Math.random() * pool.length)];
  },

  // ── Free Conversation Mode ──
  handleFreeMode(text) {
    // Simple free conversation — echoes back with encouragement
    const responses = [
      "That's interesting! Tell me more.",
      "I see! How does that make you feel?",
      "Great point! Can you elaborate?",
      "Nice one! Your English is improving.",
      "Good pronunciation! Keep going.",
      "I understood you perfectly — well done!",
    ];

    const response = responses[Math.floor(Math.random() * responses.length)];
    
    const transcript = document.getElementById('voice-transcript');
    if (transcript) {
      transcript.innerHTML += `<div class="voice-msg ai">🤖 ${response}</div>`;
    }

    this.addToHistory('ai', response);
    setTimeout(() => this.speak(response), 300);
  },

  // ── Helpers ──
  addToHistory(role, content) {
    this.conversationHistory.push({ role, content, time: new Date().toISOString() });
    // Keep last 50 messages
    if (this.conversationHistory.length > 50) {
      this.conversationHistory = this.conversationHistory.slice(-50);
    }
  },

  setMode(mode) {
    this.currentMode = mode;
    this.stopListening();
    
    if (mode === 'repeat') {
      this.startRepeatMode();
    } else if (mode === 'roleplay') {
      this.startRoleplay(0);
    } else {
      // Free mode
      const container = document.getElementById('voice-prompt');
      if (container) {
        container.innerHTML = `
          <div class="voice-prompt-card">
            <span class="voice-prompt-label">🗣 Free Conversation</span>
            <p class="voice-prompt-text">Press the mic and speak naturally. I'll respond!</p>
            <p style="color:#888;font-size:13px;">Practice: "G'day mate, how ya going?"</p>
          </div>
        `;
      }
    }
  }
};
