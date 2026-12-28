import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import AppLayout from './components/AppLayout';
import ProtectedRoute from './components/ProtectedRoute';
import { ALL_ROLES, ROLES } from './utils/roles';

import LandingPage from './pages/LandingPage';
import SignUpPage from './pages/SignUpPage';
import LoginPage from './modules/auth/LoginPage';
import DashboardPage from './modules/dashboard/DashboardPage';
import PatientList from './modules/patients/PatientList';
import DoctorList from './modules/doctors/DoctorList';
import AppointmentCalendar from './modules/appointments/AppointmentCalendar';
import AdmissionsPage from './modules/admissions/AdmissionsPage';
import EmrRecordPage from './modules/emr/EmrRecordPage';
import LabTestList from './modules/laboratory/LabTestList';
import PharmacyInventory from './modules/pharmacy/PharmacyInventory';
import BillingPage from './modules/billing/BillingPage';
import StaffManagement from './modules/staff/StaffManagement';
import ReportsAnalytics from './modules/reports/ReportsAnalytics';

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignUpPage />} />

        <Route
          element={
            <ProtectedRoute allowedRoles={ALL_ROLES}>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route
            path="/patients"
            element={
              <ProtectedRoute
                allowedRoles={[ROLES.ADMIN, ROLES.DOCTOR, ROLES.NURSE, ROLES.RECEPTIONIST]}
              >
                <PatientList />
              </ProtectedRoute>
            }
          />
          <Route
            path="/doctors"
            element={
              <ProtectedRoute
                allowedRoles={[ROLES.ADMIN, ROLES.DOCTOR, ROLES.NURSE, ROLES.RECEPTIONIST]}
              >
                <DoctorList />
              </ProtectedRoute>
            }
          />
          <Route
            path="/appointments"
            element={
              <ProtectedRoute
                allowedRoles={[ROLES.ADMIN, ROLES.DOCTOR, ROLES.NURSE, ROLES.RECEPTIONIST]}
              >
                <AppointmentCalendar />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admissions"
            element={
              <ProtectedRoute
                allowedRoles={[ROLES.ADMIN, ROLES.DOCTOR, ROLES.NURSE, ROLES.RECEPTIONIST]}
              >
                <AdmissionsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/emr"
            element={
              <ProtectedRoute
                allowedRoles={[ROLES.ADMIN, ROLES.DOCTOR, ROLES.NURSE, ROLES.PHARMACIST]}
              >
                <EmrRecordPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/laboratory"
            element={
              <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.DOCTOR, ROLES.NURSE, ROLES.LAB]}>
                <LabTestList />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pharmacy"
            element={
              <ProtectedRoute
                allowedRoles={[ROLES.ADMIN, ROLES.PHARMACIST, ROLES.DOCTOR, ROLES.NURSE]}
              >
                <PharmacyInventory />
              </ProtectedRoute>
            }
          />
          <Route
            path="/billing"
            element={
              <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.RECEPTIONIST]}>
                <BillingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/staff"
            element={
              <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.ACCOUNTANT]}>
                <StaffManagement />
              </ProtectedRoute>
            }
          />
          <Route
            path="/reports"
            element={
              <ProtectedRoute
                allowedRoles={[
                  ROLES.ADMIN,
                  ROLES.ACCOUNTANT,
                  ROLES.DOCTOR,
                  ROLES.PHARMACIST,
                  ROLES.LAB,
                ]}
              >
                <ReportsAnalytics />
              </ProtectedRoute>
            }
          />
        </Route>

        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </AuthProvider>
  );
}
