const STUDENT_STATUSES = ['Active', 'On Leave', 'Graduated'];
const STUDENT_FIELDS = [
  'studentId',
  'name',
  'email',
  'phone',
  'department',
  'course',
  'year',
  'status'
];

function validateStudentPayload(payload, { partial = false } = {}) {
  const errors = {};
  const value = {};

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { value, errors: { form: 'Provide student details as a JSON object.' } };
  }

  for (const key of Object.keys(payload)) {
    if (!STUDENT_FIELDS.includes(key)) {
      errors[key] = 'This field is not allowed.';
    }
  }

  const stringFields = {
    studentId: { label: 'Student ID', max: 20 },
    name: { label: 'Name', max: 100 },
    email: { label: 'Email', max: 254 },
    phone: { label: 'Phone', max: 24 },
    department: { label: 'Department', max: 80 },
    course: { label: 'Course', max: 100 }
  };

  for (const [field, rules] of Object.entries(stringFields)) {
    if (partial && !Object.prototype.hasOwnProperty.call(payload, field)) continue;

    const raw = payload[field];
    if (typeof raw !== 'string' || !raw.trim()) {
      errors[field] = `${rules.label} is required.`;
      continue;
    }

    const normalized = raw.trim();
    if (normalized.length > rules.max) {
      errors[field] = `${rules.label} cannot exceed ${rules.max} characters.`;
      continue;
    }

    value[field] = field === 'email'
      ? normalized.toLowerCase()
      : field === 'studentId'
        ? normalized.toUpperCase()
        : normalized;
  }

  if (value.studentId && !/^[A-Z0-9-]+$/.test(value.studentId)) {
    errors.studentId = 'Use only letters, numbers, and hyphens for the student ID.';
  }

  if (value.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email)) {
    errors.email = 'Enter a valid email address.';
  }

  if (value.phone && !/^[+()0-9\s.-]{7,24}$/.test(value.phone)) {
    errors.phone = 'Enter a valid phone number.';
  }

  if (!partial || Object.prototype.hasOwnProperty.call(payload, 'year')) {
    const year = Number(payload.year);
    if (!Number.isInteger(year) || year < 1 || year > 8) {
      errors.year = 'Year of study must be a whole number from 1 to 8.';
    } else {
      value.year = year;
    }
  }

  if (!partial || Object.prototype.hasOwnProperty.call(payload, 'status')) {
    const status = payload.status === undefined ? 'Active' : payload.status;
    if (!STUDENT_STATUSES.includes(status)) {
      errors.status = `Status must be one of: ${STUDENT_STATUSES.join(', ')}.`;
    } else {
      value.status = status;
    }
  }

  if (partial && Object.keys(value).length === 0 && Object.keys(errors).length === 0) {
    errors.form = 'Provide at least one student field to update.';
  }

  return { value, errors };
}

module.exports = { STUDENT_STATUSES, STUDENT_FIELDS, validateStudentPayload };
