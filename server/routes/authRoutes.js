const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { verifyToken } = require('../middleware/authMiddleware');
const { auditLogger } = require('../middleware/auditLogger');

router.use(auditLogger('auth'));

router.post('/login', authController.login);
router.get('/demo-accounts', authController.getDemoAccounts);
router.post('/register-patient', authController.registerPatient);
router.post('/forgot-password', authController.forgotPassword);
router.post('/logout', verifyToken, authController.logout);
router.post('/change-password', verifyToken, authController.changePassword);
router.put('/change-password', verifyToken, authController.changePassword);
router.get('/me', verifyToken, authController.getProfile);
router.get('/profile', verifyToken, authController.getProfile);
router.put('/profile', verifyToken, authController.updateProfile);

module.exports = router;
