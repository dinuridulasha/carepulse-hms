const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const { verifyToken, authorizeRoles, ROLES } = require('../middleware/authMiddleware');

const ALL_ROLES = Object.values(ROLES);

router.use(verifyToken);

router.get('/dashboard', authorizeRoles(...ALL_ROLES), reportController.getDashboardSummary);
router.get(
  '/patients',
  authorizeRoles(ROLES.ADMIN, ROLES.DOCTOR, ROLES.NURSE, ROLES.RECEPTIONIST),
  reportController.getPatientReport
);
router.get(
  '/appointments',
  authorizeRoles(ROLES.ADMIN, ROLES.DOCTOR, ROLES.RECEPTIONIST),
  reportController.getAppointmentReport
);
router.get(
  '/revenue',
  authorizeRoles(ROLES.ADMIN, ROLES.ACCOUNTANT),
  reportController.getRevenueReport
);
router.get(
  '/pharmacy',
  authorizeRoles(ROLES.ADMIN, ROLES.PHARMACIST, ROLES.ACCOUNTANT),
  reportController.getPharmacyReport
);
router.get(
  '/lab',
  authorizeRoles(ROLES.ADMIN, ROLES.LAB, ROLES.DOCTOR, ROLES.ACCOUNTANT),
  reportController.getLabReport
);
router.get(
  '/staff',
  authorizeRoles(ROLES.ADMIN, ROLES.ACCOUNTANT),
  reportController.getStaffReport
);
router.get('/audit-logs', authorizeRoles(ROLES.ADMIN), reportController.getAuditLogs);

module.exports = router;
