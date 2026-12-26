const { createHttpError } = require('./asyncHandler');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^(0\d{9}|\+94\d{9}|\+\d{8,15})$/;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function getTodayIso() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function assertRequired(value, label) {
  if (value === null || value === undefined || String(value).trim().length === 0) {
    throw createHttpError(400, `${label} is required.`);
  }
  return String(value).trim();
}

function assertValidEmail(value) {
  const trimmed = assertRequired(value, 'Email');
  if (!EMAIL_REGEX.test(trimmed)) {
    throw createHttpError(400, 'Please enter a valid email address.');
  }
  return trimmed;
}

function assertValidPhone(value, label = 'Phone number') {
  const trimmed = assertRequired(value, label);
  const normalized = trimmed.replace(/[\s()-]/g, '');
  if (!PHONE_REGEX.test(normalized)) {
    throw createHttpError(400, `${label} must be a valid 10-digit number (e.g., 0771234567) or +94 format.`);
  }
  return trimmed;
}

function assertPositiveNumber(value, label) {
  if (value === '' || value === null || value === undefined) {
    throw createHttpError(400, `${label} is required.`);
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    throw createHttpError(400, `${label} must be greater than 0.`);
  }
  return num;
}

function assertNonNegativeNumber(value, label) {
  if (value === '' || value === null || value === undefined) {
    throw createHttpError(400, `${label} is required.`);
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    throw createHttpError(400, `${label} must be 0 or greater.`);
  }
  return num;
}

function assertPositiveInt(value, label) {
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    throw createHttpError(400, `${label} must be a positive whole number.`);
  }
  return num;
}

function assertValidDate(value, label) {
  const str = assertRequired(value, label).slice(0, 10);
  if (!ISO_DATE_REGEX.test(str) || Number.isNaN(Date.parse(str))) {
    throw createHttpError(400, `${label} must be a valid YYYY-MM-DD date.`);
  }
  return str;
}

function assertPastOrTodayDate(value, label) {
  const str = assertValidDate(value, label);
  if (str > getTodayIso()) {
    throw createHttpError(400, `${label} cannot be in the future.`);
  }
  return str;
}

function assertTodayOrFutureDate(value, label) {
  const str = assertValidDate(value, label);
  if (str < getTodayIso()) {
    throw createHttpError(400, `${label} cannot be in the past.`);
  }
  return str;
}

function assertFutureDate(value, label) {
  const str = assertValidDate(value, label);
  if (str <= getTodayIso()) {
    throw createHttpError(400, `${label} must be a future date.`);
  }
  return str;
}

function assertEnum(value, allowed, label) {
  if (!allowed.includes(value)) {
    throw createHttpError(400, `Invalid ${label}. Allowed values: ${allowed.join(', ')}.`);
  }
  return value;
}

module.exports = {
  assertRequired,
  assertValidEmail,
  assertValidPhone,
  assertPositiveNumber,
  assertNonNegativeNumber,
  assertPositiveInt,
  assertValidDate,
  assertPastOrTodayDate,
  assertTodayOrFutureDate,
  assertFutureDate,
  assertEnum,
};
