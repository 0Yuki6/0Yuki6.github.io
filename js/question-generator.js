/* ===================================================
   QuizForge — Question Generator Engine
   Heuristic-based question generation from text
   =================================================== */

const QFQuestionGenerator = (() => {

  /* ---- Stop Words ---- */
  const STOP_WORDS = new Set([
    'a','an','the','is','are','was','were','be','been','being','have','has','had',
    'do','does','did','will','would','shall','should','may','might','must','can','could',
    'i','me','my','we','our','you','your','he','him','his','she','her','it','its',
    'they','them','their','this','that','these','those','am','or','and','but','if',
    'not','no','so','than','too','very','just','about','above','after','again','all',
    'also','any','as','at','because','before','between','both','by','each','few',
    'for','from','further','get','got','here','how','in','into','more','most','of',
    'on','once','only','other','out','over','own','s','same','some','such','t','then',
    'there','through','to','under','until','up','what','when','where','which','while',
    'who','whom','why','with','down','during','no','nor','off','per','via','vs','yet'
  ]);

  /* ---- Text Processing Utilities ---- */

  function splitSentences(text) {
    // Split on sentence-ending punctuation followed by space or end of string
    const raw = text.replace(/\n+/g, '. ')
                     .replace(/\s+/g, ' ')
                     .trim();
    const sentences = raw.split(/(?<=[.!?])\s+/);
    return sentences
      .map(s => s.trim())
      .filter(s => {
        const wordCount = s.split(/\s+/).length;
        return wordCount >= 5 && wordCount <= 50 && s.length > 20;
      });
  }

  function tokenize(text) {
    return text.toLowerCase()
               .replace(/[^a-z0-9\s'-]/g, '')
               .split(/\s+/)
               .filter(w => w.length > 2);
  }

  function extractKeywords(text, topN = 20) {
    const words = tokenize(text);
    const freq = {};
    words.forEach(w => {
      if (!STOP_WORDS.has(w)) {
        freq[w] = (freq[w] || 0) + 1;
      }
    });

    // Boost proper nouns (words that appear capitalized in original text)
    const capitalWords = text.match(/\b[A-Z][a-z]{2,}\b/g) || [];
    capitalWords.forEach(w => {
      const lw = w.toLowerCase();
      if (freq[lw]) freq[lw] *= 1.5;
    });

    // Boost numbers/years
    const numbers = text.match(/\b\d{2,}\b/g) || [];
    numbers.forEach(n => {
      freq[n] = (freq[n] || 0) + 2;
    });

    return Object.entries(freq)
      .sort((a, b) => b[1] - a[1])
      .slice(0, topN)
      .map(e => e[0]);
  }

  function findKeywordInSentence(sentence, keywords) {
    const lower = sentence.toLowerCase();
    for (const kw of keywords) {
      const regex = new RegExp(`\\b${escapeRegex(kw)}\\b`, 'i');
      const match = sentence.match(regex);
      if (match) {
        return { keyword: kw, original: match[0] };
      }
    }
    return null;
  }

  function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function shuffleArray(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function capitalize(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  /* ---- Question Generators ---- */

  function generateMCQ(sentence, keywords, allKeywords) {
    const found = findKeywordInSentence(sentence, keywords);
    if (!found) return null;

    const question = sentence.replace(
      new RegExp(`\\b${escapeRegex(found.original)}\\b`, 'i'),
      '______'
    );

    // Generate distractors from other keywords
    const distractors = allKeywords
      .filter(k => k !== found.keyword)
      .slice(0, 10);

    if (distractors.length < 3) return null;

    const wrongOptions = shuffleArray(distractors).slice(0, 3).map(capitalize);
    const options = shuffleArray([capitalize(found.original), ...wrongOptions]);
    const correctIndex = options.findIndex(
      o => o.toLowerCase() === found.original.toLowerCase()
    );

    return {
      id: QFStorage.generateId(),
      type: 'mcq',
      question: `Fill in the blank: "${question}"`,
      options: options,
      correctAnswer: correctIndex,
      answer: capitalize(found.original)
    };
  }

  function generateTrueFalse(sentence, keywords) {
    const isTrue = Math.random() > 0.4;

    if (isTrue) {
      return {
        id: QFStorage.generateId(),
        type: 'truefalse',
        question: `True or False: "${sentence}"`,
        options: ['True', 'False'],
        correctAnswer: 0,
        answer: 'True'
      };
    }

    // Create a false version by modifying the sentence
    const found = findKeywordInSentence(sentence, keywords);
    if (!found) return null;

    const otherKeywords = keywords.filter(k => k !== found.keyword);
    if (otherKeywords.length === 0) return null;

    const replacement = otherKeywords[Math.floor(Math.random() * otherKeywords.length)];
    const falseSentence = sentence.replace(
      new RegExp(`\\b${escapeRegex(found.original)}\\b`, 'i'),
      capitalize(replacement)
    );

    return {
      id: QFStorage.generateId(),
      type: 'truefalse',
      question: `True or False: "${falseSentence}"`,
      options: ['True', 'False'],
      correctAnswer: 1,
      answer: 'False'
    };
  }

  function generateFillBlank(sentence, keywords) {
    const found = findKeywordInSentence(sentence, keywords);
    if (!found) return null;

    const blanked = sentence.replace(
      new RegExp(`\\b${escapeRegex(found.original)}\\b`, 'i'),
      '___________'
    );

    return {
      id: QFStorage.generateId(),
      type: 'fillblank',
      question: `Fill in the blank: "${blanked}"`,
      options: [],
      correctAnswer: -1,
      answer: capitalize(found.original)
    };
  }

  function generateShortAnswer(sentence) {
    // Convert declarative sentence to a question
    let question = '';
    const lower = sentence.toLowerCase();

    if (/\b(?:is|are|was|were)\b/.test(lower)) {
      // "X is Y" → "What is X?"
      const parts = sentence.split(/\b(?:is|are|was|were)\b/i);
      if (parts.length >= 2) {
        const verb = sentence.match(/\b(is|are|was|were)\b/i)[0];
        question = `What ${verb.toLowerCase()} ${parts[0].trim().toLowerCase()}?`;
      }
    } else if (/\b(?:discovered|invented|created|founded|developed|wrote|built)\b/.test(lower)) {
      const match = sentence.match(/\b(discovered|invented|created|founded|developed|wrote|built)\b/i);
      if (match) {
        question = `Who ${match[0].toLowerCase()} what is described in: "${sentence}"?`;
      }
    } else if (/\bin\s+\d{4}\b/.test(lower)) {
      question = `When did the following occur: "${sentence}"?`;
    } else {
      question = `Describe or explain: "${sentence}"`;
    }

    if (!question) return null;

    return {
      id: QFStorage.generateId(),
      type: 'shortanswer',
      question: capitalize(question),
      options: [],
      correctAnswer: -1,
      answer: sentence
    };
  }

  /* ---- Main Generator ---- */

  function generate(text, options = {}) {
    const {
      count = 10,
      types = ['mcq', 'truefalse', 'fillblank', 'shortanswer'],
      difficulty = 'medium'
    } = options;

    if (!text || text.trim().length < 50) {
      return { questions: [], error: 'Text is too short to generate questions.' };
    }

    const sentences = splitSentences(text);
    if (sentences.length < 3) {
      return { questions: [], error: 'Could not extract enough sentences from the text.' };
    }

    const allKeywords = extractKeywords(text, 30);
    if (allKeywords.length < 5) {
      return { questions: [], error: 'Not enough meaningful content to generate questions.' };
    }

    // Adjust keywords used per question based on difficulty
    const kwSlice = difficulty === 'easy' ? 15 : difficulty === 'hard' ? 8 : 12;

    const questions = [];
    const usedSentences = new Set();
    const shuffledSentences = shuffleArray(sentences);
    let typeIndex = 0;

    for (const sentence of shuffledSentences) {
      if (questions.length >= count) break;
      if (usedSentences.has(sentence)) continue;

      const currentType = types[typeIndex % types.length];
      const keywords = allKeywords.slice(0, kwSlice);
      let question = null;

      switch (currentType) {
        case 'mcq':
          question = generateMCQ(sentence, keywords, allKeywords);
          break;
        case 'truefalse':
          question = generateTrueFalse(sentence, keywords);
          break;
        case 'fillblank':
          question = generateFillBlank(sentence, keywords);
          break;
        case 'shortanswer':
          question = generateShortAnswer(sentence);
          break;
      }

      if (question) {
        questions.push(question);
        usedSentences.add(sentence);
        typeIndex++;
      }
    }

    // If we haven't generated enough, try remaining sentences with any type
    if (questions.length < count) {
      for (const sentence of shuffledSentences) {
        if (questions.length >= count) break;
        if (usedSentences.has(sentence)) continue;

        const keywords = allKeywords.slice(0, kwSlice);
        for (const type of shuffleArray([...types])) {
          let question = null;
          switch (type) {
            case 'mcq': question = generateMCQ(sentence, keywords, allKeywords); break;
            case 'truefalse': question = generateTrueFalse(sentence, keywords); break;
            case 'fillblank': question = generateFillBlank(sentence, keywords); break;
            case 'shortanswer': question = generateShortAnswer(sentence); break;
          }
          if (question) {
            questions.push(question);
            usedSentences.add(sentence);
            break;
          }
        }
      }
    }

    return {
      questions,
      stats: {
        totalSentences: sentences.length,
        keywordsFound: allKeywords.length,
        questionsGenerated: questions.length
      }
    };
  }

  return { generate, extractKeywords, splitSentences };
})();
