const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^(0\d{9}|\+94\d{9}|\+\d{8,15})$/;

export function isRequired(value, message = 'This field is required') {
  if (value === null || value === undefined) return message;
  if (String(value).trim().length === 0) return message;
  return '';
}

export function isValidEmail(value, message = 'Please enter a valid email address') {
  const trimmed = String(value || '').trim();
  if (!trimmed) return 'This field is required';
  return EMAIL_REGEX.test(trimmed) ? '' : message;
}

export function isValidPhone(
  value,
  message = 'Enter a valid 10-digit phone number (e.g., 0771234567)'
) {
  const raw = String(value || '').trim();
  if (!raw) return 'This field is required';
  const normalized = raw.replace(/[\s()-]/g, '');
  return PHONE_REGEX.test(normalized) ? '' : message;
}

export function isPositiveNumber(value, message = 'Value must be greater than 0') {
  if (value === '' || value === null || value === undefined) return 'This field is required';
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return message;
  return '';
}

export function isNonNegativeNumber(value, message = 'Value must be 0 or greater') {
  if (value === '' || value === null || value === undefined) return 'This field is required';
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return message;
  return '';
}

export function isMinLength(value, min = 6, message) {
  const str = String(value || '');
  if (!str.trim()) return 'This field is required';
  if (str.length < min) return message || `Must be at least ${min} characters`;
  return '';
}

function getTodayIso() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isPastOrTodayDate(value, message = 'Date cannot be in the future') {
  const str = String(value || '').trim();
  if (!str) return 'This field is required';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return 'Please enter a valid date';
  return str <= getTodayIso() ? '' : message;
}

export function isTodayOrFutureDate(value, message = 'Date cannot be in the past') {
  const str = String(value || '').trim();
  if (!str) return 'This field is required';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return 'Please enter a valid date';
  return str >= getTodayIso() ? '' : message;
}

export function isFutureDate(value, message = 'Expiry date must be a valid future date') {
  const str = String(value || '').trim();
  if (!str) return 'This field is required';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return 'Please enter a valid date';
  return str > getTodayIso() ? '' : message;
}

export function validateFields(rules) {
  const errors = {};
  for (const [field, errorMessage] of Object.entries(rules)) {
    if (errorMessage) {
      errors[field] = errorMessage;
    }
  }
  return {
    errors,
    isValid: Object.keys(errors).length === 0,
  };
}
