const fs = require('fs');
const path = require('path');
const multer = require('multer');

const uploadDir = process.env.VERCEL
  ? '/tmp/uploads'
  : path.join(__dirname, '..', 'uploads');
const profileUploadDir = process.env.VERCEL
  ? '/tmp/uploads/profiles'
  : path.join(uploadDir, 'profiles');

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

ensureDir(uploadDir);
ensureDir(profileUploadDir);

function makeFilename(file) {
  const ext = path.extname(file.originalname).toLowerCase();
  const safeBase = path
    .basename(file.originalname, ext)
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 50);
  const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
  return `${safeBase}-${uniqueSuffix}${ext}`;
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    ensureDir(uploadDir);
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    cb(null, makeFilename(file));
  },
});

const profileStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    ensureDir(profileUploadDir);
    cb(null, profileUploadDir);
  },
  filename: (req, file, cb) => {
    cb(null, makeFilename(file));
  },
});

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'text/plain',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

const ALLOWED_PROFILE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB
  },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      const error = new Error('Unsupported file type. Allowed: PDF, JPG, PNG, WEBP, TXT, DOC, DOCX.');
      error.statusCode = 400;
      cb(error);
    }
  },
});

const profileUpload = multer({
  storage: profileStorage,
  limits: {
    fileSize: 2 * 1024 * 1024, // 2 MB
  },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_PROFILE_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      const error = new Error('Unsupported profile photo format. Allowed: JPG, PNG, WEBP.');
      error.statusCode = 400;
      cb(error);
    }
  },
});

module.exports = {
  upload,
  profileUpload,
  uploadDir,
  profileUploadDir,
};
