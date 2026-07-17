const Assignment = require('../models/Assignment');
const User = require('../models/User');
const Batch = require('../models/Batch');
const { sendAssignmentPublishedEmails } = require('../utils/mailer');

const formatDisplayDate = (value) => {
  if (!value) return 'N/A';
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return 'N/A';
  return dt.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
};

// Create New Assignment (MCQ or Practical)
const createAssignment = async (req, res) => {
  try {
    const {
      title,
      batchId,
      batchIds,
      type,
      startDate,
      lastDate,
      questions,
      description,
      rubric,
      totalDuration,
      totalMarks
    } = req.body;

    const normalizedBatchIds = Array.isArray(batchIds) ? batchIds.filter(Boolean) : [];
    const singleBatchId = batchId || normalizedBatchIds[0];
    const isAllBatches =
      normalizedBatchIds.some((id) => String(id).toUpperCase() === 'ALL') ||
      String(singleBatchId || '').toUpperCase() === 'ALL';
    const normalizedAssignment = {
      title,
      type,
      startDate,
      lastDate,
      totalDuration: type === 'mcq' ? Number(totalDuration) || 0 : 0,
      totalMarks: Number(totalMarks) || 0,
      questions: type === 'mcq' ? questions : [],
      description: type === 'practical' ? description : '',
      rubric: type === 'practical' ? rubric : ''
    };

    let savedAssignments = [];
    let batchIdList = [singleBatchId];
    let batchIdStrings = [String(singleBatchId)];

    if (isAllBatches) {
      const allBatches = await Batch.find().select('_id').lean();
      batchIdList = allBatches.map((b) => b._id);
      batchIdStrings = batchIdList.map((id) => String(id));

      if (batchIdStrings.length === 0) {
        return res.status(400).json({ message: 'No batches found to assign.' });
      }

      const payloads = batchIdStrings.map((id) => ({
        ...normalizedAssignment,
        batchId: id
      }));

      savedAssignments = await Assignment.insertMany(payloads);
    } else {
      if (normalizedBatchIds.length > 0) {
        batchIdStrings = normalizedBatchIds.map((id) => String(id));
        batchIdList = batchIdStrings;
      }
      if (batchIdStrings.length > 1) {
        const payloads = batchIdStrings.map((id) => ({
          ...normalizedAssignment,
          batchId: id
        }));
        savedAssignments = await Assignment.insertMany(payloads);
      } else {
        const newAssignment = new Assignment({
          ...normalizedAssignment,
          batchId: batchIdStrings[0]
        });
        savedAssignments = [await newAssignment.save()];
      }
    }

    const students = await User.find({
      role: 'student',
      batchId: { $in: batchIdList },
      email: { $exists: true, $ne: '' }
    }).select('name email');

    const assignmentMeta = {
      title: savedAssignments[0]?.title,
      type: savedAssignments[0]?.type,
      startDate: savedAssignments[0]?.startDate,
      lastDate: savedAssignments[0]?.lastDate,
      totalMarks: savedAssignments[0]?.totalMarks
    };

    const emailReport = await sendAssignmentPublishedEmails(students, assignmentMeta);

    const successMessage =
      `${isAllBatches ? 'Assignments' : 'Assignment'} published successfully. ` +
      `Email sent to ${emailReport.sent}/${emailReport.totalRecipients} students.`;

    res.status(201).json({
      message: successMessage,
      data: isAllBatches ? savedAssignments : savedAssignments[0],
      emailReport,
      assignmentSummary: {
        title: savedAssignments[0]?.title,
        startDate: formatDisplayDate(savedAssignments[0]?.startDate),
        lastDate: formatDisplayDate(savedAssignments[0]?.lastDate),
        totalMarks: savedAssignments[0]?.totalMarks
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Error creating assignment', error: error.message });
  }
};

// Get All Assignments
const getAssignments = async (req, res) => {
  try {
    const assignments = await Assignment.find().sort({ createdAt: -1 });
    res.status(200).json(assignments);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching assignments', error: error.message });
  }
};

// Delete Assignment
const deleteAssignment = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await Assignment.findByIdAndDelete(id);

    if (!deleted) {
      return res.status(404).json({ message: 'Assignment not found' });
    }

    res.status(200).json({ message: 'Assignment deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting assignment', error: error.message });
  }
};

module.exports = { createAssignment, getAssignments, deleteAssignment };
