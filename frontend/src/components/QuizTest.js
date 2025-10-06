import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'sonner';
import { useSwipeable } from 'react-swipeable';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const QuizTest = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [loading, setLoading] = useState(false);
  const [quizStats, setQuizStats] = useState({
    questionNumber: 1,
    correctAnswers: 0,
    incorrectAnswers: 0,
    usedVerses: new Set(),
    totalAvailableVerses: 0
  });
  const [availableVerses, setAvailableVerses] = useState([]);
  const [showEvaluation, setShowEvaluation] = useState(false);
  const [quizEnded, setQuizEnded] = useState(false);
  const [isFinalEvaluation, setIsFinalEvaluation] = useState(false);

  const quizConfig = location.state;

  useEffect(() => {
    if (!quizConfig) {
      navigate('/');
      return;
    }
    initializeAvailableVerses();
  }, []);
  
  useEffect(() => {
    if (availableVerses.length > 0) {
      loadNextQuestion();
    }
  }, [availableVerses]);

  const initializeAvailableVerses = () => {
    const verses = [];
    for (let surahId = quizConfig.startSurah; surahId <= quizConfig.endSurah; surahId++) {
      // This would need actual verse counts, but for demo we'll use the ranges
      const verseStart = surahId === quizConfig.startSurah ? quizConfig.startVerse : 1;
      const verseEnd = surahId === quizConfig.endSurah ? quizConfig.endVerse : 
                      (surahId === 1 ? 7 : surahId === 2 ? 5 : 7); // Demo data limits
      
      for (let verseNum = verseStart; verseNum <= verseEnd; verseNum++) {
        verses.push({ surahId, verseNumber: verseNum, key: `${surahId}_${verseNum}` });
      }
    }
    setAvailableVerses(verses);
    setQuizStats(prev => ({ ...prev, totalAvailableVerses: verses.length }));
  };

  const loadNextQuestion = async () => {
    setLoading(true);
    try {
      // Get unused verses
      const unusedVerses = availableVerses.filter(verse => 
        !quizStats.usedVerses.has(verse.key)
      );
      
      if (unusedVerses.length === 0) {
        toast.error('انتهت جميع الآيات المتاحة في النطاق المحدد');
        handleQuizEnd();
        return;
      }
      
      // Select random unused verse
      const randomVerse = unusedVerses[Math.floor(Math.random() * unusedVerses.length)];
      
      const response = await axios.post(`${API}/quiz/question`, {
        start_surah: randomVerse.surahId,
        start_verse: randomVerse.verseNumber,
        end_surah: randomVerse.surahId,
        end_verse: randomVerse.verseNumber
      });
      
      const newQuestion = response.data;
      
      setCurrentQuestion(newQuestion);
      setQuizStats(prev => ({
        ...prev,
        usedVerses: new Set([...prev.usedVerses, randomVerse.key])
      }));
      
    } catch (error) {
      console.error('Failed to load question:', error);
      if (error.response?.status === 400) {
        toast.error('انتهت الأسئلة المتاحة في هذا النطاق');
        handleQuizEnd();
      } else {
        toast.error('فشل في تحميل السؤال التالي');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAnswerEvaluation = (isCorrect) => {
    if (isFinalEvaluation) {
      // This is the final evaluation - end the quiz
      setQuizStats(prev => ({
        ...prev,
        correctAnswers: prev.correctAnswers + (isCorrect ? 1 : 0),
        incorrectAnswers: prev.incorrectAnswers + (isCorrect ? 0 : 1)
      }));
      setQuizEnded(true);
      setShowEvaluation(false);
      setIsFinalEvaluation(false);
    } else {
      // Regular evaluation - continue with next question
      setQuizStats(prev => ({
        ...prev,
        questionNumber: prev.questionNumber + 1,
        correctAnswers: prev.correctAnswers + (isCorrect ? 1 : 0),
        incorrectAnswers: prev.incorrectAnswers + (isCorrect ? 0 : 1)
      }));
      setShowEvaluation(false);
      
      // Load next question after a short delay
      setTimeout(() => {
        loadNextQuestion();
      }, 500);
    }
  };

  const handleNextQuestion = () => {
    setShowEvaluation(true);
  };

  const handleQuizEnd = () => {
    setQuizEnded(true);
  };

  const handleFinishQuiz = () => {
    if (quizStats.questionNumber > 1) {
      // If there were previous questions, ask for final evaluation
      setIsFinalEvaluation(true);
      setShowEvaluation(true);
    } else {
      // No questions answered yet, end quiz immediately
      setQuizEnded(true);
    }
  };

  // Swipe handlers for mobile experience
  const swipeHandlers = useSwipeable({
    onSwipedLeft: () => {
      if (!showEvaluation && !quizEnded && !loading) {
        handleNextQuestion();
      }
    },
    onSwipedRight: () => {
      if (!showEvaluation && !quizEnded && !loading && quizStats.questionNumber > 1) {
        // Go back to setup (optional)
        navigate('/');
      }
    },
    onSwipedUp: () => {
      if (!showEvaluation && !quizEnded && !loading) {
        handleFinishQuiz();
      }
    },
    preventDefaultTouchmoveEvent: true,
    trackMouse: true
  });

  const calculateScore = () => {
    const total = quizStats.correctAnswers + quizStats.incorrectAnswers;
    return total > 0 ? Math.round((quizStats.correctAnswers / total) * 100) : 0;
  };

  const handleRestartQuiz = () => {
    navigate('/');
  };

  // Loading state
  if (loading && !currentQuestion) {
    return (
      <div className="quiz-container flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600 arabic-text">جاري تحميل السؤال...</p>
        </div>
      </div>
    );
  }

  // Quiz ended - show results
  if (quizEnded) {
    const score = calculateScore();
    const total = quizStats.correctAnswers + quizStats.incorrectAnswers;
    
    return (
      <div className="quiz-container py-8">
        <div className="setup-card text-center fade-in">
          <h2 className="text-3xl font-bold text-gray-800 mb-6 arabic-heading">نتيجة الاختبار</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <div className="bg-green-100 p-6 rounded-lg border-2 border-green-300">
              <h3 className="text-2xl font-bold text-green-700 mb-2">{quizStats.correctAnswers}</h3>
              <p className="text-green-600 arabic-text">إجابات صحيحة</p>
            </div>
            
            <div className="bg-red-100 p-6 rounded-lg border-2 border-red-300">
              <h3 className="text-2xl font-bold text-red-700 mb-2">{quizStats.incorrectAnswers}</h3>
              <p className="text-red-600 arabic-text">إجابات خاطئة</p>
            </div>
            
            <div className="bg-blue-100 p-6 rounded-lg border-2 border-blue-300">
              <h3 className="text-2xl font-bold text-blue-700 mb-2">{score}%</h3>
              <p className="text-blue-600 arabic-text">النسبة المئوية</p>
            </div>
          </div>
          
          <div className="mb-8">
            <div className="w-full bg-gray-200 rounded-full h-4 mb-4">
              <div 
                className="progress-bar h-4 rounded-full" 
                style={{ width: `${score}%` }}
              ></div>
            </div>
            <p className="text-gray-700 arabic-text">
              {score >= 80 ? 'ممتاز! أحسنت' : score >= 60 ? 'جيد جداً' : score >= 40 ? 'جيد' : 'يحتاج تحسين'}
            </p>
          </div>
          
          <button 
            data-testid="restart-quiz-btn"
            className="btn-primary px-8 py-3 text-lg"
            onClick={handleRestartQuiz}
          >
            اختبار جديد
          </button>
        </div>
      </div>
    );
  }

  // Show evaluation dialog
  if (showEvaluation) {
    const evaluationTitle = isFinalEvaluation ? "تقييم الإجابة الأخيرة" : "تقييم الإجابة";
    const evaluationText = isFinalEvaluation ? "هل كانت إجابتك الأخيرة صحيحة؟" : "هل كانت إجابتك صحيحة؟";
    
    return (
      <div className="quiz-container py-8">
        <div className="setup-card text-center fade-in">
          <h3 className="text-2xl font-bold text-gray-800 mb-6 arabic-heading">{evaluationTitle}</h3>
          <p className="text-lg text-gray-700 mb-8 arabic-text">{evaluationText}</p>
          
          <div className="space-x-4 space-x-reverse">
            <button 
              data-testid="answer-correct-btn"
              className="btn-success px-8 py-3 text-lg mx-2"
              onClick={() => handleAnswerEvaluation(true)}
            >
              صحيحة ✓
            </button>
            <button 
              data-testid="answer-incorrect-btn"
              className="btn-danger px-8 py-3 text-lg mx-2"
              onClick={() => handleAnswerEvaluation(false)}
            >
              خاطئة ✗
            </button>
          </div>
        </div>
      </div>
    );
  }

  // No question loaded yet
  if (!currentQuestion) {
    return (
      <div className="quiz-container flex items-center justify-center min-h-screen">
        <div className="text-center">
          <p className="text-gray-600 arabic-text">لا توجد أسئلة متاحة</p>
          <button 
            className="btn-primary mt-4"
            onClick={() => navigate('/')}
          >
            العودة للإعداد
          </button>
        </div>
      </div>
    );
  }

  // Main quiz interface
  return (
    <div {...swipeHandlers} className="quiz-container py-8 min-h-screen">
      {/* Header with progress */}
      <div className="setup-card mb-6 fade-in">
        <div className="flex justify-between items-center mb-4">
          <div className="text-right">
            <h2 className="text-xl font-bold text-gray-800 arabic-heading">
              السؤال رقم {quizStats.questionNumber}
            </h2>
          </div>
          <div className="text-left text-sm text-gray-600">
            <span className="arabic-text">صحيحة: {quizStats.correctAnswers}</span>
            <span className="mx-2">|</span>
            <span className="arabic-text">خاطئة: {quizStats.incorrectAnswers}</span>
          </div>
        </div>
        
        {/* Progress Bar */}
        <div className="w-full bg-gray-200 rounded-full h-3 mb-4">
          <div 
            className="progress-bar h-3 rounded-full transition-all duration-500 ease-out" 
            style={{ 
              width: `${Math.min(100, (quizStats.usedVerses.size / Math.max(1, quizStats.totalAvailableVerses)) * 100)}%` 
            }}
          ></div>
        </div>
        
        <div className="text-center text-sm text-gray-500">
          <p className="arabic-text">
            تمت مراجعة {quizStats.usedVerses.size} من {quizStats.totalAvailableVerses} آية
          </p>
          <p className="text-xs mt-1 text-blue-600">
            💡 اسحب يساراً للسؤال التالي، أو لأعلى لإنهاء الاختبار
          </p>
        </div>
      </div>

      {/* Question */}
      <div className="question-card slide-up">
        <h3 className="text-xl font-bold text-gray-800 mb-4 arabic-text">
          {currentQuestion.question_text}
        </h3>
      </div>

      {/* Verse Display */}
      <div className="verse-display slide-up">
        <div className="mb-4">
          <h4 className="text-lg font-semibold text-blue-800 mb-2 arabic-heading">
            {currentQuestion.surah_name} - آية {currentQuestion.verse_number}
          </h4>
        </div>
        
        <div className="arabic-text text-xl leading-relaxed text-gray-800 mb-6">
          {currentQuestion.verse_text}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="text-center space-x-4 space-x-reverse">
        <button 
          data-testid="next-question-btn"
          className="btn-primary px-8 py-3 text-lg mx-2"
          onClick={handleNextQuestion}
          disabled={loading}
        >
          {loading ? 'جاري التحميل...' : 'السؤال التالي'}
        </button>
        
        <button 
          data-testid="finish-quiz-btn"
          className="btn-danger px-8 py-3 text-lg mx-2"
          onClick={handleFinishQuiz}
        >
          إنهاء الاختبار
        </button>
      </div>
    </div>
  );
};

export default QuizTest;