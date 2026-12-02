const test = require('node:test');
const assert = require('node:assert/strict');
const { app } = require('../server');
const Student = require('../models/Student');
const mongoose = require('mongoose');

let server;
let baseUrl;

test.before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (!server) return;
  await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  });
});

test('serves the dashboard with security headers', async () => {
  const response = await fetch(baseUrl);
  const html = await response.text();

  assert.equal(response.status, 200);
  assert.match(html, /Student directory/);
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('x-frame-options'), 'DENY');
  assert.match(response.headers.get('content-security-policy'), /frame-ancestors 'none'/);
});

test('rejects invalid filters before accessing the database', async () => {
  const response = await fetch(`${baseUrl}/api/students?status=Unknown`);
  const result = await response.json();

  assert.equal(response.status, 400);
  assert.match(result.message, /Unsupported student status/);
});

test('returns a JSON service-unavailable response when MongoDB is disconnected', async () => {
  const response = await fetch(`${baseUrl}/api/students/stats`);
  const result = await response.json();

  assert.equal(response.status, 503);
  assert.match(result.message, /Database is not connected/);
});

test('rejects mass-assignment and malformed student payloads', async () => {
  const invalidFields = await fetch(`${baseUrl}/api/students`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role: 'admin' })
  });
  const invalidFieldsBody = await invalidFields.json();
  assert.equal(invalidFields.status, 400);
  assert.equal(invalidFieldsBody.errors.role, 'This field is not allowed.');

  const malformedJson = await fetch(`${baseUrl}/api/students`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{"name":'
  });
  assert.equal(malformedJson.status, 400);
});

test('rejects malformed student IDs without querying MongoDB', async () => {
  const response = await fetch(`${baseUrl}/api/students/not-an-object-id`, {
    method: 'DELETE'
  });
  const result = await response.json();

  assert.equal(response.status, 400);
  assert.equal(result.message, 'Invalid student ID.');
});

test('creates, updates, and deletes student records through the API', async (context) => {
  const originalCreate = Student.create;
  const originalUpdate = Student.findByIdAndUpdate;
  const originalDelete = Student.findByIdAndDelete;
  const originalReadyState = mongoose.connection.readyState;
  const studentId = '674a0f1234567890abcdef12';

  context.after(() => {
    Student.create = originalCreate;
    Student.findByIdAndUpdate = originalUpdate;
    Student.findByIdAndDelete = originalDelete;
    mongoose.connection.readyState = originalReadyState;
  });

  mongoose.connection.readyState = 1;
  Student.create = async (value) => ({ _id: studentId, ...value });
  Student.findByIdAndUpdate = async (id, value, options) => {
    assert.equal(id, studentId);
    assert.equal(options.runValidators, true);
    return { _id: studentId, name: 'Alex Morgan', ...value };
  };
  Student.findByIdAndDelete = async (id) => id === studentId ? { _id: id } : null;

  const created = await fetch(`${baseUrl}/api/students`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      studentId: 'STU-2026-001',
      name: 'Alex Morgan',
      email: 'alex@example.edu',
      phone: '+1 555 123 4567',
      department: 'Engineering',
      course: 'Computer Science',
      year: 2
    })
  });
  const createdStudent = await created.json();
  assert.equal(created.status, 201);
  assert.equal(createdStudent.status, 'Active');

  const updated = await fetch(`${baseUrl}/api/students/${studentId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'On Leave' })
  });
  const updatedStudent = await updated.json();
  assert.equal(updated.status, 200);
  assert.equal(updatedStudent.status, 'On Leave');

  const deleted = await fetch(`${baseUrl}/api/students/${studentId}`, { method: 'DELETE' });
  assert.equal(deleted.status, 200);
  assert.equal((await deleted.json()).message, 'Student deleted.');
});
