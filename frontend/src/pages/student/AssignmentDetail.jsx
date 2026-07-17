import React, { useState, useEffect } from 'react';
import axios from 'axios'; 
import { 
  FileText, Info, AlertCircle, Send, Code2, 
  ChevronLeft, CheckCircle2, Clock, BookOpen, Target
} from 'lucide-react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import './AssignmentDetail.css';
import { getStoredUserInfo } from "../../utils/userInfo";

const AssignmentDetail = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const location = useLocation();

  const [activeQuestion, setActiveQuestion] = useState(null);
  const [submission, setSubmission] = useState('');
  const [loading, setLoading] = useState(true);
  const [studentBatchName, setStudentBatchName] = useState('');

  useEffect(() => {
    const fetchDetail = async () => {
      try {
        const userInfo = getStoredUserInfo();
        const bName = userInfo?.batchId?.batchName || userInfo?.batchName || '';
        setStudentBatchName(bName);

        const res = await axios.get(`http://localhost:5055/api/assignments/all`);
        const found = res.data.find(item => item._id === id);
        if (found) {
          setActiveQuestion(found);
        }
      } catch (err) {
        console.error("Error fetching detail:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchDetail();
  }, [id]);

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/student/dashboard');
    }
  };

  const handleSubmit = async () => {
    if (!submission.trim()) {
      alert("Please enter your solution before submitting.");
      return;
    }
    try {
      const userInfo = getStoredUserInfo();
      if (!userInfo) {
        alert("You must be logged in to submit.");
        navigate('/login');
        return;
      }

      const submissionData = {
        assignmentId: id,
        studentId: userInfo._id,
        studentName: userInfo.name,
        batchName: userInfo.batchId?.batchName || userInfo.batchName || activeQuestion?.batchId?.batchName || '',
        practicalAnswer: submission,
        status: 'pending'
      };
      await axios.post('http://localhost:5055/api/assignments/submit', submissionData);
      navigate(`/student/assignment/result/${id}`);
    } catch (error) {
      console.error("Submission failed:", error);
      alert("Error submitting assignment.");
    }
  };

  if (loading) return (
    <div className="loading-screen">
      <div className="spinner"></div>
      <p>Fetching Assignment Details...</p>
    </div>
  );
  
  if (!activeQuestion) return <div className="error-screen"><h3>Assignment Not Found!</h3></div>;

  const batchDisplayName =
    activeQuestion.batchId?.batchName ||
    activeQuestion.batchName ||
    studentBatchName ||
    "General Batch";

  return (
    <div className="assignment-page-wrapper">
      <header className="premium-nav">
        <div className="nav-left">
          <button className="back-circle-btn" onClick={handleBack} title="Go Back">
            <ChevronLeft size={22} />
          </button>
          <div className="title-block">
            <div className="badge-row">
              <span className="type-badge">PRACTICAL</span>
              <span className="batch-badge">{batchDisplayName}</span>
            </div>
            <h1>{activeQuestion.title}</h1>
          </div>
        </div>
        
        <div className="nav-right">
          <div className="status-pill animated-pulse">
            <div className="pulse-dot"></div>
            <Clock size={16} /> 
            <span>Active Submission</span>
          </div>
        </div>
      </header>

      <main className="assignment-content">
        <div className="details-sidebar">
          {/* Problem Statement Card */}
          <section className="info-card">
            <div className="ad-card-header">
              <div className="ad-icon-box purple">
                <BookOpen size={20} />
              </div>
              <h3>Problem Statement</h3>
            </div>
            <div className="problem-content">
              {activeQuestion.questionText || activeQuestion.description || "No description provided."}
            </div>
          </section>

          {/* Quick Info Grid */}
          <section className="info-card">
            <div className="ad-card-header">
              <div className="ad-icon-box orange">
                <Target size={20} />
              </div>
              <h3>Guidelines</h3>
            </div>
            <div className="guidelines-list">
              <div className="guide-item">
                <CheckCircle2 size={16} className="text-green" />
                <span><strong>Total Marks:</strong> {activeQuestion.totalMarks || 0}</span>
              </div>
              <div className="guide-item">
                <CheckCircle2 size={16} className="text-green" />
                <span><strong>Deadline:</strong> {new Date(activeQuestion.lastDate).toLocaleDateString()}</span>
              </div>
              <div className="guide-item">
                <CheckCircle2 size={16} className="text-green" />
                <span><strong>Format:</strong> Source Code / Logic</span>
              </div>
            </div>
          </section>

          {/* Grading Rubric Card */}
          <section className="info-card highlight-border">
            <div className="ad-card-header">
              <div className="ad-icon-box red">
                <AlertCircle size={20} />
              </div>
              <h3>Instructions</h3>
            </div>
            <div className="rubric-box">
              {activeQuestion.rubric || "Submit your solution following standard coding practices for full marks."}
            </div>
          </section>
        </div>

        <div className="editor-workspace">
          <div className="editor-container">
            <div className="editor-header">
              <div className="header-left">
                <Code2 size={20} className="text-orange" />
                <h3>Solution Workspace</h3>
              </div>
              <div className="header-right">
                <span className="lang-indicator">JS / HTML / CSS / TEXT</span>
              </div>
            </div>
            
            <textarea 
              className="code-editor-area"
              placeholder="// Type or paste your solution here...&#10;// Make sure to explain your logic if required."
              value={submission}
              onChange={(e) => setSubmission(e.target.value)}
            />
            
            <div className="editor-footer">
              <p className="footer-note">Ensure your code is complete before submitting.</p>
              <button className="submit-action-btn" onClick={handleSubmit}>
                <span>Submit Assignment</span>
                <Send size={18} />
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default AssignmentDetail;

