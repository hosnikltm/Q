import { BrowserRouter, Routes, Route } from "react-router-dom";
import "@/App.css";
import QuizSetup from "./components/QuizSetup";
import QuizTest from "./components/QuizTest";
import { Toaster } from "sonner";

function App() {
  return (
    <div className="App min-h-screen bg-gradient-to-br from-green-50 to-blue-50">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<QuizSetup />} />
          <Route path="/quiz" element={<QuizTest />} />
        </Routes>
      </BrowserRouter>
      <Toaster position="top-center" richColors />
    </div>
  );
}

export default App;