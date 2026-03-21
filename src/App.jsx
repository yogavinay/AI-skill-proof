import React, { useState, useEffect, useRef, useCallback, memo } from 'react';
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer, Cell, Pie, PieChart } from 'recharts';
import { Code, CheckCircle, XCircle, Brain, Download, RotateCcw, ChevronRight, Activity, Terminal, AlertTriangle, Play, Check, Sun, Moon, Upload as UploadIcon, FileText, Shield, Eye, EyeOff, LogOut, Trophy, ClipboardList, Home, KeyRound } from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import ProctorMonitor from './ProctorMonitor';
import LoginPage from './LoginPage';
import AssignmentsPanel from './AssignmentsPanel';
import Leaderboard from './Leaderboard';
import { useAuth } from './AuthContext';
import { signOutUser, saveScore, getAssignments, getAssignmentByCode } from './firebase';
import './App.css';

// Set up worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

const FALLBACK_CHALLENGES = [
  {
    id: 1, category: 'Programming', title: 'Reverse a String',
    description: 'Write a function that reverses a given string.',
    technology: 'JavaScript', difficulty: 'Easy',
    type: 'code', initialCode: 'function reverseString(str) {\n  // Your code here\n}'
  },
  {
    id: 2, category: 'Problem Solving', title: 'Array Output',
    description: 'What will [1,2,3].map(x => x * 2) return?',
    technology: 'JavaScript', difficulty: 'Easy',
    type: 'mcq', options: ['[2,4,6]', '[1,2,3]', '[1,4,9]', 'undefined'], correctAnswer: '[2,4,6]'
  },
  {
    id: 3, category: 'Debugging', title: 'Fix the Loop',
    description: 'This function should return numbers 1 to 5. Find and fix the bug.',
    technology: 'JavaScript', difficulty: 'Easy',
    type: 'code', initialCode: 'function getNumbers() {\n  let result = [];\n  for (let i = 1; i < 5; i++) {\n    result.push(i);\n  }\n  return result;\n}'
  }
];

function calculateSkillScore(challenges) {
  if (!challenges || challenges.length === 0) return 0;
  const correctnessScore = (challenges.filter(c => c.correct).length / challenges.length) * 100;
  const avgTime = challenges.reduce((sum, c) => sum + c.timeSeconds, 0) / challenges.length;
  const timeScore = Math.max(0, 100 - (avgTime / 60) * 50);
  const avgAttempts = challenges.reduce((sum, c) => sum + c.attempts, 0) / challenges.length;
  const attemptScore = Math.max(0, 100 - (avgAttempts - 1) * 20);
  return Math.round((correctnessScore * 0.6) + (timeScore * 0.2) + (attemptScore * 0.2));
}

// ─── Extracted Components ────────────────────────────────────────────

function SkillCard({ icon, title, desc, color }) {
  return (
    <div className="bg-white dark:bg-white/5 backdrop-blur-sm p-8 rounded-xl hover:bg-gray-50 dark:hover:bg-white/10 transition-all duration-500 relative overflow-hidden group shadow-md dark:shadow-none hover:shadow-lg dark:hover:shadow-[0_0_20px_rgba(0,0,0,0.5)]" style={{ borderWidth: 1, borderStyle: 'solid', borderColor: `${color}40` }}>
      <div className="absolute top-0 left-0 w-1 h-full transition-all duration-300 group-hover:w-full group-hover:opacity-10" style={{ backgroundColor: color }}></div>
      <div className="mb-6 relative z-10 transform group-hover:scale-110 group-hover:rotate-3 transition-transform">{icon}</div>
      <h3 className="text-2xl font-bold mb-3 relative z-10 text-gray-900 dark:text-white" style={{ fontFamily: "'Syne', sans-serif" }}>{title}</h3>
      <p className="text-gray-600 dark:text-gray-400 relative z-10 leading-relaxed">{desc}</p>
    </div>
  );
}

function LandingView({ startAssessment, isGenerating, onUpload, resumeFile, isParsing, onJoinByCode, joinCode, setJoinCode, joinError, isJoining, activeAssignment }) {
  const fileInputRef = useRef(null);

  const handleBoxClick = () => {
    if (fileInputRef.current) fileInputRef.current.click();
  };

  return (
    <div className="flex-1 flex flex-col items-center justify-center py-12">
      <div className="text-center w-full max-w-4xl">
        <div className="inline-block mb-4 px-3 py-1 bg-[#00e5ff]/10 border border-[#00e5ff]/30 text-[#00e5ff] rounded-full text-sm font-bold tracking-widest uppercase shadow-[0_0_10px_rgba(0,229,255,0.2)]">
          AI-Driven Evaluation
        </div>
        <h1 className="text-5xl sm:text-7xl font-bold mb-6 text-transparent bg-clip-text bg-gradient-to-r from-[#00e5ff] via-gray-900 dark:via-white to-[#39ff14] drop-shadow-[0_0_15px_rgba(0,229,255,0.3)]" style={{ fontFamily: "'Syne', sans-serif" }}>
          Skill Up
        </h1>
        <p className="text-xl sm:text-2xl mb-12 text-gray-700 dark:text-gray-300 tracking-widest border-b border-[#39ff14]/30 pb-6 inline-block uppercase bg-gradient-to-r from-gray-600 dark:from-gray-400 to-gray-900 dark:to-white bg-clip-text text-transparent">
          Can you actually do what you claim?
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12 text-left text-gray-900 dark:text-white">
          <SkillCard icon={<Terminal className="text-[#00e5ff] w-8 h-8" />} title="Programming" desc="Write logic to solve algorithmic problems." color="#00e5ff" />
          <SkillCard icon={<Brain className="text-[#39ff14] w-8 h-8" />} title="Problem Solving" desc="Apply critical thinking to tricky scenarios." color="#39ff14" />
          <SkillCard icon={<AlertTriangle className="text-[#00e5ff] w-8 h-8" />} title="Debugging" desc="Identify and fix subtle code errors fast." color="#00e5ff" />
        </div>

        {/* ── Two Action Cards: Join Assignment + Free Assessment ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-10 max-w-2xl mx-auto text-left">
          {/* Join Assignment Card */}
          <div className="bg-white dark:bg-white/[0.03] border border-[#00e5ff]/30 rounded-2xl p-6 shadow-sm dark:shadow-[0_0_20px_rgba(0,229,255,0.05)]">
            <div className="flex items-center mb-4">
              <div className="w-10 h-10 rounded-xl bg-[#00e5ff]/10 border border-[#00e5ff]/30 flex items-center justify-center mr-3">
                <KeyRound size={20} className="text-[#00e5ff]" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900 dark:text-white">Join Assignment</h3>
                <p className="text-[10px] text-gray-400 uppercase tracking-widest">Enter 5-digit code</p>
              </div>
            </div>
            <div className="flex gap-2 mb-2">
              <input
                type="text"
                value={joinCode}
                onChange={e => {
                  const val = e.target.value.replace(/\D/g, '').slice(0, 5);
                  setJoinCode(val);
                }}
                placeholder="00000"
                maxLength={5}
                className="flex-1 px-4 py-3 bg-white dark:bg-white/5 border border-gray-300 dark:border-white/10 rounded-xl text-center text-xl font-bold tracking-[0.5em] text-gray-900 dark:text-white placeholder-gray-300 dark:placeholder-gray-600 focus:outline-none focus:border-[#00e5ff] focus:ring-1 focus:ring-[#00e5ff]/30 transition-all font-mono"
              />
              <button
                onClick={onJoinByCode}
                disabled={joinCode.length !== 5 || isJoining}
                className="px-5 py-3 bg-gradient-to-r from-[#00e5ff] to-[#00b8d4] text-gray-900 rounded-xl font-bold text-sm uppercase tracking-wider shadow-lg shadow-[#00e5ff]/20 hover:shadow-[#00e5ff]/40 transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center"
              >
                {isJoining ? <Activity className="animate-spin" size={16} /> : <ChevronRight size={16} />}
              </button>
            </div>
            {joinError && (
              <p className="text-xs text-red-400 font-bold mt-1">{joinError}</p>
            )}
            {activeAssignment && (
              <div className="mt-3 p-3 bg-[#39ff14]/5 border border-[#39ff14]/20 rounded-xl">
                <p className="text-xs font-bold text-[#39ff14] uppercase tracking-widest">Joined: {activeAssignment.title}</p>
                <p className="text-[10px] text-gray-400 mt-0.5">{activeAssignment.questionCount || 3} questions • {activeAssignment.description || 'No description'}</p>
              </div>
            )}
          </div>

          {/* Free Assessment Card */}
          <div className="bg-white dark:bg-white/[0.03] border border-[#39ff14]/30 rounded-2xl p-6 shadow-sm dark:shadow-[0_0_20px_rgba(57,255,20,0.05)]">
            <div className="flex items-center mb-4">
              <div className="w-10 h-10 rounded-xl bg-[#39ff14]/10 border border-[#39ff14]/30 flex items-center justify-center mr-3">
                <Play size={20} className="text-[#39ff14]" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900 dark:text-white">Free Assessment</h3>
                <p className="text-[10px] text-gray-400 uppercase tracking-widest">3 questions • no code needed</p>
              </div>
            </div>

            {/* Upload Resume Box */}
            <div
              onClick={handleBoxClick}
              className={`border-2 border-dashed rounded-xl p-4 cursor-pointer transition-all duration-300 flex items-center justify-center mb-3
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
                onChange={onUpload}
              />
              {isParsing ? (
                <div className="flex items-center">
                  <Activity className="animate-spin text-[#00e5ff] mr-2" size={18} />
                  <span className="text-xs font-bold tracking-widest text-[#00e5ff] uppercase">Reading...</span>
                </div>
              ) : resumeFile ? (
                <div className="flex items-center">
                  <FileText className="text-[#00e5ff] mr-2" size={18} />
                  <span className="text-xs font-bold text-[#39ff14] tracking-widest uppercase">Resume Loaded</span>
                </div>
              ) : (
                <div className="flex items-center text-gray-500 dark:text-gray-400">
                  <UploadIcon className="mr-2" size={18} />
                  <span className="text-xs font-bold uppercase tracking-widest">Upload Resume (optional)</span>
                </div>
              )}
            </div>

            <button
              onClick={() => { startAssessment(); }}
              disabled={isGenerating || isParsing}
              className={`w-full py-3 rounded-xl font-bold text-sm uppercase tracking-wider transition-all bg-gradient-to-r from-[#39ff14] to-[#32cd32] text-gray-900 shadow-lg shadow-[#39ff14]/20 hover:shadow-[#39ff14]/40 flex items-center justify-center ${
                (isGenerating || isParsing) ? 'opacity-50 cursor-wait' : ''}`}
            >
              {isGenerating ? <><Activity className="animate-spin mr-2" size={16} /> Generating...</> : <>Start <ChevronRight className="ml-1" size={16} /></>}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// Timer isolated into its own component so the 1-second tick
// only re-renders this tiny piece, not the whole ChallengeView.
const TimerDisplay = memo(function TimerDisplay({ timeTaken }) {
  return (
    <div className="flex items-center space-x-2 text-[#39ff14] font-bold tabular-nums">
      <Activity size={16} className="anim-pulse-cyan" />
      <span>{String(Math.floor(timeTaken / 60)).padStart(2, '0')}:{String(timeTaken % 60).padStart(2, '0')}</span>
    </div>
  );
});

// Code editor isolated so typing only re-renders the textarea, not the whole challenge
const CodeEditor = memo(function CodeEditor({ userCode, onChange, disabled }) {
  return (
    <div className="flex-1 min-h-[300px] border border-gray-300 dark:border-[#00e5ff]/30 rounded-lg overflow-hidden flex flex-col bg-white dark:bg-[#050810] shadow-sm dark:shadow-[inset_0_0_20px_rgba(0,229,255,0.05)]">
      <div className="bg-gray-100 dark:bg-[#00e5ff]/10 px-4 py-2 text-xs text-gray-700 dark:text-[#00e5ff] border-b border-gray-200 dark:border-[#00e5ff]/20 flex items-center">
        <Code size={14} className="mr-2" /> editor.js
      </div>
      <textarea
        value={userCode}
        onChange={onChange}
        disabled={disabled}
        className="flex-1 bg-transparent p-6 text-[15px] resize-none outline-none font-mono text-gray-900 dark:text-gray-200 leading-relaxed disabled:opacity-50"
        spellCheck={false}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
      />
    </div>
  );
});

function ChallengeView({
  challenge,
  currentChallengeIndex,
  totalChallenges,
  userCode,
  onCodeChange,
  selectedOption,
  onSelectOption,
  timeTaken,
  attempts,
  isEvaluating,
  feedback,
  onSubmit
}) {
  if (!challenge) {
    return <div className="p-12 text-center text-red-500">Error: Challenge failed to load. Please restart assessment.</div>;
  }

  const progressPercent = ((currentChallengeIndex + 1) / totalChallenges) * 100;

  return (
    <div className="flex-1 flex flex-col pt-6 pb-12 animate-fadeIn max-w-4xl mx-auto w-full">

      {/* Progress Bar */}
      <div className="mb-8">
        <div className="flex justify-between items-center mb-3">
          <span className="text-sm font-bold text-gray-500 dark:text-gray-400 tracking-wider">Question {currentChallengeIndex + 1} of {totalChallenges}</span>
          <TimerDisplay timeTaken={timeTaken} />
        </div>
        <div className="w-full h-2 bg-gray-200 dark:bg-white/10 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#00e5ff] to-[#39ff14] rounded-full transition-all duration-500"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Question Card */}
      <div className="bg-white dark:bg-white/[0.03] border border-gray-200 dark:border-white/10 rounded-2xl p-8 mb-6 shadow-sm dark:shadow-none">

        {/* Badges Row */}
        <div className="flex flex-wrap items-center gap-3 mb-5">
          <span className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-bold tracking-wider uppercase bg-[#00e5ff]/10 text-[#00e5ff] border border-[#00e5ff]/30">
            {challenge?.category === 'Programming' && <Terminal size={14} className="mr-1.5" />}
            {challenge?.category === 'Problem Solving' && <Brain size={14} className="mr-1.5" />}
            {challenge?.category === 'Debugging' && <AlertTriangle size={14} className="mr-1.5" />}
            {challenge?.category}
          </span>
          {challenge?.technology && (
            <span className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-bold tracking-wider uppercase bg-[#39ff14]/10 text-[#39ff14] border border-[#39ff14]/30">
              <Code size={14} className="mr-1.5" />
              {challenge.technology}
            </span>
          )}
          {challenge?.difficulty && (
            <span className={`inline-flex items-center px-3 py-1.5 rounded-full text-xs font-bold tracking-wider uppercase border ${
              challenge.difficulty === 'Easy'
                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                : 'bg-yellow-500/10 text-yellow-400 border-yellow-500/30'
            }`}>
              {challenge.difficulty}
            </span>
          )}
          {attempts > 0 && (
            <span className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-bold tracking-wider bg-yellow-500/10 text-yellow-400 border border-yellow-500/30">
              <RotateCcw size={14} className="mr-1.5" />
              Attempt {attempts}
            </span>
          )}
        </div>

        {/* Title & Description */}
        <h2 className="text-2xl sm:text-3xl font-bold mb-3 text-gray-900 dark:text-white" style={{ fontFamily: "'Syne', sans-serif" }}>
          {challenge.title}
        </h2>
        <p className="text-base text-gray-600 dark:text-gray-300 leading-relaxed">
          {challenge.description}
        </p>
      </div>

      {/* Answer Area */}
      <div className="flex-1 flex flex-col mb-6 relative">
        {challenge.type === 'code' ? (
          <CodeEditor
            userCode={userCode}
            onChange={onCodeChange}
            disabled={isEvaluating}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(challenge?.options || []).map((opt, i) => (
              <button
                key={i}
                onClick={() => !isEvaluating && onSelectOption(opt)}
                disabled={isEvaluating}
                className={`p-4 text-left rounded-xl transition-all duration-200 flex items-center ${
                  selectedOption === opt
                    ? 'bg-[#39ff14]/10 border-2 border-[#39ff14] shadow-[0_0_12px_rgba(57,255,20,0.15)]'
                    : 'bg-white dark:bg-white/[0.03] border border-gray-200 dark:border-white/10 hover:border-[#00e5ff]/40 hover:bg-[#00e5ff]/5'
                } disabled:opacity-50`}
              >
                <div className={`w-7 h-7 rounded-lg border-2 flex items-center justify-center mr-3 text-sm font-bold flex-shrink-0 ${
                  selectedOption === opt
                    ? 'border-[#39ff14] text-[#39ff14] bg-[#39ff14]/10'
                    : 'border-gray-300 dark:border-gray-600 text-gray-400'
                }`}>
                  {String.fromCharCode(65 + i)}
                </div>
                <span className="text-sm font-medium text-gray-800 dark:text-gray-200">{opt}</span>
              </button>
            ))}
          </div>
        )}

        {/* Overlay Feedback */}
        {feedback && (
          <div className={`absolute inset-0 z-20 flex items-center justify-center bg-white/95 dark:bg-[#0a0f1e]/95 rounded-2xl border-2 flex-col backdrop-blur-sm ${feedback.correct ? 'border-[#39ff14]' : 'border-red-500'}`}>
            {feedback.correct ? (
              <CheckCircle className="text-[#39ff14] w-16 h-16 mb-3" />
            ) : (
              <XCircle className="text-red-500 w-16 h-16 mb-3" />
            )}
            <h3 className={`text-xl font-bold mb-1 ${feedback.correct ? 'text-[#39ff14]' : 'text-red-500'}`}>
              {feedback.correct ? 'Correct!' : 'Incorrect'}
            </h3>
            <p className="text-gray-600 dark:text-gray-300 text-sm px-8 text-center">{feedback.message}</p>
          </div>
        )}
      </div>

      {/* Submit Button — Centered */}
      <div className="flex justify-center">
        <button
          disabled={isEvaluating || (challenge.type === 'mcq' && !selectedOption) || feedback !== null}
          onClick={onSubmit}
          className={`px-10 py-4 rounded-xl font-bold text-base flex items-center transition-all duration-200 ${
            isEvaluating
              ? 'bg-blue-900/50 border border-blue-500/50 text-blue-300 cursor-wait'
              : 'bg-gradient-to-r from-[#00e5ff] to-[#00b8d4] hover:from-[#00b8d4] hover:to-[#00e5ff] text-gray-900 font-bold shadow-lg shadow-[#00e5ff]/20 hover:shadow-[#00e5ff]/40'
          } disabled:opacity-40 disabled:cursor-not-allowed`}
        >
          {isEvaluating ? (
            <><Activity className="animate-spin mr-2" size={18} /> Evaluating...</>
          ) : (
            <><Play className="mr-2" size={18} /> Submit Answer</>
          )}
        </button>
      </div>
    </div>
  );
}

function DashboardView({ performanceData, generatingInsights, insights, onRetake, challenges, violations }) {
  const cats = ['Programming', 'Problem Solving', 'Debugging'];
  const scores = cats.map(c => ({
    name: c,
    score: calculateSkillScore(performanceData.filter(d => d.category === c))
  }));

  const overallScore = Math.round(scores.reduce((s, c) => s + c.score, 0) / scores.length);

  let badge = 'Novice';
  if (overallScore >= 90) badge = 'Expert';
  else if (overallScore >= 75) badge = 'Proficient';
  else if (overallScore >= 50) badge = 'Competent';

  return (
    <div className="flex-1 py-8 animate-fadeIn">
      <div className="text-center mb-16">
        <h2 className="text-sm font-bold tracking-[0.3em] text-[#00e5ff] mb-2 uppercase">Verified Skill Profile</h2>
        <h1 className="text-6xl font-bold mb-8" style={{ fontFamily: "'Syne', sans-serif" }}>Assessment Complete</h1>

        <div className="inline-flex flex-col items-center justify-center p-12 rounded-full border-4 border-[#39ff14] shadow-[0_0_50px_rgba(57,255,20,0.3)] bg-[#39ff14]/5 relative">
          <span className="text-7xl font-bold text-[#39ff14] mb-2 anim-count-up tabular-nums">{overallScore}</span>
          <span className="text-gray-400 tracking-widest text-sm">OVERALL SCORE</span>
        </div>
        <div className="mt-8 text-2xl font-bold text-gray-900 dark:text-white border-b-2 border-gray-300 dark:border-white/20 pb-2 inline-block">
          RATING: <span className="text-[#00e5ff] uppercase tracking-wider">{badge}</span>
        </div>
      </div>

      {/* Circular Progress Section */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-16">
        {scores.map((s, i) => (
          <div key={i} className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 p-6 rounded-xl text-center shadow-md dark:shadow-[inset_0_0_20px_rgba(0,0,0,0.5)]">
            <h3 className="text-xl font-bold mb-4 tracking-widest uppercase text-gray-700 dark:text-gray-300">{s.name}</h3>
            <div className="h-[150px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={[{ value: s.score }, { value: 100 - s.score }]}
                    cx="50%" cy="50%" innerRadius={50} outerRadius={70} startAngle={90} endAngle={-270}
                    dataKey="value" stroke="none"
                  >
                    <Cell fill={i === 0 ? '#00e5ff' : i === 1 ? '#39ff14' : '#ff00aa'} />
                    <Cell fill="rgba(255,255,255,0.05)" />
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="mt-[-90px] text-3xl font-bold tabular-nums relative z-10 text-gray-900 dark:text-white">
                {s.score}%
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Details Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-16">
        <div className="bg-white/5 border border-white/10 p-6 rounded-xl flex flex-col justify-center min-h-[300px]">
          <h3 className="text-xl font-bold mb-6 tracking-widest uppercase border-b border-white/10 pb-4">Skill Balance</h3>
          <div className="flex-1 min-h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart cx="50%" cy="50%" outerRadius="70%" data={scores}>
                <PolarGrid stroke="rgba(255,255,255,0.2)" />
                <PolarAngleAxis dataKey="name" tick={{ fill: 'rgba(255,255,255,0.7)', fontSize: 12, fontFamily: 'monospace' }} />
                <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                <Radar name="Score" dataKey="score" stroke="#00e5ff" fill="#00e5ff" fillOpacity={0.3} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-gradient-to-br from-[#00e5ff]/10 to-transparent border border-[#00e5ff]/30 p-8 rounded-xl relative overflow-hidden">
          <Activity className="absolute bottom-[-10%] right-[-10%] w-64 h-64 text-[#00e5ff] opacity-5 pointer-events-none" />
          <h3 className="text-xl font-bold mb-6 tracking-widest uppercase text-[#00e5ff] border-b border-[#00e5ff]/30 pb-4 flex items-center">
            <Brain className="mr-3" /> AI Insights
          </h3>

          {generatingInsights ? (
            <div className="flex flex-col items-center justify-center h-48 space-y-4">
              <div className="w-12 h-12 border-4 border-[#00e5ff] border-t-transparent rounded-full animate-spin"></div>
              <p className="text-[#00e5ff] anim-pulse-cyan">Synthesizing performance data...</p>
            </div>
          ) : insights ? (
            <div className="space-y-6">
              <div className="flex justify-between p-4 bg-gray-100 dark:bg-white/5 rounded">
                <div>
                  <span className="text-xs text-gray-500 uppercase block mb-1">Strongest</span>
                  <span className="text-[#39ff14] font-bold text-lg flex items-center"><Check size={16} className="mr-1" /> {insights.strongest}</span>
                </div>
                <div className="text-right">
                  <span className="text-xs text-gray-500 uppercase block mb-1">Needs Work</span>
                  <span className="text-yellow-400 font-bold text-lg flex items-center justify-end"><AlertTriangle size={16} className="mr-1" /> {insights.weakest}</span>
                </div>
              </div>
              <div>
                <span className="text-xs text-[#00e5ff] uppercase block mb-2 font-bold tracking-widest">Analysis</span>
                <p className="text-gray-700 dark:text-gray-300 leading-relaxed text-sm mb-4">{insights.insight}</p>

                <span className="text-xs text-[#39ff14] uppercase block mb-2 font-bold tracking-widest">Recommendation</span>
                <p className="text-gray-900 dark:text-white font-bold text-sm bg-gray-100 dark:bg-white/5 p-3 rounded border border-gray-300 dark:border-white/10">{insights.recommendation}</p>
              </div>
            </div>
          ) : (
            <p className="text-red-400">Failed to generate insights.</p>
          )}
        </div>
      </div>

      {/* Proctoring Violations */}
      {violations && violations.length > 0 && (
        <div className="mb-16">
          <h3 className="text-xl font-bold mb-6 tracking-widest uppercase border-b border-red-500/30 pb-4 flex items-center text-red-400">
            <AlertTriangle className="mr-3" size={20} /> Integrity Violations ({violations.length})
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {violations.map((v, i) => (
              <div key={i} className="flex items-center p-3 bg-red-500/5 border border-red-500/20 rounded-lg">
                <div className="w-8 h-8 rounded-full bg-red-500/10 flex items-center justify-center mr-3 flex-shrink-0">
                  {v.type === 'face_away' && <EyeOff size={14} className="text-red-400" />}
                  {v.type === 'tab_switch' && <Eye size={14} className="text-red-400" />}
                  {v.type === 'window_blur' && <Eye size={14} className="text-red-400" />}
                  {v.type === 'camera_covered' && <EyeOff size={14} className="text-red-400" />}
                </div>
                <div>
                  <span className="text-xs font-bold text-red-400 uppercase block">
                    {v.type === 'face_away' ? 'Face Not Detected' : v.type === 'tab_switch' ? 'Tab Switched' : v.type === 'window_blur' ? 'Window Left' : 'Camera Covered'}
                  </span>
                  <span className="text-[10px] text-gray-500">{v.time}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Explainability Tracker */}
      <div className="mb-16">
        <h3 className="text-xl font-bold mb-6 tracking-widest uppercase border-b border-white/10 pb-4">Performance Log</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-300 dark:border-white/20 text-gray-600 dark:text-gray-400 text-sm tracking-wider uppercase bg-gray-100 dark:bg-white/5">
                <th className="p-4 rounded-tl-lg">Challenge</th>
                <th className="p-4">Category</th>
                <th className="p-4">Result</th>
                <th className="p-4">Time</th>
                <th className="p-4">Attempts</th>
              </tr>
            </thead>
            <tbody className="text-sm">
              {performanceData.map((d, i) => {
                const title = challenges.find(c => c.id === d.id)?.title || `Challenge ${d.id}`;
                return (
                  <tr key={i} className="border-b border-gray-200 dark:border-white/5 hover:bg-gray-50 dark:hover:bg-white/[0.02] transition-colors">
                    <td className="p-4 font-bold text-gray-900 dark:text-gray-200">{title}</td>
                    <td className="p-4 text-gray-600 dark:text-gray-400">{d.category}</td>
                    <td className="p-4">
                      {d.correct ? <span className="text-[#39ff14]">Correct</span> : <span className="text-red-500">Incorrect</span>}
                    </td>
                    <td className="p-4">{d.timeSeconds}s</td>
                    <td className="p-4">{d.attempts}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row justify-center gap-6">
        <button onClick={() => window.print()} className="px-8 py-4 bg-transparent hover:bg-gray-100 dark:bg-white/10 dark:hover:bg-white/20 border border-gray-400 dark:border-white/30 rounded font-bold uppercase tracking-widest transition-colors flex items-center justify-center text-gray-900 dark:text-white">
          <Download className="mr-2" size={20} /> Download Profile
        </button>
        <button onClick={onRetake} className="px-8 py-4 bg-[#00e5ff]/10 hover:bg-[#00e5ff]/20 border border-[#00e5ff] text-[#00e5ff] rounded font-bold uppercase tracking-widest transition-colors shadow-[0_0_15px_rgba(0,229,255,0.2)] flex items-center justify-center">
          <RotateCcw className="mr-2" size={20} /> Retake Assessment
        </button>
      </div>
    </div>
  );
}

// ─── Main App ────────────────────────────────────────────────────────

export default function App() {
  const { user, loading: authLoading } = useAuth();
  const [theme, setTheme] = useState('dark');
  const [view, setView] = useState('landing');
  const [challenges, setChallenges] = useState(FALLBACK_CHALLENGES);
  const [activeAssignment, setActiveAssignment] = useState(null);
  const [assignments, setAssignments] = useState([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [currentChallengeIndex, setCurrentChallengeIndex] = useState(0);
  const [joinCode, setJoinCode] = useState('');
  const [joinError, setJoinError] = useState('');
  const [isJoining, setIsJoining] = useState(false);
  const [performanceData, setPerformanceData] = useState([]);

  // Challenge State
  const [userCode, setUserCode] = useState('');
  const [selectedOption, setSelectedOption] = useState(null);
  const [timeTaken, setTimeTaken] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const timerRef = useRef(null);

  // Evaluation State
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // Dashboard Insight State
  const [insights, setInsights] = useState(null);
  const [generatingInsights, setGeneratingInsights] = useState(false);

  // Resume State
  const [resumeFile, setResumeFile] = useState(null);
  const [resumeText, setResumeText] = useState('');
  const [isParsing, setIsParsing] = useState(false);

  // Proctoring State
  const [violations, setViolations] = useState([]);
  const [showWarning, setShowWarning] = useState(false);
  const [warningMessage, setWarningMessage] = useState('');
  const shakeTimeoutRef = useRef(null);

  const handleViolation = useCallback((type) => {
    const messages = {
      face_away: '⚠️ FACE NOT DETECTED! Look at the screen!',
      tab_switch: '🚫 TAB SWITCHING DETECTED!',
      window_blur: '🚫 WINDOW SWITCH DETECTED!',
      camera_covered: '⚠️ CAMERA APPEARS BLOCKED!'
    };
    const now = new Date().toLocaleTimeString();
    setViolations(prev => [...prev, { type, time: now }]);
    setWarningMessage(messages[type] || 'Suspicious activity detected!');
    setShowWarning(true);

    // Shake the entire app
    const root = document.getElementById('app-root');
    if (root) {
      root.classList.add('shake-screen');
      clearTimeout(shakeTimeoutRef.current);
      shakeTimeoutRef.current = setTimeout(() => root.classList.remove('shake-screen'), 600);
    }

    // Try vibration API
    if (navigator.vibrate) navigator.vibrate([200, 100, 200, 100, 200]);

    // Auto-dismiss warning after 3 seconds
    setTimeout(() => setShowWarning(false), 3000);
  }, []);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  useEffect(() => {
    if (view === 'challenge' && !isEvaluating && !feedback) {
      timerRef.current = setInterval(() => setTimeTaken(t => t + 1), 1000);
    }
    return () => clearInterval(timerRef.current);
  }, [view, isEvaluating, feedback]);

  const loadChallenge = useCallback((index, list = challenges) => {
    setCurrentChallengeIndex(index);
    const challenge = list[index];
    if (challenge.type === 'code') {
      setUserCode(challenge.initialCode);
    } else {
      setSelectedOption(null);
    }
    setTimeTaken(0);
    setAttempts(0);
    setFeedback(null);
  }, [challenges]);

  const handleFileUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    if (file.type !== 'application/pdf') {
      alert("Please upload a PDF file.");
      return;
    }

    setResumeFile(file);
    setIsParsing(true);
    setResumeText('');

    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

      let fullText = '';
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        const pageText = textContent.items.map(item => item.str).join(' ');
        fullText += pageText + ' ';
      }

      const extractedText = fullText.trim();
      console.log(`Resume text extracted: ${extractedText.length} chars`);
      console.log(`Resume preview: ${extractedText.substring(0, 200)}...`);

      if (!extractedText || extractedText.length < 10) {
        alert("Could not extract text from this PDF. It may be a scanned image. We'll proceed with standard questions.");
        setResumeFile(null);
        setResumeText('');
      } else {
        setResumeText(extractedText);
      }
    } catch (error) {
      console.error("Error parsing PDF:", error);
      alert("Failed to read the PDF file. We'll proceed with standard questions.");
      setResumeFile(null);
      setResumeText('');
    }

    setIsParsing(false);
  };

  // Load assignments when user logs in
  useEffect(() => {
    if (user) {
      getAssignments().then(data => {
        setAssignments(data.filter(a => a.active));
      }).catch(console.error);
    }
  }, [user]);

  const handleJoinByCode = useCallback(async () => {
    if (joinCode.length !== 5) return;
    setJoinError('');
    setIsJoining(true);
    try {
      const assignment = await getAssignmentByCode(joinCode);
      if (!assignment) {
        setJoinError('Invalid or inactive code. Please check and try again.');
      } else {
        setActiveAssignment(assignment);
        setJoinError('');
      }
    } catch (e) {
      console.error('Join by code failed:', e);
      setJoinError('Something went wrong. Try again.');
    }
    setIsJoining(false);
  }, [joinCode]);

  const startAssessment = useCallback(async () => {
    setIsGenerating(true);
    let newChallenges = FALLBACK_CHALLENGES;
    const totalQ = activeAssignment?.questionCount || 3;
    const perCat = Math.floor(totalQ / 3);
    const extra = totalQ % 3;
    const progCount = perCat + (extra >= 1 ? 1 : 0);
    const psCount = perCat + (extra >= 2 ? 1 : 0);
    const debugCount = perCat;

    try {
      const techList = activeAssignment?.technologies;
      const techHint = techList && techList.length > 0
        ? `\nGenerate questions specifically about: ${techList.join(', ')}` : '';

      let prompt = `Generate exactly ${totalQ} short, basic-level tech challenges: ${progCount} Programming, ${psCount} Problem Solving, ${debugCount} Debugging.${techHint}

RULES:
- Keep descriptions SHORT (1-2 sentences max, no long scenarios)
- Questions should be BASIC/BEGINNER level, not complex
- For code questions, keep initialCode to 3-5 lines max
- Each object MUST include "technology" (e.g. "JavaScript", "Python", "React") and "difficulty" ("Easy" or "Medium")
- For "Programming" and "Debugging": return "type": "code", "initialCode", and "optimalApproach"
- For "Problem Solving": return "type": "mcq", 4 "options" (array), and "correctAnswer"

Respond ONLY with a valid JSON array of exactly ${totalQ} objects. No markdown wraps. Example:
[
  { "id": 1, "category": "Programming", "title": "Sum Array", "description": "Write a function that returns the sum of all numbers in an array.", "technology": "JavaScript", "difficulty": "Easy", "type": "code", "initialCode": "function sumArray(arr) {\\n  // code\\n}", "optimalApproach": "Use reduce" },
  { "id": 2, "category": "Problem Solving", "title": "typeof null", "description": "What does typeof null return in JavaScript?", "technology": "JavaScript", "difficulty": "Easy", "type": "mcq", "options": ["object","null","undefined","string"], "correctAnswer": "object" }
]`;

      if (resumeText && resumeText.length > 10) {
        console.log('Using resume-tailored prompt. Resume text length:', resumeText.length);
        prompt = `Here is a candidate's resume text: "${resumeText}".\n\n${prompt}\n\nCRITICAL: Tailor questions to the specific technologies mentioned in this resume. Keep questions SHORT and BASIC — test fundamentals of their claimed skills, not advanced scenarios. Randomization seed: ${Date.now()}`;
      } else {
        console.log('Using generic prompt (no resume text available).');
        prompt += `\nMake questions unique but keep them simple and beginner-friendly. Randomization seed: ${Date.now()}`;
      }
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${import.meta.env.VITE_GEMINI_API_KEY}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.9 }
        })
      });
      const data = await response.json();
      const content = data.candidates[0].content.parts[0].text;
      const jsonStr = content.replace(/```json/gi, '').replace(/```/g, '').trim();
      newChallenges = JSON.parse(jsonStr).map((c, i) => ({ ...c, id: i + 1 }));
      setChallenges(newChallenges);
    } catch (e) {
      console.error("Failed API generation, using fallback.", e);
      newChallenges = FALLBACK_CHALLENGES;
      setChallenges(newChallenges);
    }
    setIsGenerating(false);
    setView('challenge');
    setPerformanceData([]);
    setViolations([]);
    loadChallenge(0, newChallenges);
  }, [loadChallenge, resumeText, activeAssignment]);

  const API_KEY = import.meta.env.VITE_GEMINI_API_KEY;

  const handleEvaluationResult = useCallback((correct, msg, perfDataSnapshot, currentList) => {
    setIsEvaluating(false);
    setFeedback({ correct, message: msg });

    const newPerf = [...perfDataSnapshot];
    const existingIndex = newPerf.findIndex(p => p.id === currentList[currentChallengeIndex].id);

    const record = {
      id: currentList[currentChallengeIndex].id,
      category: currentList[currentChallengeIndex].category,
      correct,
      timeSeconds: timeTaken,
      attempts: attempts + 1
    };

    if (existingIndex >= 0) {
      newPerf[existingIndex] = record;
    } else {
      newPerf.push(record);
    }
    setPerformanceData(newPerf);

    setTimeout(() => {
      if (currentChallengeIndex < currentList.length - 1) {
        loadChallenge(currentChallengeIndex + 1, currentList);
      } else {
        finishAssessment(newPerf, currentList);
      }
    }, 1500);
  }, [currentChallengeIndex, timeTaken, attempts, loadChallenge]);

  const handleSubmit = useCallback(async () => {
    const challenge = challenges[currentChallengeIndex];
    setAttempts(a => a + 1);
    clearInterval(timerRef.current);
    setIsEvaluating(true);

    if (challenge.type === 'mcq') {
      const isCorrect = selectedOption === challenge.correctAnswer;
      const feedbackMsg = isCorrect ? 'Correct logic!' : 'Incorrect reasoning.';
      await new Promise(r => setTimeout(r, 800));
      handleEvaluationResult(isCorrect, feedbackMsg, performanceData, challenges);
    } else {
      try {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${API_KEY}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{
              parts: [{
                text: `Evaluate this code solution. Question: "${challenge.description}". Target Approach: "${challenge.optimalApproach || 'Functionality'}". Student's code: "${userCode}". Respond ONLY in JSON format: { "correct": true/false, "score": 0-100, "feedback": "one sentence", "approach": "optimal/suboptimal/incorrect" }`
              }]
            }]
          })
        });

        const data = await response.json();
        let parsed = { correct: false, feedback: "Failed to parse API response" };
        try {
          const content = data.candidates[0].content.parts[0].text;
          const jsonStr = content.replace(/```json/gi, '').replace(/```/g, '').trim();
          parsed = JSON.parse(jsonStr);
        } catch (e) {
          console.error("JSON parse error", e, data);
          if (userCode.replace(/\s/g, '') !== challenge.initialCode.replace(/\s/g, '')) {
            parsed = { correct: true, feedback: 'Accepted (Fallback Mode)' };
          }
        }
        handleEvaluationResult(parsed.correct, parsed.feedback, performanceData, challenges);
      } catch (err) {
        console.error("API Error", err);
        handleEvaluationResult(false, "API Error. Please try again.", performanceData, challenges);
      }
    }
  }, [currentChallengeIndex, selectedOption, userCode, performanceData, API_KEY, handleEvaluationResult, challenges]);

  const finishAssessment = async (finalData, challengeList) => {
    setView('dashboard');

    // Save score to Firestore
    try {
      const cats = ['Programming', 'Problem Solving', 'Debugging'];
      const catScores = {};
      cats.forEach(c => { catScores[c] = calculateSkillScore(finalData.filter(d => d.category === c)); });
      const overallScore = Math.round(Object.values(catScores).reduce((s, v) => s + v, 0) / cats.length);
      let badge = 'Novice';
      if (overallScore >= 90) badge = 'Expert';
      else if (overallScore >= 75) badge = 'Proficient';
      else if (overallScore >= 50) badge = 'Competent';

      // Build per-question performance log
      const performanceLog = finalData.map(d => {
        const ch = challengeList.find(c => c.id === d.id);
        return {
          questionTitle: ch?.title || `Q${d.id}`,
          category: d.category,
          correct: d.correct,
          timeSeconds: d.timeSeconds,
          attempts: d.attempts
        };
      });

      await saveScore({
        userId: user?.uid || 'anonymous',
        userName: user?.displayName || user?.email || 'Anonymous',
        assignmentId: activeAssignment?.id || 'free',
        assignmentTitle: activeAssignment?.title || 'Free Assessment',
        overallScore,
        categoryScores: catScores,
        violations: violations.length,
        badge,
        performanceLog
      });
    } catch (e) {
      console.error('Failed to save score:', e);
    }
    setGeneratingInsights(true);

    const cats = ['Programming', 'Problem Solving', 'Debugging'];
    const scores = {};
    cats.forEach(c => {
      scores[c] = calculateSkillScore(finalData.filter(d => d.category === c));
    });

    const avgTime = finalData.reduce((s, d) => s + d.timeSeconds, 0) / finalData.length;
    const totalAtt = finalData.reduce((s, d) => s + d.attempts, 0);

    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${API_KEY}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{
            parts: [{
              text: `A student completed a skill assessment with these results: Programming: ${scores['Programming']}%, Problem Solving: ${scores['Problem Solving']}%, Debugging: ${scores['Debugging']}%. Average time: ${avgTime}s, Total attempts: ${totalAtt}. Generate a skill insight. Respond ONLY in JSON mapping exactly to this structure without markdown wraps: { "strongest": "skill name", "weakest": "skill name", "insight": "2-3 sentence analysis", "recommendation": "one actionable next step" }`
            }]
          }]
        })
      });
      const data = await response.json();
      const content = data.candidates[0].content.parts[0].text;
      const jsonStr = content.replace(/```json/gi, '').replace(/```/g, '').trim();
      setInsights(JSON.parse(jsonStr));
    } catch (e) {
      console.error(e);
      setInsights({
        strongest: "Logic", weakest: "Speed",
        insight: "Solid fundamentals demonstrated under time pressure.",
        recommendation: "Focus on optimizing logic resolution speed."
      });
    }
    setGeneratingInsights(false);
  };

  const handleCodeChange = useCallback((e) => {
    setUserCode(e.target.value);
  }, []);

  const handleRetake = useCallback(() => {
    setView('landing');
    setPerformanceData([]);
    setViolations([]);
    setActiveAssignment(null);
    setJoinCode('');
    setJoinError('');
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOutUser();
    setView('landing');
    setPerformanceData([]);
    setViolations([]);
    setActiveAssignment(null);
    setJoinCode('');
    setJoinError('');
  }, []);

  // Auth loading
  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#0a0f1e] flex items-center justify-center">
        <div className="flex flex-col items-center space-y-4">
          <div className="w-12 h-12 border-4 border-[#00e5ff] border-t-transparent rounded-full animate-spin"></div>
          <p className="text-gray-400 text-sm tracking-widest uppercase">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div id="app-root" className="min-h-screen transition-colors duration-500 bg-gray-50 text-gray-900 dark:bg-[#0a0f1e] dark:text-white flex flex-col font-mono relative overflow-x-hidden selection:bg-[#00e5ff]/30">

      {/* Violation Red Flash Overlay */}
      {showWarning && <div className="violation-overlay" />}

      {/* Violation Warning Banner */}
      {showWarning && (
        <div className="fixed top-0 left-0 right-0 z-[110] flex justify-center p-4 violation-banner">
          <div className="bg-red-600 text-white px-8 py-4 rounded-xl shadow-2xl shadow-red-500/50 flex items-center space-x-3 border border-red-400 max-w-lg">
            <AlertTriangle className="flex-shrink-0 animate-pulse" size={24} />
            <div>
              <p className="font-bold text-sm tracking-wider">{warningMessage}</p>
              <p className="text-[10px] text-red-200 mt-0.5">This violation has been recorded.</p>
            </div>
          </div>
        </div>
      )}

      {/* Proctoring Camera — only during challenges */}
      <ProctorMonitor isActive={view === 'challenge'} onViolation={handleViolation} />

      {/* Violation Counter Badge — during challenges */}
      {view === 'challenge' && violations.length > 0 && (
        <div className="fixed top-4 left-4 z-50 flex items-center px-3 py-2 bg-red-500/10 border border-red-500/30 rounded-full text-red-400 text-xs font-bold tracking-wider backdrop-blur-md">
          <Shield size={14} className="mr-1.5" />
          {violations.length} Violation{violations.length > 1 ? 's' : ''}
        </div>
      )}

      {/* ── Navigation Bar ── */}
      <nav className="relative z-50 border-b border-gray-200 dark:border-white/10 bg-white/80 dark:bg-[#0a0f1e]/80 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 h-14 flex items-center justify-between">
          {/* Logo */}
          <button
            onClick={() => user && setView('landing')}
            className="text-lg font-bold text-transparent bg-clip-text bg-gradient-to-r from-[#00e5ff] to-[#39ff14] tracking-widest"
            style={{ fontFamily: "'Syne', sans-serif" }}
          >
            SKILL UP
          </button>

          {/* Nav Links + Controls */}
          <div className="flex items-center space-x-2 sm:space-x-3">
            {user && (
              <>
                <button
                  onClick={() => setView('landing')}
                  className={`hidden sm:flex items-center px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all ${view === 'landing' ? 'bg-[#00e5ff]/10 text-[#00e5ff] border border-[#00e5ff]/30' : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'}`}
                >
                  <Home size={14} className="mr-1.5" /> Home
                </button>
                <button
                  onClick={() => setView('leaderboard')}
                  className={`flex items-center px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all ${view === 'leaderboard' ? 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/30' : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'}`}
                >
                  <Trophy size={14} className="mr-1.5" /> <span className="hidden sm:inline">Leaderboard</span>
                </button>
                <button
                  onClick={() => setView('assignments')}
                  className={`flex items-center px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all ${view === 'assignments' ? 'bg-[#39ff14]/10 text-[#39ff14] border border-[#39ff14]/30' : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'}`}
                >
                  <ClipboardList size={14} className="mr-1.5" /> <span className="hidden sm:inline">Assignments</span>
                </button>
                <span className="hidden sm:block text-xs text-gray-400 dark:text-gray-500 border-l border-gray-200 dark:border-white/10 pl-3 max-w-[120px] truncate">
                  {user.displayName || user.email}
                </span>
                <button
                  onClick={handleSignOut}
                  className="flex items-center px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider text-red-400 hover:bg-red-500/10 border border-transparent hover:border-red-500/30 transition-all"
                >
                  <LogOut size={14} className="mr-1.5" /> <span className="hidden sm:inline">Logout</span>
                </button>
              </>
            )}
            {/* Theme Toggle */}
            <button
              onClick={() => setTheme(t => t === 'dark' ? 'light' : 'dark')}
              className="p-2 bg-white/50 dark:bg-white/10 border border-gray-300 dark:border-white/10 rounded-lg hover:bg-gray-200 dark:hover:bg-white/20 transition-all"
            >
              {theme === 'dark' ? <Sun className="text-yellow-400" size={16} /> : <Moon className="text-indigo-600" size={16} />}
            </button>
          </div>
        </div>
      </nav>

      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-[#00e5ff] rounded-full blur-[100px] opacity-[0.05] dark:opacity-[0.15] pointer-events-none"></div>
      <div className="absolute top-[40%] right-[-10%] w-[40%] h-[40%] bg-[#39ff14] rounded-full blur-[100px] opacity-[0.03] dark:opacity-[0.1] pointer-events-none"></div>
      <div className="absolute inset-0 grid-bg pointer-events-none"></div>

      <div className="relative z-10 flex-1 flex flex-col max-w-6xl w-full mx-auto p-4 sm:p-8">

        {/* ── Not logged in → show login ── */}
        {!user && <LoginPage />}

        {/* ── Logged in views ── */}
        {user && view === 'landing' && (
          <LandingView
            startAssessment={startAssessment}
            isGenerating={isGenerating}
            onUpload={handleFileUpload}
            resumeFile={resumeFile}
            isParsing={isParsing}
            onJoinByCode={handleJoinByCode}
            joinCode={joinCode}
            setJoinCode={setJoinCode}
            joinError={joinError}
            isJoining={isJoining}
            activeAssignment={activeAssignment}
          />
        )}
        {user && view === 'challenge' && (
          <ChallengeView
            challenge={challenges[currentChallengeIndex]}
            currentChallengeIndex={currentChallengeIndex}
            totalChallenges={challenges.length}
            userCode={userCode}
            onCodeChange={handleCodeChange}
            selectedOption={selectedOption}
            onSelectOption={setSelectedOption}
            timeTaken={timeTaken}
            attempts={attempts}
            isEvaluating={isEvaluating}
            feedback={feedback}
            onSubmit={handleSubmit}
          />
        )}
        {user && view === 'dashboard' && (
          <DashboardView
            performanceData={performanceData}
            generatingInsights={generatingInsights}
            insights={insights}
            onRetake={handleRetake}
            challenges={challenges}
            violations={violations}
          />
        )}
        {user && view === 'leaderboard' && <Leaderboard />}
        {user && view === 'assignments' && <AssignmentsPanel />}
      </div>
    </div>
  );
}

