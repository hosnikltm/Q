from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI(title="Quran Quiz API")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Define Models
class Chapter(BaseModel):
    id: int
    name_ar: str
    name_en: str
    verse_count: int
    
class Verse(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    surah_id: int
    verse_number: int
    verse_text: str
    
class QuizConfig(BaseModel):
    start_surah: int
    start_verse: int
    end_surah: int
    end_verse: int
    
class QuizQuestion(BaseModel):
    question_text: str
    surah_id: int
    verse_number: int
    verse_text: str
    surah_name: str

# Question bank in Arabic
QUESTION_BANK = [
    "ما هي الآية التي تأتي بعد هذه الآية؟",
    "ما هي الآية التي تأتي قبل هذه الآية؟",
    "أكمل هذه الآية",
    "ما هو رقم هذه الآية؟",
    "في أي سورة تقع هذه الآية؟",
    "اتل الآيات التالية",
    "ما معنى هذه الآية؟",
    "أكمل تلاوة هذه الآية"
]

# API Routes
@api_router.get("/")
async def root():
    return {"message": "Quran Quiz API - Ready"}

@api_router.get("/surahs", response_model=List[Chapter])
async def get_all_surahs():
    """Get all Quran chapters"""
    try:
        chapters = await db.chapters.find().sort("id", 1).to_list(1000)
        return [Chapter(**chapter) for chapter in chapters]
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/surah/{surah_id}", response_model=Chapter)
async def get_surah(surah_id: int):
    """Get specific chapter by ID"""
    chapter = await db.chapters.find_one({"id": surah_id})
    if not chapter:
        raise HTTPException(status_code=404, detail="Surah not found")
    return Chapter(**chapter)

@api_router.get("/surah/{surah_id}/verses", response_model=List[Verse])
async def get_verses_for_surah(surah_id: int):
    """Get all verses for a specific surah"""
    try:
        verses = await db.verses.find({"surah_id": surah_id}).sort("verse_number", 1).to_list(1000)
        return [Verse(**verse) for verse in verses]
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/verse/{surah_id}/{verse_number}", response_model=Verse)
async def get_specific_verse(surah_id: int, verse_number: int):
    """Get specific verse"""
    verse = await db.verses.find_one({"surah_id": surah_id, "verse_number": verse_number})
    if not verse:
        raise HTTPException(status_code=404, detail="Verse not found")
    return Verse(**verse)

@api_router.post("/quiz/question")
async def get_random_question(config: QuizConfig):
    """Get random question and verse from specified range"""
    import random
    
    # Build verse range
    verse_range = []
    for surah_id in range(config.start_surah, config.end_surah + 1):
        # Get verse count for this surah
        surah = await db.chapters.find_one({"id": surah_id})
        if not surah:
            continue
            
        verse_start = config.start_verse if surah_id == config.start_surah else 1
        verse_end = config.end_verse if surah_id == config.end_surah else surah["verse_count"]
        
        for verse_num in range(verse_start, verse_end + 1):
            verse_range.append((surah_id, verse_num))
    
    if not verse_range:
        raise HTTPException(status_code=400, detail="No verses found in specified range")
    
    # Select random verse
    surah_id, verse_number = random.choice(verse_range)
    
    # Get verse and surah details
    verse = await db.verses.find_one({"surah_id": surah_id, "verse_number": verse_number})
    surah = await db.chapters.find_one({"id": surah_id})
    
    if not verse or not surah:
        raise HTTPException(status_code=404, detail="Verse or Surah not found")
    
    # Select random question
    question_text = random.choice(QUESTION_BANK)
    
    return QuizQuestion(
        question_text=question_text,
        surah_id=surah_id,
        verse_number=verse_number,
        verse_text=verse["verse_text"],
        surah_name=surah["name_ar"]
    )

@api_router.post("/init-data")
async def initialize_data():
    """Initialize database with Quran data"""
    try:
        # Clear existing data
        await db.chapters.delete_many({})
        await db.verses.delete_many({})
        
        # Insert Al-Fatihah chapter
        chapter_data = {
            "id": 1,
            "name_ar": "الفاتحة",
            "name_en": "Al-Fatihah",
            "verse_count": 7
        }
        await db.chapters.insert_one(chapter_data)
        
        # Insert Al-Fatihah verses
        verses_data = [
            {"surah_id": 1, "verse_number": 1, "verse_text": "بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ"},
            {"surah_id": 1, "verse_number": 2, "verse_text": "ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ"},
            {"surah_id": 1, "verse_number": 3, "verse_text": "ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ"},
            {"surah_id": 1, "verse_number": 4, "verse_text": "مَـٰلِكِ يَوْمِ ٱلدِّينِ"},
            {"surah_id": 1, "verse_number": 5, "verse_text": "إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ"},
            {"surah_id": 1, "verse_number": 6, "verse_text": "ٱهْدِنَا ٱلصِّرَٰطَ ٱلْمُسْتَقِيمَ"},
            {"surah_id": 1, "verse_number": 7, "verse_text": "صِرَٰطَ ٱلَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ ٱلْمَغْضُوبِ عَلَيْهِمْ وَلَا ٱلضَّآلِّينَ"}
        ]
        
        for verse_data in verses_data:
            verse_data["id"] = str(uuid.uuid4())
        
        await db.verses.insert_many(verses_data)
        
        # Add Al-Baqarah sample for testing
        chapter_data_2 = {
            "id": 2,
            "name_ar": "البقرة",
            "name_en": "Al-Baqarah",
            "verse_count": 5  # Just sample verses for demo
        }
        await db.chapters.insert_one(chapter_data_2)
        
        # Sample Al-Baqarah verses
        verses_data_2 = [
            {"id": str(uuid.uuid4()), "surah_id": 2, "verse_number": 1, "verse_text": "الم"},
            {"id": str(uuid.uuid4()), "surah_id": 2, "verse_number": 2, "verse_text": "ذَٰلِكَ الْكِتَابُ لَا رَيْبَ فِيهِ هُدًى لِّلْمُتَّقِينَ"},
            {"id": str(uuid.uuid4()), "surah_id": 2, "verse_number": 3, "verse_text": "الَّذِينَ يُؤْمِنُونَ بِالْغَيْبِ وَيُقِيمُونَ الصَّلَاةَ وَمِمَّا رَزَقْنَاهُمْ يُنفِقُونَ"},
            {"id": str(uuid.uuid4()), "surah_id": 2, "verse_number": 4, "verse_text": "وَالَّذِينَ يُؤْمِنُونَ بِمَا أُنزِلَ إِلَيْكَ وَمَا أُنزِلَ مِن قَبْلِكَ وَبِالْآخِرَةِ هُمْ يُوقِنُونَ"},
            {"id": str(uuid.uuid4()), "surah_id": 2, "verse_number": 5, "verse_text": "أُولَٰئِكَ عَلَىٰ هُدًى مِّن رَّبِّهِمْ وَأُولَٰئِكَ هُمُ الْمُفْلِحُونَ"}
        ]
        
        await db.verses.insert_many(verses_data_2)
        
        return {"message": "Database initialized successfully with Quran data"}
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to initialize data: {str(e)}")

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
