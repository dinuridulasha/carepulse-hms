const express = require('express');
const router = express.Router();
const patientController = require('../controllers/patientController');
const { verifyToken, authorizeRoles, ROLES } = require('../middleware/authMiddleware');
const { auditLogger } = require('../middleware/auditLogger');
const { upload } = require('../middleware/uploadMiddleware');

const ALL_CLINICAL_AND_FRONT = [
  ROLES.ADMIN,
  ROLES.DOCTOR,
  ROLES.NURSE,
  ROLES.RECEPTIONIST,
  ROLES.LAB,
  ROLES.PHARMACIST,
  ROLES.ACCOUNTANT,
];

router.use(verifyToken, auditLogger('patients'));

router.get('/', authorizeRoles(...ALL_CLINICAL_AND_FRONT), patientController.getAllPatients);
router.get('/:id', authorizeRoles(...ALL_CLINICAL_AND_FRONT), patientController.getPatientById);
router.get(
  '/:id/history',
  authorizeRoles(ROLES.ADMIN, ROLES.DOCTOR, ROLES.NURSE, ROLES.RECEPTIONIST, ROLES.LAB, ROLES.PHARMACIST),
  patientController.getPatientHistory
);

router.post(
  '/',
  authorizeRoles(ROLES.ADMIN, ROLES.RECEPTIONIST, ROLES.NURSE),
  patientController.createPatient
);
router.put(
  '/:id',
  authorizeRoles(ROLES.ADMIN, ROLES.RECEPTIONIST, ROLES.NURSE, ROLES.DOCTOR),
  patientController.updatePatient
);
router.delete('/:id', authorizeRoles(ROLES.ADMIN), patientController.deletePatient);

router.post(
  '/:id/admissions',
  authorizeRoles(ROLES.ADMIN, ROLES.DOCTOR, ROLES.NURSE, ROLES.RECEPTIONIST),
  patientController.admitPatient
);
router.patch(
  '/admissions/:admissionId/discharge',
  authorizeRoles(ROLES.ADMIN, ROLES.DOCTOR, ROLES.NURSE),
  patientController.dischargePatient
);

router.post(
  '/:id/documents',
  authorizeRoles(ROLES.ADMIN, ROLES.DOCTOR, ROLES.NURSE, ROLES.RECEPTIONIST, ROLES.LAB),
  upload.single('document'),
  patientController.uploadMedicalDocument
);

module.exports = router;
