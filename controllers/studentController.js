const mongoose = require('mongoose');
const Student = require('../models/Student');
const { validateStudentPayload } = require('../utils/studentValidation');

const SORT_FIELDS = ['createdAt', 'name', 'studentId', 'department'];
const LIST_QUERY_FIELDS = new Set([
  'search',
  'department',
  'course',
  'status',
  'year',
  'page',
  'limit',
  'sortBy',
  'sortOrder'
]);

function isValidId(id) {
  return mongoose.isValidObjectId(id);
}

function databaseUnavailable(res) {
  if (mongoose.connection.readyState === 1) return false;
  res.status(503).json({ message: 'Database is not connected. Check the MongoDB Atlas connection and restart the server.' });
  return true;
}

function handleError(res, error) {
  if (error.name === 'ValidationError') {
    return res.status(400).json({
      message: Object.values(error.errors).map((item) => item.message).join(', ')
    });
  }

  if (error.code === 11000) {
    const duplicateField = Object.keys(error.keyPattern || {})[0];
    const label = duplicateField === 'studentId' ? 'Student ID' : 'Email';
    return res.status(409).json({ message: `A student with that ${label.toLowerCase()} already exists.` });
  }

  if (error.name === 'CastError') {
    return res.status(400).json({ message: `Invalid value for ${error.path}.` });
  }

  console.error(error);
  return res.status(500).json({ message: 'An unexpected server error occurred.' });
}

function parsePositiveInteger(value, fallback) {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function getStudents(req, res) {
  try {
    const unknownQueryField = Object.keys(req.query).find((key) => !LIST_QUERY_FIELDS.has(key));
    if (unknownQueryField) {
      return res.status(400).json({ message: `Unsupported query parameter: ${unknownQueryField}.` });
    }

    const pageInput = parsePositiveInteger(req.query.page, 1);
    const limit = parsePositiveInteger(req.query.limit, 10);
    if (pageInput === null || limit === null || limit > 100) {
      return res.status(400).json({ message: 'Page must be positive and limit must be between 1 and 100.' });
    }
    if (req.query.sortBy !== undefined && !SORT_FIELDS.includes(req.query.sortBy)) {
      return res.status(400).json({ message: 'Unsupported sort field.' });
    }
    if (req.query.sortOrder !== undefined && !['asc', 'desc'].includes(req.query.sortOrder)) {
      return res.status(400).json({ message: 'Sort order must be asc or desc.' });
    }
    for (const field of ['search', 'department', 'course', 'status', 'year']) {
      if (req.query[field] !== undefined && typeof req.query[field] !== 'string') {
        return res.status(400).json({ message: `${field} must be a single string value.` });
      }
    }

    const page = pageInput;
    const sortBy = req.query.sortBy || 'createdAt';
    const sortOrder = req.query.sortOrder === 'asc' ? 1 : -1;
    const filters = {};

    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      if (req.query.search.trim().length > 100) {
        return res.status(400).json({ message: 'Search cannot exceed 100 characters.' });
      }
      const search = new RegExp(escapeRegex(req.query.search.trim()), 'i');
      filters.$or = [
        { studentId: search },
        { name: search },
        { email: search },
        { department: search },
        { course: search }
      ];
    }
    if (typeof req.query.department === 'string' && req.query.department.trim()) {
      if (req.query.department.trim().length > 80) {
        return res.status(400).json({ message: 'Department filter cannot exceed 80 characters.' });
      }
      filters.department = req.query.department.trim();
    }
    if (typeof req.query.course === 'string' && req.query.course.trim()) {
      if (req.query.course.trim().length > 100) {
        return res.status(400).json({ message: 'Course filter cannot exceed 100 characters.' });
      }
      filters.course = req.query.course.trim();
    }
    if (req.query.status && !['Active', 'On Leave', 'Graduated'].includes(req.query.status)) {
      return res.status(400).json({ message: 'Unsupported student status.' });
    }
    if (req.query.status) {
      filters.status = req.query.status;
    }
    if (req.query.year && !/^[1-8]$/.test(req.query.year)) {
      return res.status(400).json({ message: 'Year filter must be a number from 1 to 8.' });
    }
    if (req.query.year) {
      filters.year = Number(req.query.year);
    }

    if (databaseUnavailable(res)) return;

    const total = await Student.countDocuments(filters);
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const currentPage = Math.min(page, totalPages);
    const students = await Student.find(filters)
      .sort({ [sortBy]: sortOrder, _id: 1 })
      .skip((currentPage - 1) * limit)
      .limit(limit)
      .lean();

    return res.json({
      students,
      pagination: {
        page: currentPage,
        limit,
        total,
        totalPages
      }
    });
  } catch (error) {
    return handleError(res, error);
  }
}

async function getStudentStats(req, res) {
  if (databaseUnavailable(res)) return;

  try {
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const [
      totalStudents,
      activeStudents,
      newThisMonth,
      departments,
      recentStudents,
      departmentOptions,
      courseOptions
    ] = await Promise.all([
      Student.countDocuments(),
      Student.countDocuments({ status: 'Active' }),
      Student.countDocuments({ createdAt: { $gte: startOfMonth } }),
      Student.aggregate([
        { $match: { department: { $type: 'string', $ne: '' } } },
        { $group: { _id: '$department', count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } },
        { $limit: 6 }
      ]),
      Student.find()
        .sort({ createdAt: -1 })
        .limit(5)
        .select('studentId name email department course status createdAt')
        .lean(),
      Student.distinct('department'),
      Student.distinct('course')
    ]);

    return res.json({
      totalStudents,
      activeStudents,
      newThisMonth,
      departmentCount: departmentOptions.filter(Boolean).length,
      departments: departments.map(({ _id, count }) => ({ name: _id, count })),
      departmentOptions: departmentOptions.filter(Boolean).sort(),
      courseOptions: courseOptions.filter(Boolean).sort(),
      recentStudents
    });
  } catch (error) {
    return handleError(res, error);
  }
}

async function createStudent(req, res) {
  const { value, errors } = validateStudentPayload(req.body);
  if (Object.keys(errors).length) {
    return res.status(400).json({ message: 'Please correct the student details.', errors });
  }
  if (databaseUnavailable(res)) return;

  try {
    const student = await Student.create(value);
    return res.status(201).json(student);
  } catch (error) {
    return handleError(res, error);
  }
}

async function updateStudent(req, res) {
  if (!isValidId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid student ID.' });
  }

  const { value, errors } = validateStudentPayload(req.body, { partial: true });
  if (Object.keys(errors).length) {
    return res.status(400).json({ message: 'Please correct the student details.', errors });
  }
  if (databaseUnavailable(res)) return;

  try {
    const student = await Student.findByIdAndUpdate(req.params.id, value, {
      new: true,
      runValidators: true
    });

    if (!student) {
      return res.status(404).json({ message: 'Student not found.' });
    }

    return res.json(student);
  } catch (error) {
    return handleError(res, error);
  }
}

async function deleteStudent(req, res) {
  if (!isValidId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid student ID.' });
  }
  if (databaseUnavailable(res)) return;

  try {
    const student = await Student.findByIdAndDelete(req.params.id);

    if (!student) {
      return res.status(404).json({ message: 'Student not found.' });
    }

    return res.json({ message: 'Student deleted.' });
  } catch (error) {
    return handleError(res, error);
  }
}

module.exports = { getStudents, getStudentStats, createStudent, updateStudent, deleteStudent };
