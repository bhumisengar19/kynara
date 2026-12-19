import { Routes, Route } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import Login from "./Login";
import Sidebar from "./components/Sidebar";
import Background3D from "./components/Background3D";

import ChatPage from "./pages/ChatPage";
import ProfilePage from "./pages/ProfilePage";
import EnglishPracticePage from "./pages/EnglishPracticePage";
import LearningHubPage from "./pages/LearningHubPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import NightSkyBackground from "./components/NightSkyBackground";
import BotanicalBackground from "./components/BotanicalBackground";
import { useTheme } from "./context/ThemeContext";

export default function App() {
  const { user, loading } = useAuth();
  const { theme } = useTheme();

  if (loading) return <div className="h-screen flex items-center justify-center bg-kynaraDark-bg text-white font-sans antialiased">Loading...</div>;

  if (!user) {
    return (
      <Routes>
        <Route path="/reset-password/:resetToken" element={<ResetPasswordPage />} />
        <Route path="*" element={<Login />} />
      </Routes>
    );
  }

  return (
    <div className={`h-screen flex font-sans antialiased overflow-hidden transition-colors duration-500 relative ${theme === 'dark' ? 'bg-[#0a0a0b] text-white/90' : 'bg-[#f7f7f9] text-[#111111]'}`}>
      {theme === 'dark' ? <NightSkyBackground /> : <BotanicalBackground />}
      <Sidebar />
      <div className="flex-1 flex overflow-hidden relative h-full">
        <Routes>
          <Route path="/" element={<ChatPage />} />
          <Route path="/c/:id" element={<ChatPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/english-practice" element={<EnglishPracticePage />} />
          <Route path="/learning-hub" element={<LearningHubPage />} />
        </Routes>
      </div>
    </div>
  );
}
