const express = require('express');
const router = express.Router();
const labController = require('../controllers/labController');
const { verifyToken, authorizeRoles, ROLES } = require('../middleware/authMiddleware');
const { auditLogger } = require('../middleware/auditLogger');

router.use(verifyToken, auditLogger('laboratory'));

router.get(
  '/',
  authorizeRoles(ROLES.ADMIN, ROLES.DOCTOR, ROLES.NURSE, ROLES.LAB, ROLES.RECEPTIONIST),
  labController.getAllLabTests
);
router.get(
  '/:id',
  authorizeRoles(ROLES.ADMIN, ROLES.DOCTOR, ROLES.NURSE, ROLES.LAB),
  labController.getLabTestById
);
router.post(
  '/',
  authorizeRoles(ROLES.ADMIN, ROLES.DOCTOR, ROLES.LAB),
  labController.requestLabTest
);
router.patch(
  '/:id/sample',
  authorizeRoles(ROLES.ADMIN, ROLES.LAB, ROLES.NURSE),
  labController.collectSample
);
router.patch(
  '/:id/result',
  authorizeRoles(ROLES.ADMIN, ROLES.LAB),
  labController.submitLabResult
);
router.put('/:id', authorizeRoles(ROLES.ADMIN, ROLES.LAB), labController.updateLabTest);
router.delete('/:id', authorizeRoles(ROLES.ADMIN), labController.deleteLabTest);

module.exports = router;
