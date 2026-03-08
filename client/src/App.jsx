import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { SocketProvider } from "./context/SocketContext";
import ErrorBoundary from "./components/common/ErrorBoundary";

import Login    from "./pages/auth/Login";
import Register from "./pages/auth/Register";

import CitizenLayout from "./pages/citizen/CitizenLayout";
import IssueMap      from "./pages/citizen/IssueMap";
import ReportIssue   from "./pages/citizen/ReportIssue";
import MyIssues      from "./pages/citizen/MyIssues";
import IssueDetail   from "./pages/citizen/IssueDetail";

import AdminLayout    from "./pages/admin/AdminLayout";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminAnalytics from "./pages/admin/AdminAnalytics";
import ManageWorkers  from "./pages/admin/ManageWorkers";

import WorkerLayout from "./pages/worker/WorkerLayout";
import WorkerTasks  from "./pages/worker/WorkerTasks";
import UpdateIssue  from "./pages/worker/UpdateIssue";

const ProtectedRoute = ({ children, roles }) => {
  const { user, loading } = useAuth();
  if (loading) return (
    <div className="flex items-center justify-center h-screen bg-slate-50">
      <div className="text-center">
        <div className="w-10 h-10 border-4 border-sky-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-slate-500 text-sm">Loading…</p>
      </div>
    </div>
  );
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
};

const RoleRedirect = () => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === "admin")  return <Navigate to="/admin/dashboard" replace />;
  if (user.role === "worker") return <Navigate to="/worker/tasks" replace />;
  return <Navigate to="/citizen/map" replace />;
};

export default function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <ErrorBoundary>
          <BrowserRouter>
            <Routes>
              <Route path="/"         element={<RoleRedirect />} />
              <Route path="/login"    element={<Login />} />
              <Route path="/register" element={<Register />} />

              <Route path="/citizen" element={<ProtectedRoute roles={["citizen"]}><CitizenLayout /></ProtectedRoute>}>
                <Route index            element={<Navigate to="map" replace />} />
                <Route path="map"       element={<ErrorBoundary><IssueMap /></ErrorBoundary>} />
                <Route path="report"    element={<ErrorBoundary><ReportIssue /></ErrorBoundary>} />
                <Route path="issues"    element={<ErrorBoundary><MyIssues /></ErrorBoundary>} />
                <Route path="issue/:id" element={<ErrorBoundary><IssueDetail /></ErrorBoundary>} />
              </Route>

              {/* #2 Admin issue detail route added */}
              <Route path="/admin" element={<ProtectedRoute roles={["admin"]}><AdminLayout /></ProtectedRoute>}>
                <Route index             element={<Navigate to="dashboard" replace />} />
                <Route path="dashboard"  element={<ErrorBoundary><AdminDashboard /></ErrorBoundary>} />
                <Route path="analytics"  element={<ErrorBoundary><AdminAnalytics /></ErrorBoundary>} />
                <Route path="workers"    element={<ErrorBoundary><ManageWorkers /></ErrorBoundary>} />
                <Route path="issue/:id"  element={<ErrorBoundary><IssueDetail /></ErrorBoundary>} />
              </Route>

              <Route path="/worker" element={<ProtectedRoute roles={["worker"]}><WorkerLayout /></ProtectedRoute>}>
                <Route index             element={<Navigate to="tasks" replace />} />
                <Route path="tasks"      element={<ErrorBoundary><WorkerTasks /></ErrorBoundary>} />
                <Route path="update/:id" element={<ErrorBoundary><UpdateIssue /></ErrorBoundary>} />
                <Route path="issue/:id"  element={<ErrorBoundary><IssueDetail /></ErrorBoundary>} />
              </Route>
            </Routes>
          </BrowserRouter>
        </ErrorBoundary>
      </SocketProvider>
    </AuthProvider>
  );
}
