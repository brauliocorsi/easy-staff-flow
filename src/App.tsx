import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import Dashboard from "./pages/Dashboard";
import Employees from "./pages/Employees";
import EmployeeProfile from "./pages/EmployeeProfile";
import Documents from "./pages/Documents";
import TimeClock from "./pages/TimeClock";
import Warnings from "./pages/Warnings";
import Vacations from "./pages/Vacations";
import Absences from "./pages/Absences";
import Meetings from "./pages/Meetings";
import MeetingDetail from "./pages/MeetingDetail";
import MeetingPublic from "./pages/MeetingPublic";
import MeetingMemorandum from "./pages/MeetingMemorandum";
import Auth from "./pages/Auth";
import Settings from "./pages/Settings";
import TimeClockReport from "./pages/TimeClockReport";
import VacationPublic from "./pages/VacationPublic";
import AttendanceDashboard from "./pages/AttendanceDashboard";
import EmployeePortal from "./pages/EmployeePortal";
import Suggestions from "./pages/Suggestions";
import Evaluations from "./pages/Evaluations";
import Trainings from "./pages/Trainings";
import Equipment from "./pages/Equipment";
import Vehicles from "./pages/Vehicles";
import MedicalExams from "./pages/MedicalExams";
import ResetPassword from "./pages/ResetPassword";
import OvertimeBank from "./pages/OvertimeBank";
import VehicleInspection from "./pages/VehicleInspection";
import Purchases from "./pages/Purchases";
import ServiceOrders from "./pages/ServiceOrders";
import BugReports from "./pages/BugReports";
import Mural from "./pages/Mural";
import SalaryAdvances from "./pages/SalaryAdvances";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/auth" element={<Auth />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/ponto" element={<TimeClock />} />
            <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/funcionarios" element={<ProtectedRoute><Employees /></ProtectedRoute>} />
            <Route path="/funcionarios/:id" element={<ProtectedRoute><EmployeeProfile /></ProtectedRoute>} />
            <Route path="/documentos" element={<ProtectedRoute><Documents /></ProtectedRoute>} />
            <Route path="/advertencias" element={<ProtectedRoute><Warnings /></ProtectedRoute>} />
            <Route path="/ferias" element={<ProtectedRoute><Vacations /></ProtectedRoute>} />
            <Route path="/faltas" element={<ProtectedRoute><Absences /></ProtectedRoute>} />
            <Route path="/reunioes" element={<ProtectedRoute><Meetings /></ProtectedRoute>} />
            <Route path="/reunioes/memorando" element={<ProtectedRoute><MeetingMemorandum /></ProtectedRoute>} />
            <Route path="/reunioes/:id" element={<ProtectedRoute><MeetingDetail /></ProtectedRoute>} />
            <Route path="/reuniao-publica/:id" element={<MeetingPublic />} />
            <Route path="/ferias-publica/:token" element={<VacationPublic />} />
            <Route path="/presenca" element={<AttendanceDashboard />} />
            <Route path="/portal" element={<EmployeePortal />} />
            <Route path="/sugestoes" element={<ProtectedRoute><Suggestions /></ProtectedRoute>} />
            <Route path="/avaliacoes" element={<ProtectedRoute><Evaluations /></ProtectedRoute>} />
            <Route path="/formacoes" element={<ProtectedRoute><Trainings /></ProtectedRoute>} />
            <Route path="/equipamentos" element={<ProtectedRoute><Equipment /></ProtectedRoute>} />
            <Route path="/veiculos" element={<ProtectedRoute><Vehicles /></ProtectedRoute>} />
            <Route path="/medicina-trabalho" element={<ProtectedRoute><MedicalExams /></ProtectedRoute>} />
            <Route path="/relatorios/ponto" element={<ProtectedRoute><TimeClockReport /></ProtectedRoute>} />
            <Route path="/banco-horas" element={<ProtectedRoute><OvertimeBank /></ProtectedRoute>} />
            <Route path="/inspecao-veiculo" element={<VehicleInspection />} />
            <Route path="/compras" element={<ProtectedRoute><Purchases /></ProtectedRoute>} />
            <Route path="/assistencias" element={<ProtectedRoute><ServiceOrders /></ProtectedRoute>} />
            <Route path="/bugs" element={<ProtectedRoute><BugReports /></ProtectedRoute>} />
            <Route path="/mural" element={<ProtectedRoute><Mural /></ProtectedRoute>} />
            <Route path="/adiantamentos" element={<ProtectedRoute><SalaryAdvances /></ProtectedRoute>} />
            <Route path="/configuracoes" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
