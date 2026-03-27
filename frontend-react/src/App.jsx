import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { ThemeProvider } from './context/ThemeContext'
import { ThemeSettingsProvider } from './context/ThemeSettingsContext'
import { AuthProvider } from './context/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import FigmaImport from './pages/FigmaImport'
import CodeGenerator from './pages/CodeGenerator'
import FullStackGenerator from './pages/FullStackGenerator'
import ChatAssistant from './pages/ChatAssistant'
import ApiTesting from './pages/ApiTesting'
import CodeRefactor from './pages/CodeRefactor'
import DocGenerator from './pages/DocGenerator'
import History from './pages/History'
import Settings from './pages/Settings'
import ThemeSettings from './pages/ThemeSettings'
import ApiCreator from './pages/ApiCreator'
import QATester from './pages/QATester'
import Login from './pages/Login'
import Signup from './pages/Signup'

export default function App() {
  return (
    <ThemeProvider>
      <ThemeSettingsProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              {/* Public routes */}
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />

              {/* Protected routes */}
              <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
                <Route index element={<Dashboard />} />
                <Route path="figma-import" element={<FigmaImport />} />
                <Route path="code-generator" element={<CodeGenerator />} />
                <Route path="full-stack-generator" element={<FullStackGenerator />} />
                <Route path="chat-assistant" element={<ChatAssistant />} />
                <Route path="api-testing" element={<ApiTesting />} />
                <Route path="code-refactor" element={<CodeRefactor />} />
                <Route path="doc-generator" element={<DocGenerator />} />
                <Route path="history" element={<History />} />
                <Route path="settings" element={<Settings />} />
                <Route path="theme-settings" element={<ThemeSettings />} />
                <Route path="api-creator" element={<ApiCreator />} />
                <Route path="qa-tester" element={<QATester />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ThemeSettingsProvider>
    </ThemeProvider>
  )
}
