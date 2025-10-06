import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const QuizSetup = () => {
  const navigate = useNavigate();
  const [surahs, setSurahs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [formData, setFormData] = useState({
    startSurah: 1,
    startVerse: 1,
    endSurah: 1,
    endVerse: 1
  });

  // Load saved preferences
  useEffect(() => {
    const saved = localStorage.getItem('quranQuizPrefs');
    if (saved) {
      try {
        const prefs = JSON.parse(saved);
        setFormData(prefs);
      } catch (e) {
        console.error('Failed to parse saved preferences:', e);
      }
    }
  }, []);

  // Fetch Surahs
  useEffect(() => {
    fetchSurahs();
  }, []);

  const fetchSurahs = async () => {
    try {
      const response = await axios.get(`${API}/surahs`);
      setSurahs(response.data);
    } catch (error) {
      console.error('Failed to fetch surahs:', error);
      toast.error('فشل في تحميل السور. جاري تهيئة البيانات...');
      
      // Try to initialize data
      try {
        await axios.post(`${API}/init-data`);
        toast.success('تم تهيئة البيانات بنجاح!');
        // Retry fetching
        const retryResponse = await axios.get(`${API}/surahs`);
        setSurahs(retryResponse.data);
      } catch (initError) {
        console.error('Failed to initialize data:', initError);
        toast.error('فشل في تهيئة البيانات');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (field, value) => {
    const newFormData = { ...formData, [field]: parseInt(value) };
    
    // Auto-update end verse when start surah changes
    if (field === 'startSurah') {
      const selectedSurah = surahs.find(s => s.id === parseInt(value));
      if (selectedSurah) {
        newFormData.endVerse = selectedSurah.verse_count;
        newFormData.startVerse = 1;
      }
    }
    
    // Auto-update end verse when end surah changes
    if (field === 'endSurah') {
      const selectedSurah = surahs.find(s => s.id === parseInt(value));
      if (selectedSurah) {
        newFormData.endVerse = selectedSurah.verse_count;
      }
    }
    
    setFormData(newFormData);
  };

  const validateForm = () => {
    const startSurah = surahs.find(s => s.id === formData.startSurah);
    const endSurah = surahs.find(s => s.id === formData.endSurah);
    
    if (!startSurah || !endSurah) {
      toast.error('يرجى اختيار سورة صحيحة');
      return false;
    }
    
    if (formData.startVerse < 1 || formData.startVerse > startSurah.verse_count) {
      toast.error(`يرجى إدخال رقم آية صحيح لسورة ${startSurah.name_ar} (1-${startSurah.verse_count})`);
      return false;
    }
    
    if (formData.endVerse < 1 || formData.endVerse > endSurah.verse_count) {
      toast.error(`يرجى إدخال رقم آية صحيح لسورة ${endSurah.name_ar} (1-${endSurah.verse_count})`);
      return false;
    }
    
    if (formData.startSurah > formData.endSurah) {
      toast.error('السورة الأولى يجب أن تكون قبل أو تساوي السورة الأخيرة');
      return false;
    }
    
    if (formData.startSurah === formData.endSurah && formData.startVerse > formData.endVerse) {
      toast.error('الآية الأولى يجب أن تكون قبل أو تساوي الآية الأخيرة');
      return false;
    }
    
    return true;
  };

  const handleStartTest = () => {
    if (!validateForm()) return;
    
    // Save preferences
    localStorage.setItem('quranQuizPrefs', JSON.stringify(formData));
    
    // Navigate to quiz with parameters
    navigate('/quiz', { state: formData });
  };

  if (loading) {
    return (
      <div className="quiz-container flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600 arabic-text">جاري التحميل...</p>
        </div>
      </div>
    );
  }

  const startSurah = surahs.find(s => s.id === formData.startSurah);
  const endSurah = surahs.find(s => s.id === formData.endSurah);

  return (
    <div className="quiz-container py-8">
      <div className="setup-card fade-in">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-800 mb-2">مراجعة القرآن الكريم</h1>
          <p className="text-gray-600 arabic-text">اختر نطاق الآيات للمراجعة والاختبار</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Start Range */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-gray-800 arabic-heading">البداية</h3>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2 arabic-text">السورة</label>
              <select 
                data-testid="start-surah-select"
                className="form-select"
                value={formData.startSurah}
                onChange={(e) => handleInputChange('startSurah', e.target.value)}
              >
                {surahs.map(surah => (
                  <option key={surah.id} value={surah.id} className="arabic-text">
                    {surah.id}. {surah.name_ar}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2 arabic-text">رقم الآية</label>
              <input 
                data-testid="start-verse-input"
                type="number" 
                className="form-input"
                value={formData.startVerse}
                onChange={(e) => handleInputChange('startVerse', e.target.value)}
                min="1"
                max={startSurah?.verse_count || 1}
              />
              {startSurah && (
                <p className="text-sm text-gray-500 mt-1 arabic-text">
                  من 1 إلى {startSurah.verse_count}
                </p>
              )}
            </div>
          </div>

          {/* End Range */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-gray-800 arabic-heading">النهاية</h3>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2 arabic-text">السورة</label>
              <select 
                data-testid="end-surah-select"
                className="form-select"
                value={formData.endSurah}
                onChange={(e) => handleInputChange('endSurah', e.target.value)}
              >
                {surahs.map(surah => (
                  <option key={surah.id} value={surah.id} className="arabic-text">
                    {surah.id}. {surah.name_ar}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2 arabic-text">رقم الآية</label>
              <input 
                data-testid="end-verse-input"
                type="number" 
                className="form-input"
                value={formData.endVerse}
                onChange={(e) => handleInputChange('endVerse', e.target.value)}
                min="1"
                max={endSurah?.verse_count || 1}
              />
              {endSurah && (
                <p className="text-sm text-gray-500 mt-1 arabic-text">
                  من 1 إلى {endSurah.verse_count}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Summary */}
        <div className="mt-8 p-4 bg-blue-50 rounded-lg border-l-4 border-blue-400">
          <h4 className="font-semibold text-gray-800 mb-2 arabic-heading">ملخص النطاق المختار:</h4>
          <p className="text-gray-700 arabic-text">
            من {startSurah?.name_ar} آية {formData.startVerse} إلى {endSurah?.name_ar} آية {formData.endVerse}
          </p>
        </div>

        {/* Start Button */}
        <div className="mt-8 text-center">
          <button 
            data-testid="start-quiz-btn"
            className="btn-primary px-8 py-3 text-lg"
            onClick={handleStartTest}
          >
            ابدأ الاختبار
          </button>
        </div>
      </div>
    </div>
  );
};

export default QuizSetup;