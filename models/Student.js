const mongoose = require('mongoose');

const studentSchema = new mongoose.Schema(
  {
    studentId: {
      type: String,
      required: [true, 'Student ID is required'],
      trim: true,
      uppercase: true,
      maxlength: [20, 'Student ID cannot exceed 20 characters'],
      match: [/^[A-Z0-9-]+$/, 'Student ID may contain only letters, numbers, and hyphens']
    },
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: [100, 'Name cannot exceed 100 characters']
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      trim: true,
      lowercase: true,
      unique: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Enter a valid email address']
    },
    phone: {
      type: String,
      required: [true, 'Phone is required'],
      trim: true,
      maxlength: [24, 'Phone cannot exceed 24 characters'],
      match: [/^[+()0-9\s.-]{7,24}$/, 'Enter a valid phone number']
    },
    department: {
      type: String,
      required: [true, 'Department is required'],
      trim: true,
      maxlength: [80, 'Department cannot exceed 80 characters']
    },
    course: {
      type: String,
      required: [true, 'Course is required'],
      trim: true,
      maxlength: [100, 'Course cannot exceed 100 characters']
    },
    year: {
      type: Number,
      required: [true, 'Year of study is required'],
      min: [1, 'Year of study must be at least 1'],
      max: [8, 'Year of study cannot exceed 8']
    },
    status: {
      type: String,
      enum: ['Active', 'On Leave', 'Graduated'],
      default: 'Active',
      required: true
    }
  },
  { timestamps: true }
);

studentSchema.index({ studentId: 1 }, { unique: true });
studentSchema.index({ createdAt: -1 });
studentSchema.index({ department: 1, status: 1 });
studentSchema.index({ name: 1 });

module.exports = mongoose.model('Student', studentSchema);
