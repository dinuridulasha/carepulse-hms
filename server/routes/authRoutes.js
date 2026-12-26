const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { verifyToken } = require('../middleware/authMiddleware');
const { auditLogger } = require('../middleware/auditLogger');

router.use(auditLogger('auth'));

router.post('/login', authController.login);
router.post('/register-patient', authController.registerPatient);
router.post('/forgot-password', authController.forgotPassword);
router.post('/logout', verifyToken, authController.logout);
router.post('/change-password', verifyToken, authController.changePassword);
router.put('/change-password', verifyToken, authController.changePassword);
router.get('/profile', verifyToken, authController.getProfile);

module.exports = router;
