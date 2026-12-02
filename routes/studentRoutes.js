const express = require('express');
const {
  getStudents,
  getStudentStats,
  createStudent,
  updateStudent,
  deleteStudent
} = require('../controllers/studentController');

const router = express.Router();

router.get('/stats', getStudentStats);
router.route('/').get(getStudents).post(createStudent);
router.route('/:id').put(updateStudent).delete(deleteStudent);

module.exports = router;
