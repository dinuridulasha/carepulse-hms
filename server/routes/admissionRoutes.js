const express = require('express');
const router = express.Router();
const admissionController = require('../controllers/admissionController');
const { verifyToken, authorizeRoles, ROLES } = require('../middleware/authMiddleware');
const { auditLogger } = require('../middleware/auditLogger');

const ADMISSION_ROLES = [ROLES.ADMIN, ROLES.DOCTOR, ROLES.NURSE, ROLES.RECEPTIONIST];

router.use(verifyToken, auditLogger('admissions'));

router.get('/', authorizeRoles(...ADMISSION_ROLES), admissionController.getAllAdmissions);
router.post('/', authorizeRoles(...ADMISSION_ROLES), admissionController.createAdmission);
router.patch(
  '/:id/discharge',
  authorizeRoles(...ADMISSION_ROLES),
  admissionController.dischargeAdmission
);

module.exports = router;
