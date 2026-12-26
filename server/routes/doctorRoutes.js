const express = require('express');
const router = express.Router();
const doctorController = require('../controllers/doctorController');
const { verifyToken, authorizeRoles, ROLES } = require('../middleware/authMiddleware');
const { auditLogger } = require('../middleware/auditLogger');
const { profileUpload } = require('../middleware/uploadMiddleware');

router.use(verifyToken, auditLogger('doctors'));

// Department routes
router.get(
  '/departments',
  authorizeRoles(
    ROLES.ADMIN,
    ROLES.DOCTOR,
    ROLES.NURSE,
    ROLES.RECEPTIONIST,
    ROLES.LAB,
    ROLES.PHARMACIST,
    ROLES.ACCOUNTANT
  ),
  doctorController.getAllDepartments
);
router.post('/departments', authorizeRoles(ROLES.ADMIN), doctorController.createDepartment);
router.put('/departments/:deptId', authorizeRoles(ROLES.ADMIN), doctorController.updateDepartment);
router.delete('/departments/:deptId', authorizeRoles(ROLES.ADMIN), doctorController.deleteDepartment);

// Doctor & schedule routes
router.get(
  '/',
  authorizeRoles(ROLES.ADMIN, ROLES.DOCTOR, ROLES.NURSE, ROLES.RECEPTIONIST, ROLES.LAB),
  doctorController.getAllDoctors
);
router.get(
  '/:id',
  authorizeRoles(ROLES.ADMIN, ROLES.DOCTOR, ROLES.NURSE, ROLES.RECEPTIONIST),
  doctorController.getDoctorById
);
router.post('/', authorizeRoles(ROLES.ADMIN), profileUpload.single('profile_image'), doctorController.createDoctor);
router.put('/:id', authorizeRoles(ROLES.ADMIN), profileUpload.single('profile_image'), doctorController.updateDoctor);
router.put(
  '/:id/schedule',
  authorizeRoles(ROLES.ADMIN, ROLES.DOCTOR),
  doctorController.updateDoctorSchedule
);
router.delete('/:id', authorizeRoles(ROLES.ADMIN), doctorController.deleteDoctor);

module.exports = router;
