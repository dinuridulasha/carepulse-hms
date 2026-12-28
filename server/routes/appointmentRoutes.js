const express = require('express');
const router = express.Router();
const appointmentController = require('../controllers/appointmentController');
const { verifyToken, authorizeRoles, ROLES } = require('../middleware/authMiddleware');
const { auditLogger } = require('../middleware/auditLogger');

router.use(verifyToken, auditLogger('appointments'));

router.get(
  '/',
  authorizeRoles(ROLES.ADMIN, ROLES.DOCTOR, ROLES.NURSE, ROLES.RECEPTIONIST),
  appointmentController.getAllAppointments
);
router.get(
  '/next-queue',
  authorizeRoles(ROLES.ADMIN, ROLES.DOCTOR, ROLES.NURSE, ROLES.RECEPTIONIST),
  appointmentController.getNextQueueNumber
);
router.get(
  '/:id',
  authorizeRoles(ROLES.ADMIN, ROLES.DOCTOR, ROLES.NURSE, ROLES.RECEPTIONIST),
  appointmentController.getAppointmentById
);
router.post(
  '/',
  authorizeRoles(ROLES.ADMIN, ROLES.RECEPTIONIST, ROLES.DOCTOR),
  appointmentController.createAppointment
);
router.put(
  '/:id',
  authorizeRoles(ROLES.ADMIN, ROLES.RECEPTIONIST, ROLES.DOCTOR),
  appointmentController.updateAppointment
);
router.patch(
  '/:id/reschedule',
  authorizeRoles(ROLES.ADMIN, ROLES.RECEPTIONIST, ROLES.DOCTOR),
  appointmentController.rescheduleAppointment
);
router.patch(
  '/:id/status',
  authorizeRoles(ROLES.ADMIN, ROLES.RECEPTIONIST, ROLES.DOCTOR, ROLES.NURSE),
  appointmentController.updateAppointmentStatus
);
router.delete('/:id', authorizeRoles(ROLES.ADMIN, ROLES.RECEPTIONIST), appointmentController.deleteAppointment);

module.exports = router;
