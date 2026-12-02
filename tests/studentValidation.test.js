const test = require('node:test');
const assert = require('node:assert/strict');
const { validateStudentPayload } = require('../utils/studentValidation');

const validStudent = {
  studentId: ' stu-2026-001 ',
  name: ' Alex Morgan ',
  email: 'ALEX@example.edu',
  phone: '+1 (555) 123-4567',
  department: 'Engineering',
  course: 'Computer Science',
  year: '2'
};

test('normalizes and validates a complete student record', () => {
  const { value, errors } = validateStudentPayload(validStudent);

  assert.deepEqual(errors, {});
  assert.deepEqual(value, {
    studentId: 'STU-2026-001',
    name: 'Alex Morgan',
    email: 'alex@example.edu',
    phone: '+1 (555) 123-4567',
    department: 'Engineering',
    course: 'Computer Science',
    year: 2,
    status: 'Active'
  });
});

test('rejects invalid fields and mass-assignment keys', () => {
  const { errors } = validateStudentPayload({
    ...validStudent,
    email: 'not-an-email',
    year: 9,
    role: 'admin'
  });

  assert.match(errors.email, /valid email/);
  assert.match(errors.year, /from 1 to 8/);
  assert.match(errors.role, /not allowed/);
});

test('validates partial updates and rejects an empty update', () => {
  const partial = validateStudentPayload({ status: 'On Leave' }, { partial: true });
  assert.deepEqual(partial.errors, {});
  assert.deepEqual(partial.value, { status: 'On Leave' });

  const empty = validateStudentPayload({}, { partial: true });
  assert.match(empty.errors.form, /at least one/);
});

test('rejects malformed or missing required student data', () => {
  const malformed = validateStudentPayload(null);
  assert.match(malformed.errors.form, /JSON object/);

  const missing = validateStudentPayload({});
  assert.ok(missing.errors.studentId);
  assert.ok(missing.errors.email);
  assert.ok(missing.errors.year);
});
