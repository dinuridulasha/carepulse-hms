const express = require('express');
const router = express.Router();
const staffController = require('../controllers/staffController');
const { verifyToken, authorizeRoles, ROLES } = require('../middleware/authMiddleware');
const { auditLogger } = require('../middleware/auditLogger');
const { profileUpload } = require('../middleware/uploadMiddleware');

router.use(verifyToken, auditLogger('staff'));

router.get('/roles', authorizeRoles(ROLES.ADMIN), staffController.getAllRoles);

router.get(
  '/attendance',
  authorizeRoles(ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.NURSE),
  staffController.getAttendance
);
router.post(
  '/attendance',
  authorizeRoles(ROLES.ADMIN, ROLES.NURSE),
  staffController.recordAttendance
);

router.get(
  '/',
  authorizeRoles(ROLES.ADMIN, ROLES.ACCOUNTANT),
  staffController.getAllStaff
);
router.get(
  '/:id',
  authorizeRoles(ROLES.ADMIN, ROLES.ACCOUNTANT),
  staffController.getStaffById
);
router.post('/', authorizeRoles(ROLES.ADMIN), profileUpload.single('profile_image'), staffController.createStaff);
router.put('/:id', authorizeRoles(ROLES.ADMIN), profileUpload.single('profile_image'), staffController.updateStaff);
router.delete('/:id', authorizeRoles(ROLES.ADMIN), staffController.deleteStaff);

module.exports = router;
