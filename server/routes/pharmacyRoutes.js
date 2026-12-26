const express = require('express');
const router = express.Router();
const pharmacyController = require('../controllers/pharmacyController');
const { verifyToken, authorizeRoles, ROLES } = require('../middleware/authMiddleware');
const { auditLogger } = require('../middleware/auditLogger');

router.use(verifyToken, auditLogger('pharmacy'));

router.get(
  '/inventory',
  authorizeRoles(ROLES.ADMIN, ROLES.PHARMACIST, ROLES.DOCTOR, ROLES.NURSE),
  pharmacyController.getInventory
);
router.get(
  '/alerts',
  authorizeRoles(ROLES.ADMIN, ROLES.PHARMACIST),
  pharmacyController.getAlerts
);
router.post(
  '/inventory',
  authorizeRoles(ROLES.ADMIN, ROLES.PHARMACIST),
  pharmacyController.addMedicine
);
router.put(
  '/inventory/:id',
  authorizeRoles(ROLES.ADMIN, ROLES.PHARMACIST),
  pharmacyController.updateMedicine
);
router.delete(
  '/inventory/:id',
  authorizeRoles(ROLES.ADMIN, ROLES.PHARMACIST),
  pharmacyController.deleteMedicine
);

router.get(
  '/sales',
  authorizeRoles(ROLES.ADMIN, ROLES.PHARMACIST, ROLES.ACCOUNTANT),
  pharmacyController.getSales
);
router.post(
  '/sales',
  authorizeRoles(ROLES.ADMIN, ROLES.PHARMACIST),
  pharmacyController.recordSale
);

module.exports = router;
