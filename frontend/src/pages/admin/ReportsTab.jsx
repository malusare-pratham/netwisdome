import React, { useEffect, useMemo, useState } from 'react';
import {
  FileDown, FileSpreadsheet, Filter, Search,
  DownloadCloud, Calendar
} from 'lucide-react';
import axios from 'axios';
import './ReportsTab.css';

const ReportsTab = () => {
  const [reportData, setReportData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFilter, setDateFilter] = useState('7');
  const [batchFilter, setBatchFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState('all');
  const toDisplayStatus = (value) => (value === 'Completed' ? 'Complete' : value || '-');

  useEffect(() => {
    const fetchReports = async () => {
      try {
        const [studentsRes, submissionsRes] = await Promise.allSettled([
          axios.get('http://localhost:5055/api/auth/students'),
          axios.get('http://localhost:5055/api/assignments/submissions/all')
        ]);

        const students =
          studentsRes.status === 'fulfilled'
            ? (
              Array.isArray(studentsRes.value?.data) ? studentsRes.value.data :
              Array.isArray(studentsRes.value?.data?.students) ? studentsRes.value.data.students :
              Array.isArray(studentsRes.value?.data?.users) ? studentsRes.value.data.users :
              Array.isArray(studentsRes.value?.data?.data) ? studentsRes.value.data.data :
              []
            )
            : [];
        const submissions =
          submissionsRes.status === 'fulfilled' && Array.isArray(submissionsRes.value?.data)
            ? submissionsRes.value.data
            : [];

        const normalizeName = (value) =>
          String(value || '')
            .trim()
            .replace(/\s+/g, ' ')
            .toLowerCase();

        const compactName = (value) =>
          normalizeName(value).replace(/\s+/g, '');

        const getStudentId = (value) => {
          if (!value) return '';
          if (typeof value === 'string') return value;
          if (typeof value === 'object') return String(value._id || value.id || value.$oid || '');
          return String(value);
        };

        const toKey = (name, batchName) =>
          `${normalizeName(name)}|${normalizeName(batchName)}`;

        const getValidDate = (...values) => {
          for (const value of values) {
            if (!value) continue;
            const parsed = new Date(value);
            if (!Number.isNaN(parsed.getTime())) return parsed;
          }
          return null;
        };

        const studentMap = new Map(students.map((s) => [String(s._id), s]));
        const studentByNameBatchMap = new Map(
          students.map((s) => [toKey(s.name, s.batchId?.batchName || ''), s])
        );
        const studentByNameMap = new Map(
          students.map((s) => [normalizeName(s.name), s])
        );
        const studentByCompactNameMap = new Map(
          students.map((s) => [compactName(s.name), s])
        );

        const rows = submissions.map((sub) => {
          const normalizedStudentId = getStudentId(sub.studentId);
          const fallbackStudent =
            studentByNameBatchMap.get(toKey(sub.studentName, sub.batchName)) ||
            studentByNameBatchMap.get(toKey(sub.studentName, '')) ||
            studentByNameMap.get(normalizeName(sub.studentName)) ||
            studentByCompactNameMap.get(compactName(sub.studentName));
          const student = studentMap.get(normalizedStudentId) || fallbackStudent;
          const assignmentTitle = sub.assignmentId?.title || 'Assignment';
          const assignmentStartDate = getValidDate(sub.assignmentId?.startDate);
          const assignmentDueDate = getValidDate(sub.assignmentId?.lastDate, sub.assignmentId?.dueDate);
          const totalMarks = Number(sub.assignmentId?.totalMarks) || 100;
          const scoreValue = Number(sub.score) || 0;
          const safeDate = getValidDate(
            sub.submittedAt,
            sub.submissionDate,
            sub.date,
            sub.createdAt,
            sub.updatedAt
          ) || new Date();
          const resolvedEmail =
            student?.email ||
            sub.studentEmail ||
            sub.userEmail ||
            sub.email ||
            '-';

          return {
            id: sub._id,
            studentId: normalizedStudentId,
            name: sub.studentName || student?.name || 'Student',
            email: resolvedEmail,
            batchName: sub.batchName || student?.batchId?.batchName || '-',
            assignment: assignmentTitle,
            type: (sub.assignmentId?.type || 'practical').toUpperCase(),
            startDateText: assignmentStartDate
              ? assignmentStartDate.toLocaleDateString('en-GB', { year: 'numeric', month: 'short', day: 'numeric' })
              : '-',
            dueDateText: assignmentDueDate
              ? assignmentDueDate.toLocaleDateString('en-GB', { year: 'numeric', month: 'short', day: 'numeric' })
              : '-',
            date: safeDate,
            dateText: safeDate.toLocaleDateString('en-GB', { year: 'numeric', month: 'short', day: 'numeric' }),
            scoreValue,
            totalMarks,
            scoreText: `${scoreValue}/${totalMarks}`,
            status: sub.status === 'graded' ? 'Completed' : 'Pending'
          };
        });

        setReportData(rows);
      } catch (error) {
        console.error('Error fetching reports:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchReports();
  }, []);

  const batchOptions = useMemo(() => {
    const unique = [
      ...new Set(
        reportData
          .map((row) => String(row.batchName || '').trim())
          .filter(Boolean)
      )
    ];
    return unique;
  }, [reportData]);

  const monthOptions = useMemo(() => {
    const unique = [
      ...new Set(
        reportData
          .map((row) => row.date?.toLocaleString('en-US', { month: 'long' }))
          .filter(Boolean)
      )
    ];
    return unique;
  }, [reportData]);

  const filteredSubmissions = useMemo(() => {
    const now = new Date();

    return reportData.filter((row) => {
      const query = searchTerm.trim().toLowerCase();
      const matchesSearch =
        !query ||
        row.name.toLowerCase().includes(query) ||
        row.assignment.toLowerCase().includes(query) ||
        row.batchName.toLowerCase().includes(query) ||
        row.email.toLowerCase().includes(query);

      if (!matchesSearch) return false;

      const matchesBatch = batchFilter === 'all' || row.batchName === batchFilter;
      if (!matchesBatch) return false;

      const rowMonth = row.date?.toLocaleString('en-US', { month: 'long' }) || '';
      const matchesMonth = monthFilter === 'all' || rowMonth === monthFilter;
      if (!matchesMonth) return false;

      if (dateFilter === 'all') return true;
      const days = Number(dateFilter);
      const cutoff = new Date(now);
      cutoff.setDate(now.getDate() - days);
      return row.date >= cutoff;
    });
  }, [reportData, searchTerm, dateFilter, batchFilter, monthFilter]);

  const filteredData = useMemo(() => {
    const grouped = new Map();
    const hasRealEmail = (value) => {
      const v = String(value ?? '').trim();
      return v !== '' && v !== '-';
    };

    filteredSubmissions.forEach((row) => {
      const studentKey = row.studentId
        ? String(row.studentId)
        : `${String(row.name || '').trim().toLowerCase()}|${String(row.batchName || '').trim().toLowerCase()}`;

      if (!grouped.has(studentKey)) {
        grouped.set(studentKey, {
          id: studentKey,
          studentId: row.studentId,
          name: row.name,
          email: row.email,
          batchName: row.batchName,
          latestDate: row.date,
          completedCount: 0,
          pendingCount: 0,
          totalScore: 0,
          totalMarks: 0,
          reports: []
        });
      }

      const student = grouped.get(studentKey);
      student.reports.push(row);
      student.latestDate = row.date > student.latestDate ? row.date : student.latestDate;
      student.totalScore += row.scoreValue;
      student.totalMarks += row.totalMarks;
      if (!hasRealEmail(student.email) && hasRealEmail(row.email)) {
        student.email = row.email;
      }

      if (row.status === 'Completed') {
        student.completedCount += 1;
      } else {
        student.pendingCount += 1;
      }
    });

    return Array.from(grouped.values())
      .map((student) => {
        const avgPercent = student.totalMarks > 0 ? (student.totalScore / student.totalMarks) * 100 : 0;
        const latestDateText = student.latestDate.toLocaleDateString('en-GB', {
          year: 'numeric',
          month: 'short',
          day: 'numeric'
        });

        return {
          ...student,
          reportCount: student.reports.length,
          avgPercent,
          avgScoreText: `${avgPercent.toFixed(1)}%`,
          latestDateText,
          status: student.pendingCount === 0 ? 'Completed' : 'Pending'
        };
      })
      .sort((a, b) => b.latestDate - a.latestDate);
  }, [filteredSubmissions]);

  const reportStats = useMemo(() => {
    const total = filteredData.length;
    const completed = filteredData.filter((student) => student.status === 'Completed').length;
    const pending = filteredData.filter((student) => student.status === 'Pending').length;
    const avgScore = total > 0
      ? (filteredData.reduce((sum, student) => sum + student.avgPercent, 0) / total).toFixed(1)
      : '0.0';

    return { total, completed, pending, avgScore };
  }, [filteredData]);

  const toCsv = (rows) => {
    const safeText = (v, fallback = '-') => {
      const text = String(v ?? '').trim();
      return text || fallback;
    };
    const header = ['Student Name', 'Email', 'Batch', 'Assignment', 'Type', 'Start Date', 'Due Date', 'Submission Date', 'Score', 'Status'];
    const body = rows.map((r) => [
      safeText(r.name, 'Student'),
      safeText(r.email, '-'),
      safeText(r.batchName, '-'),
      safeText(r.assignment, '-'),
      safeText(r.type, '-'),
      safeText(r.startDateText, '-'),
      safeText(r.dueDateText, '-'),
      safeText(r.dateText || (r.date ? new Date(r.date).toLocaleDateString('en-GB') : '-'), '-'),
      safeText(r.scoreText, '-'),
      safeText(toDisplayStatus(r.status), '-')
    ]);

    return [header, ...body]
      .map((line) => line.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
  };

  const downloadCsv = (rows, fileName) => {
    const blob = new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportExcel = () => {
    downloadCsv(filteredSubmissions, 'student_reports.csv');
  };

  const handleExportPdf = () => {
    const win = window.open('', '_blank');
    if (!win) return;
    const safeText = (v, fallback = '-') => {
      const text = String(v ?? '').trim();
      return text || fallback;
    };

    const tableRows = filteredSubmissions.map((row) => `
      <tr>
        <td>${safeText(row.name, 'Student')}</td>
        <td>${safeText(row.email)}</td>
        <td>${safeText(row.batchName)}</td>
        <td>${safeText(row.assignment)}</td>
        <td>${safeText(row.type)}</td>
        <td>${safeText(row.startDateText)}</td>
        <td>${safeText(row.dueDateText)}</td>
        <td>${safeText(row.dateText)}</td>
        <td>${safeText(row.scoreText)}</td>
        <td>${safeText(toDisplayStatus(row.status))}</td>
      </tr>
    `).join('');

    win.document.write(`
      <html>
        <head><title>Student Reports</title></head>
        <body>
          <h2>Student Performance Report</h2>
          <table border="1" cellspacing="0" cellpadding="6">
            <thead>
              <tr>
                <th>Student</th><th>Email</th><th>Batch</th><th>Assignment</th>
                <th>Type</th><th>Start Date</th><th>Due Date</th><th>Submission Date</th><th>Score</th><th>Status</th>
              </tr>
            </thead>
            <tbody>${tableRows}</tbody>
          </table>
        </body>
      </html>
    `);
    win.document.close();
    win.focus();
    win.print();
  };

  const handleOpenStudentReportsTab = (student) => {
    if (!student?.reports || student.reports.length === 0) return;
    const win = window.open('', '_blank');
    if (!win) return;

    const esc = (value) =>
      String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const rows = student.reports.map((r, index) => `
      <tr>
        <td>${index + 1}</td>
        <td>${esc(r.assignment || '-')}</td>
        <td>${esc(r.type || '-')}</td>
        <td>${esc(r.startDateText || '-')}</td>
        <td>${esc(r.dueDateText || '-')}</td>
        <td>${esc(r.dateText || '-')}</td>
        <td>${esc(r.scoreText || '-')}</td>
        <td>${esc(toDisplayStatus(r.status))}</td>
      </tr>
    `).join('');

    win.document.write(`
      <html>
        <head>
          <title>${esc(student.name || 'Student')} Reports</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 20px; color: #111827; }
            h2 { margin: 0 0 8px; }
            p { margin: 0 0 16px; color: #4b5563; }
            table { border-collapse: collapse; width: 100%; }
            th, td { border: 1px solid #e5e7eb; padding: 10px; text-align: left; font-size: 14px; }
            th { background: #f9fafb; }
          </style>
        </head>
        <body>
          <h2>${esc(student.name || 'Student')} - All Reports</h2>
          <p>Email: ${esc(student.email || '-')} | Batch: ${esc(student.batchName || '-')} | Total Reports: ${esc(student.reportCount || 0)}</p>
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Assignment</th>
                <th>Type</th>
                <th>Start Date</th>
                <th>Due Date</th>
                <th>Submission Date</th>
                <th>Score</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </body>
      </html>
    `);
    win.document.close();
  };

  const handleRowDownload = (row) => {
    if (!row.reports || row.reports.length === 0) return;
    const safeName = String(row.name || 'student').trim().replace(/\s+/g, '_');
    downloadCsv(row.reports, `${safeName}_all_reports.csv`);
  };

  return (
    <div className="reports-container fade-in">
      <div className="reports-header">
        <div className="header-text">
          <h2>Performance Reports</h2>
          <p>Analyze student performance and export data.</p>
        </div>
        <div className="export-actions">
          <button className="export-pill pdf" onClick={handleExportPdf} disabled={filteredData.length === 0}>
            <FileDown size={18} /> Export PDF
          </button>
          <button className="export-pill excel" onClick={handleExportExcel} disabled={filteredData.length === 0}>
            <FileSpreadsheet size={18} /> Export Excel
          </button>
        </div>
      </div>

      <div className="reports-stats-grid">
        <div className="report-stat-card">
          <span className="stat-title">Total Students</span>
          <span className="stat-value">{reportStats.total}</span>
        </div>
        <div className="report-stat-card completed">
          <span className="stat-title">Completed</span>
          <span className="stat-value">{reportStats.completed}</span>
        </div>
        <div className="report-stat-card pending">
          <span className="stat-title">Pending</span>
          <span className="stat-value">{reportStats.pending}</span>
        </div>
        <div className="report-stat-card avg">
          <span className="stat-title">Avg Score</span>
          <span className="stat-value">{reportStats.avgScore}</span>
        </div>
      </div>

      <div className="filter-card">
        <div className="search-bar">
          <Search size={18} />
          <input
            type="text"
            placeholder="Search by student, assignment, batch, email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="filter-controls">
          <div className="date-picker">
            <Calendar size={16} />
            <select value={dateFilter} onChange={(e) => setDateFilter(e.target.value)}>
              <option value="7">Last 7 Days</option>
              <option value="30">Last Month</option>
              <option value="all">All Time</option>
            </select>
          </div>
          <div className="date-picker month-picker">
            <Calendar size={16} />
            <select value={batchFilter} onChange={(e) => setBatchFilter(e.target.value)}>
              <option value="all">All Batches</option>
              {batchOptions.map((batch) => (
                <option key={batch} value={batch}>{batch}</option>
              ))}
            </select>
          </div>
          <div className="date-picker month-picker">
            <Calendar size={16} />
            <select value={monthFilter} onChange={(e) => setMonthFilter(e.target.value)}>
              <option value="all">All Months</option>
              {monthOptions.map((month) => (
                <option key={month} value={month}>{month}</option>
              ))}
            </select>
          </div>
          <button className="btn-filter"><Filter size={16} /> {filteredData.length} Students</button>
        </div>
      </div>

      <div className="table-card">
        <div className="table-scroll">
          <table className="custom-table">
            <colgroup>
              <col className="col-student" />
              <col className="col-assignment" />
              <col className="col-date" />
              <col className="col-score" />
              <col className="col-status" />
              <col className="col-report" />
            </colgroup>
            <thead>
              <tr>
                <th>Student Name</th>
                <th>Reports</th>
                <th>Latest Submission</th>
                <th>Avg Score</th>
                <th>Status</th>
                <th className="text-center">Report</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="6" className="table-empty">Loading reports...</td></tr>
              ) : filteredData.length === 0 ? (
                <tr><td colSpan="6" className="table-empty">No report data found.</td></tr>
              ) : (
                filteredData.map((student) => (
                  <tr key={student.id}>
                    <td>
                      <div className="student-info">
                        <div className="student-meta">
                          <span className="student-name">{student.name}</span>
                          <small>{student.email || '-'} • {student.batchName || '-'}</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="reports-cell">
                        <button
                          type="button"
                          className="tag-blue reports-link-btn"
                          onClick={() => handleOpenStudentReportsTab(student)}
                          title="Open all reports in new tab"
                        >
                          {student.reportCount} Reports
                        </button>
                        <div className="small-type">Complete {student.completedCount} • Pending {student.pendingCount}</div>
                      </div>
                    </td>
                    <td><span className="text-muted">{student.latestDateText}</span></td>
                    <td>
                      <div className="score-display">
                        <div className="progress-bg">
                          <div className="progress-fill" style={{ width: `${Math.min(100, student.avgPercent)}%` }}></div>
                        </div>
                        <span className="score-label">{student.avgScoreText}</span>
                      </div>
                    </td>
                    <td>
                      <span className={`status-badge ${student.status.toLowerCase()}`}>
                        {toDisplayStatus(student.status)}
                      </span>
                    </td>
                    <td className="text-center">
                      <button className="row-dl-btn" onClick={() => handleRowDownload(student)} title="Download all reports of this student">
                        <DownloadCloud size={16} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default ReportsTab;
