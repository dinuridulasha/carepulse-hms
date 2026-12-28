import {
  BarChart3,
  BedDouble,
  Calendar,
  FileText,
  FlaskConical,
  LayoutDashboard,
  Pill,
  Receipt,
  Stethoscope,
  UserCog,
  Users,
} from 'lucide-react';

export const ROLES = Object.freeze({
  ADMIN: 'Administrator',
  DOCTOR: 'Doctor',
  NURSE: 'Nurse',
  RECEPTIONIST: 'Receptionist',
  LAB: 'Laboratory Staff',
  PHARMACIST: 'Pharmacist',
  ACCOUNTANT: 'Accountant',
});

export const ALL_ROLES = Object.values(ROLES);

export const NAV_ITEMS = [
  {
    path: '/dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    roles: ALL_ROLES,
  },
  {
    path: '/patients',
    label: 'Patients',
    icon: Users,
    roles: [ROLES.ADMIN, ROLES.DOCTOR, ROLES.NURSE, ROLES.RECEPTIONIST],
  },
  {
    path: '/doctors',
    label: 'Doctors',
    icon: Stethoscope,
    roles: [ROLES.ADMIN, ROLES.DOCTOR, ROLES.NURSE, ROLES.RECEPTIONIST],
  },
  {
    path: '/appointments',
    label: 'Appointments',
    icon: Calendar,
    roles: [ROLES.ADMIN, ROLES.DOCTOR, ROLES.NURSE, ROLES.RECEPTIONIST],
  },
  {
    path: '/admissions',
    label: 'Admissions',
    icon: BedDouble,
    roles: [ROLES.ADMIN, ROLES.DOCTOR, ROLES.NURSE, ROLES.RECEPTIONIST],
  },
  {
    path: '/emr',
    label: 'Medical Records (EMR)',
    icon: FileText,
    roles: [ROLES.ADMIN, ROLES.DOCTOR, ROLES.NURSE, ROLES.PHARMACIST],
  },
  {
    path: '/laboratory',
    label: 'Laboratory',
    icon: FlaskConical,
    roles: [ROLES.ADMIN, ROLES.DOCTOR, ROLES.NURSE, ROLES.LAB],
  },
  {
    path: '/pharmacy',
    label: 'Pharmacy',
    icon: Pill,
    roles: [ROLES.ADMIN, ROLES.PHARMACIST, ROLES.DOCTOR, ROLES.NURSE],
  },
  {
    path: '/billing',
    label: 'Billing & Payments',
    icon: Receipt,
    roles: [ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.RECEPTIONIST],
  },
  {
    path: '/staff',
    label: 'Staff & HR',
    icon: UserCog,
    roles: [ROLES.ADMIN, ROLES.ACCOUNTANT],
  },
  {
    path: '/reports',
    label: 'Reports & Audit',
    icon: BarChart3,
    roles: [ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.DOCTOR, ROLES.PHARMACIST, ROLES.LAB],
  },
];

export function canAccessRoute(roleName, allowedRoles) {
  if (!roleName) return false;
  if (!allowedRoles || allowedRoles.length === 0) return true;
  return allowedRoles.includes(roleName);
}
