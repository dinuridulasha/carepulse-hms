const express = require('express');
const router = express.Router();
const billingController = require('../controllers/billingController');
const { verifyToken, authorizeRoles, ROLES } = require('../middleware/authMiddleware');
const { auditLogger } = require('../middleware/auditLogger');

router.use(verifyToken, auditLogger('billing'));

router.get(
  '/',
  authorizeRoles(ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.RECEPTIONIST),
  billingController.getAllBills
);
router.get(
  '/calculate/:patientId',
  authorizeRoles(ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.RECEPTIONIST),
  billingController.calculatePatientCharges
);
router.get(
  '/:id',
  authorizeRoles(ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.RECEPTIONIST),
  billingController.getBillById
);
router.post(
  '/',
  authorizeRoles(ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.RECEPTIONIST),
  billingController.createBill
);
router.post(
  '/payments',
  authorizeRoles(ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.RECEPTIONIST),
  billingController.recordPayment
);
router.post(
  '/:id/payments',
  authorizeRoles(ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.RECEPTIONIST),
  billingController.recordPayment
);
router.delete('/:id', authorizeRoles(ROLES.ADMIN, ROLES.ACCOUNTANT), billingController.deleteBill);

module.exports = router;
