const express = require('express');
const router = express.Router();
const emrController = require('../controllers/emrController');
const { verifyToken, authorizeRoles, ROLES } = require('../middleware/authMiddleware');
const { auditLogger } = require('../middleware/auditLogger');

router.use(verifyToken, auditLogger('emr'));

router.get(
  '/',
  authorizeRoles(ROLES.ADMIN, ROLES.DOCTOR, ROLES.NURSE, ROLES.PHARMACIST),
  emrController.getAllRecords
);
router.get(
  '/patient/:patientId',
  authorizeRoles(ROLES.ADMIN, ROLES.DOCTOR, ROLES.NURSE, ROLES.PHARMACIST, ROLES.LAB),
  emrController.getRecordsByPatient
);
router.get(
  '/:id',
  authorizeRoles(ROLES.ADMIN, ROLES.DOCTOR, ROLES.NURSE, ROLES.PHARMACIST),
  emrController.getRecordById
);
router.post(
  '/',
  authorizeRoles(ROLES.ADMIN, ROLES.DOCTOR, ROLES.NURSE),
  emrController.createMedicalRecord
);
router.put(
  '/:id',
  authorizeRoles(ROLES.ADMIN, ROLES.DOCTOR, ROLES.NURSE),
  emrController.updateMedicalRecord
);
router.delete('/:id', authorizeRoles(ROLES.ADMIN, ROLES.DOCTOR), emrController.deleteMedicalRecord);

module.exports = router;
