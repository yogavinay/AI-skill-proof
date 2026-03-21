import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from './AuthContext';
import { createAssignment, getAssignments, getScores, toggleAssignment, generateJoinCode } from './firebase';
import { Plus, Eye, EyeOff, Activity, Trophy, Users, ClipboardList, ChevronDown, ChevronUp, AlertTriangle, CheckCircle, XCircle, Copy, Check, Hash, X, Upload as UploadIcon, FileText } from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';

export default function AssignmentsPanel() {
  const { user } = useAuth();
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const [scores, setScores] = useState({});
  const [loadingScores, setLoadingScores] = useState({});
  const [copiedCode, setCopiedCode] = useState(null);

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [questionCount, setQuestionCount] = useState(3);
  const [technologies, setTechnologies] = useState([]);
  const [techInput, setTechInput] = useState('');
  const [resumeFile, setResumeFile] = useState(null);
  const [isParsing, setIsParsing] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    loadAssignments();
  }, []);

  const loadAssignments = async () => {
    setLoading(true);
    try {
      const data = await getAssignments();
      // Only show assignments created by the logged-in user
      setAssignments(data.filter(a => a.createdBy === user.uid));
    } catch (e) {
      console.error('Failed to load assignments:', e);
    }
    setLoading(false);
  };

  const handleTechKeyDown = (e) => {
    if ((e.key === 'Enter' || e.key === ',') && techInput.trim()) {
      e.preventDefault();
      const tag = techInput.trim().replace(/,$/,'');
      if (tag && !technologies.includes(tag)) {
        setTechnologies(prev => [...prev, tag]);
      }
      setTechInput('');
    }
  };

  const removeTech = (tag) => {
    setTechnologies(prev => prev.filter(t => t !== tag));
  };

  const handleResumeUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    if (file.type !== 'application/pdf') {
      alert('Please upload a PDF file.');
      return;
    }
    setResumeFile(file);
    setIsParsing(true);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      let fullText = '';
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        fullText += textContent.items.map(item => item.str).join(' ') + ' ';
      }
      const extractedText = fullText.trim();
      if (!extractedText || extractedText.length < 10) {
        alert('Could not extract text from this PDF.');
        setResumeFile(null);
      } else {
        // Extract tech keywords from resume text
        const commonTechs = [
          'JavaScript','TypeScript','Python','Java','C++','C#','Go','Rust','Ruby','PHP','Swift','Kotlin',
          'React','Angular','Vue','Next.js','Node.js','Express','Django','Flask','Spring','Laravel',
          'HTML','CSS','Tailwind','Bootstrap','SASS','LESS',
          'SQL','MySQL','PostgreSQL','MongoDB','Firebase','Redis','DynamoDB',
          'AWS','Azure','GCP','Docker','Kubernetes','Git','CI/CD',
          'REST','GraphQL','gRPC','WebSocket',
          'DSA','Data Structures','Algorithms','OOP','Design Patterns','System Design',
          'Machine Learning','Deep Learning','AI','NLP','Computer Vision',
          'TensorFlow','PyTorch','Pandas','NumPy','Scikit-learn'
        ];
        const found = commonTechs.filter(t =>
          extractedText.toLowerCase().includes(t.toLowerCase())
        );
        if (found.length > 0) {
          setTechnologies(prev => {
            const merged = [...prev];
            found.forEach(t => { if (!merged.includes(t)) merged.push(t); });
            return merged;
          });
        }
      }
    } catch (error) {
      console.error('Error parsing PDF:', error);
      alert('Failed to read the PDF file.');
      setResumeFile(null);
    }
    setIsParsing(false);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    setCreating(true);

    // Auto-add any leftover text in the tech input field
    let finalTechnologies = [...technologies];
    if (techInput.trim()) {
      const leftover = techInput.trim().replace(/,$/,'');
      if (leftover && !finalTechnologies.includes(leftover)) {
        finalTechnologies.push(leftover);
        setTechnologies(finalTechnologies);
        setTechInput('');
      }
    }

    try {
      // Wrap in a timeout to prevent infinite hang
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Request timed out after 15 seconds')), 15000)
      );

      const createPromise = (async () => {
        const joinCode = await generateJoinCode();
        await createAssignment({
          title: title.trim(),
          description: description.trim(),
          technologies: finalTechnologies,
          questionCount,
          joinCode,
          createdBy: user.uid,
          createdByName: user.displayName || user.email
        });
      })();

      await Promise.race([createPromise, timeoutPromise]);

      setTitle('');
      setDescription('');
      setTechnologies([]);
      setTechInput('');
      setQuestionCount(3);
      setResumeFile(null);
      setShowForm(false);
      await loadAssignments();
    } catch (err) {
      console.error('Failed to create assignment:', err);
      const isRules =
        err?.code === 'permission-denied' ||
        (typeof err?.message === 'string' && err.message.includes('insufficient permissions'));
      const hint = isRules
        ? '\n\nFirestore security rules are blocking this. Open Firebase Console → your project → Firestore Database → Rules, paste in the contents of firestore.rules from this repo, click Publish. Use the same project as VITE_FIREBASE_PROJECT_ID in .env.'
        : '';
      alert('Failed to create assignment: ' + (err.message || 'Unknown error. Check console.') + hint);
    }
    setCreating(false);
  };

  const handleToggle = async (id, currentActive) => {
    try {
      await toggleAssignment(id, !currentActive);
      setAssignments(prev => prev.map(a => a.id === id ? { ...a, active: !currentActive } : a));
    } catch (e) {
      console.error('Failed to toggle assignment:', e);
    }
  };

  const loadScoresForAssignment = async (assignmentId) => {
    if (scores[assignmentId]) return;
    setLoadingScores(prev => ({ ...prev, [assignmentId]: true }));
    try {
      const data = await getScores(assignmentId);
      setScores(prev => ({ ...prev, [assignmentId]: data }));
    } catch (e) {
      console.error('Failed to load scores:', e);
    }
    setLoadingScores(prev => ({ ...prev, [assignmentId]: false }));
  };

  const toggleExpand = (id) => {
    if (expandedId === id) {
      setExpandedId(null);
    } else {
      setExpandedId(id);
      loadScoresForAssignment(id);
    }
  };

  const copyCode = (code) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  return (
    <div className="flex-1 py-8 animate-fadeIn max-w-4xl mx-auto w-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-sm font-bold tracking-[0.3em] text-[#00e5ff] mb-1 uppercase">Assessment Creator</h2>
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white" style={{ fontFamily: "'Syne', sans-serif" }}>
            Create Assessment
          </h1>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="px-5 py-3 bg-gradient-to-r from-[#39ff14] to-[#32cd32] text-gray-900 rounded-xl font-bold text-sm uppercase tracking-wider flex items-center shadow-lg shadow-[#39ff14]/20 hover:shadow-[#39ff14]/40 transition-all"
        >
          <Plus size={18} className="mr-2" />
          New Assignment
        </button>
      </div>

      {/* Create Form */}
      {showForm && (
        <div className="mb-8 bg-white dark:bg-white/[0.03] border border-gray-200 dark:border-white/10 rounded-2xl p-6 shadow-sm dark:shadow-none animate-fadeIn">
          <h3 className="text-lg font-bold mb-4 text-gray-900 dark:text-white flex items-center">
            <ClipboardList size={20} className="mr-2 text-[#39ff14]" />
            Create Assignment
          </h3>
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-widest text-gray-500 dark:text-gray-400 mb-2">
                Title *
              </label>
              <input
                type="text"
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="e.g. JavaScript Fundamentals Test"
                className="w-full px-4 py-3 bg-white dark:bg-white/5 border border-gray-300 dark:border-white/10 rounded-xl text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-600 focus:outline-none focus:border-[#39ff14] focus:ring-1 focus:ring-[#39ff14]/30 transition-all font-mono"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-widest text-gray-500 dark:text-gray-400 mb-2">
                Description
              </label>
              <textarea
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="Brief description of this assignment..."
                rows={3}
                className="w-full px-4 py-3 bg-white dark:bg-white/5 border border-gray-300 dark:border-white/10 rounded-xl text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-600 focus:outline-none focus:border-[#00e5ff] focus:ring-1 focus:ring-[#00e5ff]/30 transition-all font-mono resize-none"
              />
            </div>

            {/* Number of Questions */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-widest text-gray-500 dark:text-gray-400 mb-2">
                Number of Questions
              </label>
              <div className="flex flex-wrap gap-2">
                {[3, 6, 9, 12, 15].map(n => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setQuestionCount(n)}
                    className={`px-5 py-2.5 rounded-lg text-sm font-bold transition-all border ${
                      questionCount === n
                        ? 'bg-[#00e5ff]/10 text-[#00e5ff] border-[#00e5ff]/30 shadow-[0_0_10px_rgba(0,229,255,0.15)]'
                        : 'bg-white dark:bg-white/5 text-gray-500 dark:text-gray-400 border-gray-300 dark:border-white/10 hover:border-[#00e5ff]/30'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-1.5 tracking-wider">
                Questions are split equally across Programming, Problem Solving, and Debugging
              </p>
            </div>

            {/* Technologies Input */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-widest text-gray-500 dark:text-gray-400 mb-2">
                Technologies
              </label>
              {/* Tag Pills */}
              {technologies.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-2">
                  {technologies.map(tag => (
                    <span key={tag} className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-bold bg-[#39ff14]/10 text-[#39ff14] border border-[#39ff14]/30">
                      {tag}
                      <button type="button" onClick={() => removeTech(tag)} className="ml-1.5 hover:text-red-400 transition-colors">
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <input
                type="text"
                value={techInput}
                onChange={e => setTechInput(e.target.value)}
                onKeyDown={handleTechKeyDown}
                placeholder="Type a technology and press Enter (e.g. Java, DSA, Python)"
                className="w-full px-4 py-3 bg-white dark:bg-white/5 border border-gray-300 dark:border-white/10 rounded-xl text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-600 focus:outline-none focus:border-[#39ff14] focus:ring-1 focus:ring-[#39ff14]/30 transition-all font-mono"
              />
              <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-1.5 tracking-wider">
                Separate with Enter or comma • Or upload a resume below to auto-detect
              </p>
            </div>

            {/* Resume Upload Alternative */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-widest text-gray-500 dark:text-gray-400 mb-2">
                Or Upload Resume to Auto-Detect Technologies
              </label>
              <div
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-4 cursor-pointer transition-all duration-300 flex items-center justify-center
                  ${resumeFile
                    ? 'border-[#00e5ff] bg-[#00e5ff]/5 dark:bg-[#00e5ff]/10'
                    : 'border-gray-300 dark:border-white/20 hover:border-[#00e5ff] hover:bg-gray-50 dark:hover:bg-white/5'
                  }`}
              >
                <input
                  type="file"
                  accept=".pdf"
                  className="hidden"
                  ref={fileInputRef}
                  onChange={handleResumeUpload}
                />
                {isParsing ? (
                  <div className="flex items-center">
                    <Activity className="animate-spin text-[#00e5ff] mr-2" size={18} />
                    <span className="text-xs font-bold tracking-widest text-[#00e5ff] uppercase">Reading resume...</span>
                  </div>
                ) : resumeFile ? (
                  <div className="flex items-center">
                    <FileText className="text-[#00e5ff] mr-2" size={18} />
                    <span className="text-xs font-bold text-[#39ff14] tracking-widest uppercase">Resume Loaded — Technologies Extracted</span>
                  </div>
                ) : (
                  <div className="flex items-center text-gray-500 dark:text-gray-400">
                    <UploadIcon className="mr-2" size={18} />
                    <span className="text-xs font-bold uppercase tracking-widest">Upload Resume (PDF)</span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex gap-3">
              <button
                type="submit"
                disabled={creating}
                className="px-6 py-3 bg-gradient-to-r from-[#39ff14] to-[#32cd32] text-gray-900 rounded-xl font-bold text-sm uppercase tracking-wider shadow-lg shadow-[#39ff14]/20 hover:shadow-[#39ff14]/40 transition-all disabled:opacity-50 flex items-center"
              >
                {creating ? <><Activity className="animate-spin mr-2" size={16} /> Creating...</> : <><Plus size={16} className="mr-2" /> Create</>}
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-6 py-3 bg-gray-200 dark:bg-white/10 text-gray-700 dark:text-gray-300 rounded-xl font-bold text-sm uppercase tracking-wider hover:bg-gray-300 dark:hover:bg-white/20 transition-all"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-8">
        <div className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl p-5 text-center">
          <ClipboardList className="mx-auto mb-2 text-[#00e5ff]" size={24} />
          <div className="text-2xl font-bold text-gray-900 dark:text-white tabular-nums">{assignments.length}</div>
          <div className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider font-bold mt-1">Assignments</div>
        </div>
        <div className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl p-5 text-center">
          <CheckCircle className="mx-auto mb-2 text-[#39ff14]" size={24} />
          <div className="text-2xl font-bold text-gray-900 dark:text-white tabular-nums">{assignments.filter(a => a.active).length}</div>
          <div className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider font-bold mt-1">Active</div>
        </div>
        <div className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl p-5 text-center sm:col-span-1 col-span-2">
          <XCircle className="mx-auto mb-2 text-red-400" size={24} />
          <div className="text-2xl font-bold text-gray-900 dark:text-white tabular-nums">{assignments.filter(a => !a.active).length}</div>
          <div className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider font-bold mt-1">Inactive</div>
        </div>
      </div>

      {/* Assignment List */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20">
          <div className="w-10 h-10 border-4 border-[#00e5ff] border-t-transparent rounded-full animate-spin mb-4"></div>
          <p className="text-gray-400 text-sm tracking-widest uppercase">Loading assignments...</p>
        </div>
      ) : assignments.length === 0 ? (
        <div className="text-center py-20 bg-white dark:bg-white/[0.02] border border-gray-200 dark:border-white/10 rounded-2xl">
          <ClipboardList size={48} className="mx-auto text-gray-300 dark:text-gray-600 mb-4" />
          <p className="text-gray-500 dark:text-gray-400 text-lg font-bold">No assignments yet</p>
          <p className="text-gray-400 dark:text-gray-500 text-sm mt-1">Create your first assignment above</p>
        </div>
      ) : (
        <div className="space-y-4">
          {assignments.map(a => (
            <div key={a.id} className="bg-white dark:bg-white/[0.03] border border-gray-200 dark:border-white/10 rounded-2xl overflow-hidden transition-all">
              {/* Assignment Header */}
              <div className="p-5">
                <div className="flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-1 flex-wrap">
                      <h3 className="text-lg font-bold text-gray-900 dark:text-white truncate">{a.title}</h3>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        a.active
                          ? 'bg-[#39ff14]/10 text-[#39ff14] border border-[#39ff14]/30'
                          : 'bg-red-500/10 text-red-400 border border-red-500/30'
                      }`}>
                        {a.active ? 'Active' : 'Inactive'}
                      </span>
                      {a.questionCount && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#00e5ff]/10 text-[#00e5ff] border border-[#00e5ff]/30 flex items-center">
                          <Hash size={10} className="mr-0.5" />{a.questionCount} Q's
                        </span>
                      )}
                    </div>
                    {a.description && (
                      <p className="text-sm text-gray-500 dark:text-gray-400 truncate">{a.description}</p>
                    )}
                    {/* Technologies pills on card */}
                    {a.technologies && a.technologies.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {a.technologies.map(t => (
                          <span key={t} className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#39ff14]/10 text-[#39ff14] border border-[#39ff14]/20">
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                    <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-1 tracking-wider">
                      Created by {a.createdByName || 'Unknown'} • {a.createdAt?.toDate?.()?.toLocaleDateString() || 'Just now'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 ml-4">
                    <button
                      onClick={() => handleToggle(a.id, a.active)}
                      className={`p-2.5 rounded-lg border transition-all ${
                        a.active
                          ? 'bg-red-500/10 border-red-500/30 text-red-400 hover:bg-red-500/20'
                          : 'bg-[#39ff14]/10 border-[#39ff14]/30 text-[#39ff14] hover:bg-[#39ff14]/20'
                      }`}
                      title={a.active ? 'Deactivate' : 'Activate'}
                    >
                      {a.active ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                    <button
                      onClick={() => toggleExpand(a.id)}
                      className="p-2.5 rounded-lg border border-gray-200 dark:border-white/10 text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/10 transition-all"
                      title="View results"
                    >
                      {expandedId === a.id ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </button>
                  </div>
                </div>

                {/* Join Code Display */}
                {a.joinCode && (
                  <div className="mt-3 flex items-center gap-3">
                    <div className="inline-flex items-center px-4 py-2 bg-gradient-to-r from-[#00e5ff]/5 to-[#39ff14]/5 border border-[#00e5ff]/20 rounded-xl">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-gray-500 dark:text-gray-400 mr-3">Join Code</span>
                      <span className="text-xl font-bold tracking-[0.3em] text-[#00e5ff] font-mono">{a.joinCode}</span>
                    </div>
                    <button
                      onClick={() => copyCode(a.joinCode)}
                      className={`p-2 rounded-lg border transition-all ${
                        copiedCode === a.joinCode
                          ? 'bg-[#39ff14]/10 border-[#39ff14]/30 text-[#39ff14]'
                          : 'border-gray-200 dark:border-white/10 text-gray-400 hover:text-[#00e5ff] hover:border-[#00e5ff]/30'
                      }`}
                      title="Copy code"
                    >
                      {copiedCode === a.joinCode ? <Check size={16} /> : <Copy size={16} />}
                    </button>
                  </div>
                )}
              </div>

              {/* Expanded Results */}
              {expandedId === a.id && (
                <div className="border-t border-gray-200 dark:border-white/10 p-5 bg-gray-50 dark:bg-white/[0.02]">
                  <h4 className="text-sm font-bold uppercase tracking-widest text-[#00e5ff] mb-4 flex items-center">
                    <Trophy size={16} className="mr-2" /> Participant Results
                  </h4>

                  {loadingScores[a.id] ? (
                    <div className="flex items-center justify-center py-8">
                      <Activity className="animate-spin text-[#00e5ff]" size={20} />
                      <span className="ml-2 text-sm text-gray-400">Loading results...</span>
                    </div>
                  ) : !scores[a.id] || scores[a.id].length === 0 ? (
                    <div className="text-center py-8">
                      <Users size={32} className="mx-auto text-gray-300 dark:text-gray-600 mb-2" />
                      <p className="text-sm text-gray-400">No submissions yet</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-400 text-xs tracking-wider uppercase">
                            <th className="p-3">Rank</th>
                            <th className="p-3">Name</th>
                            <th className="p-3">Score</th>
                            <th className="p-3">Badge</th>
                            <th className="p-3">Violations</th>
                            <th className="p-3">Date</th>
                          </tr>
                        </thead>
                        <tbody className="text-sm">
                          {scores[a.id].map((s, i) => (
                            <tr key={s.id} className="border-b border-gray-100 dark:border-white/5 hover:bg-gray-100 dark:hover:bg-white/[0.03] transition-colors">
                              <td className="p-3">
                                <span className={`inline-flex w-7 h-7 items-center justify-center rounded-full text-xs font-bold ${
                                  i === 0 ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30' :
                                  i === 1 ? 'bg-gray-300/20 text-gray-400 border border-gray-400/30' :
                                  i === 2 ? 'bg-orange-500/20 text-orange-400 border border-orange-500/30' :
                                  'bg-gray-100 dark:bg-white/5 text-gray-400 border border-gray-200 dark:border-white/10'
                                }`}>
                                  {i + 1}
                                </span>
                              </td>
                              <td className="p-3 font-bold text-gray-900 dark:text-white">{s.userName}</td>
                              <td className="p-3">
                                <span className="text-[#39ff14] font-bold tabular-nums">{s.overallScore}</span>
                              </td>
                              <td className="p-3">
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                  s.badge === 'Expert' ? 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/30' :
                                  s.badge === 'Proficient' ? 'bg-[#00e5ff]/10 text-[#00e5ff] border border-[#00e5ff]/30' :
                                  s.badge === 'Competent' ? 'bg-[#39ff14]/10 text-[#39ff14] border border-[#39ff14]/30' :
                                  'bg-gray-100 dark:bg-white/5 text-gray-400 border border-gray-200 dark:border-white/10'
                                }`}>
                                  {s.badge}
                                </span>
                              </td>
                              <td className="p-3">
                                {s.violations > 0 ? (
                                  <span className="text-red-400 flex items-center"><AlertTriangle size={12} className="mr-1" />{s.violations}</span>
                                ) : (
                                  <span className="text-gray-400">0</span>
                                )}
                              </td>
                              <td className="p-3 text-gray-400 text-xs">{s.completedAt?.toDate?.()?.toLocaleDateString() || '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
