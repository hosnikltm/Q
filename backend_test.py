import requests
import sys
import json
from datetime import datetime

class QuranQuizAPITester:
    def __init__(self, base_url="https://quran-db-1.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []

    def run_test(self, name, method, endpoint, expected_status, data=None, description=""):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        if description:
            print(f"   Description: {description}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=10)

            success = response.status_code == expected_status
            
            result = {
                "test_name": name,
                "endpoint": endpoint,
                "method": method,
                "expected_status": expected_status,
                "actual_status": response.status_code,
                "success": success,
                "response_data": None,
                "error": None
            }

            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    result["response_data"] = response.json()
                    if isinstance(result["response_data"], list):
                        print(f"   Response: List with {len(result['response_data'])} items")
                    elif isinstance(result["response_data"], dict):
                        print(f"   Response keys: {list(result['response_data'].keys())}")
                except:
                    result["response_data"] = response.text
                    print(f"   Response: {response.text[:100]}...")
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    error_data = response.json()
                    result["error"] = error_data
                    print(f"   Error: {error_data}")
                except:
                    result["error"] = response.text
                    print(f"   Error: {response.text}")

            self.test_results.append(result)
            return success, result.get("response_data", {})

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            result = {
                "test_name": name,
                "endpoint": endpoint,
                "method": method,
                "expected_status": expected_status,
                "actual_status": "ERROR",
                "success": False,
                "response_data": None,
                "error": str(e)
            }
            self.test_results.append(result)
            return False, {}

    def test_root_endpoint(self):
        """Test API root endpoint"""
        return self.run_test(
            "API Root",
            "GET",
            "",
            200,
            description="Check if API is accessible"
        )

    def test_init_data(self):
        """Test database initialization"""
        return self.run_test(
            "Initialize Database",
            "POST",
            "init-data",
            200,
            description="Initialize database with Quran data"
        )

    def test_get_surahs(self):
        """Test getting all surahs"""
        return self.run_test(
            "Get All Surahs",
            "GET",
            "surahs",
            200,
            description="Fetch all Quran chapters"
        )

    def test_get_specific_surah(self, surah_id=1):
        """Test getting specific surah"""
        return self.run_test(
            f"Get Surah {surah_id}",
            "GET",
            f"surah/{surah_id}",
            200,
            description=f"Fetch specific surah with ID {surah_id}"
        )

    def test_get_verses_for_surah(self, surah_id=1):
        """Test getting verses for a surah"""
        return self.run_test(
            f"Get Verses for Surah {surah_id}",
            "GET",
            f"surah/{surah_id}/verses",
            200,
            description=f"Fetch all verses for surah {surah_id}"
        )

    def test_get_specific_verse(self, surah_id=1, verse_number=1):
        """Test getting specific verse"""
        return self.run_test(
            f"Get Verse {surah_id}:{verse_number}",
            "GET",
            f"verse/{surah_id}/{verse_number}",
            200,
            description=f"Fetch specific verse {surah_id}:{verse_number}"
        )

    def test_quiz_question(self, config=None):
        """Test getting random quiz question"""
        if config is None:
            config = {
                "start_surah": 1,
                "start_verse": 1,
                "end_surah": 1,
                "end_verse": 7
            }
        
        return self.run_test(
            "Get Quiz Question",
            "POST",
            "quiz/question",
            200,
            data=config,
            description="Generate random quiz question from specified range"
        )

    def test_invalid_endpoints(self):
        """Test invalid endpoints for proper error handling"""
        tests = [
            ("Invalid Surah ID", "GET", "surah/999", 404, None),
            ("Invalid Verse", "GET", "verse/1/999", 404, None),
            ("Invalid Quiz Range", "POST", "quiz/question", 400, {"start_surah": 999, "start_verse": 1, "end_surah": 999, "end_verse": 1})
        ]
        
        results = []
        for name, method, endpoint, expected_status, data in tests:
            success, response = self.run_test(name, method, endpoint, expected_status, data)
            results.append(success)
        
        return all(results)

def main():
    print("🚀 Starting Quran Quiz API Testing...")
    print("=" * 60)
    
    tester = QuranQuizAPITester()
    
    # Test sequence
    print("\n📋 Running Backend API Tests...")
    
    # 1. Test API accessibility
    tester.test_root_endpoint()
    
    # 2. Initialize database
    tester.test_init_data()
    
    # 3. Test surah endpoints
    success, surahs_data = tester.test_get_surahs()
    if success and surahs_data:
        print(f"   Found {len(surahs_data)} surahs in database")
        
        # Test specific surah
        tester.test_get_specific_surah(1)
        tester.test_get_specific_surah(2)
        
        # Test verses
        tester.test_get_verses_for_surah(1)
        tester.test_get_verses_for_surah(2)
        
        # Test specific verses
        tester.test_get_specific_verse(1, 1)
        tester.test_get_specific_verse(1, 7)
        tester.test_get_specific_verse(2, 1)
    
    # 4. Test quiz functionality
    print("\n🎯 Testing Quiz Functionality...")
    
    # Test with Al-Fatihah range
    success, question_data = tester.test_quiz_question({
        "start_surah": 1,
        "start_verse": 1,
        "end_surah": 1,
        "end_verse": 7
    })
    
    if success and question_data:
        print(f"   Generated question: {question_data.get('question_text', 'N/A')}")
        print(f"   Surah: {question_data.get('surah_name', 'N/A')}")
        print(f"   Verse: {question_data.get('verse_number', 'N/A')}")
    
    # Test with Al-Baqarah range
    tester.test_quiz_question({
        "start_surah": 2,
        "start_verse": 1,
        "end_surah": 2,
        "end_verse": 5
    })
    
    # Test with mixed range
    tester.test_quiz_question({
        "start_surah": 1,
        "start_verse": 5,
        "end_surah": 2,
        "end_verse": 3
    })
    
    # 5. Test error handling
    print("\n🚨 Testing Error Handling...")
    tester.test_invalid_endpoints()
    
    # Print final results
    print("\n" + "=" * 60)
    print(f"📊 Test Results Summary:")
    print(f"   Total Tests: {tester.tests_run}")
    print(f"   Passed: {tester.tests_passed}")
    print(f"   Failed: {tester.tests_run - tester.tests_passed}")
    print(f"   Success Rate: {(tester.tests_passed/tester.tests_run)*100:.1f}%")
    
    # Save detailed results
    results_file = f"/app/test_reports/backend_test_results_{datetime.now().strftime('%Y%m%d_%H%M%S')}.json"
    with open(results_file, 'w', encoding='utf-8') as f:
        json.dump({
            "summary": {
                "total_tests": tester.tests_run,
                "passed_tests": tester.tests_passed,
                "failed_tests": tester.tests_run - tester.tests_passed,
                "success_rate": (tester.tests_passed/tester.tests_run)*100,
                "timestamp": datetime.now().isoformat()
            },
            "test_results": tester.test_results
        }, f, indent=2, ensure_ascii=False)
    
    print(f"\n📄 Detailed results saved to: {results_file}")
    
    # Return appropriate exit code
    return 0 if tester.tests_passed == tester.tests_run else 1

if __name__ == "__main__":
    sys.exit(main())