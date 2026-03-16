import React, { useState, useEffect } from 'react';
import { getScores, getAssignments } from './firebase';
import { Trophy, Medal, Activity, Filter, Users, Crown, Award, ChevronDown, ChevronUp, Clock, Target, AlertTriangle, CheckCircle, XCircle } from 'lucide-react';

export default function Leaderboard() {
  const [scores, setScores] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [selectedAssignment, setSelectedAssignment] = useState('all');
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState(null);

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    loadScores();
  }, [selectedAssignment]);

  const loadData = async () => {
    try {
      const [scoresData, assignmentsData] = await Promise.all([
        getScores(),
        getAssignments()
      ]);
      setScores(scoresData);
      setAssignments(assignmentsData);
    } catch (e) {
      console.error('Failed to load leaderboard:', e);
    }
    setLoading(false);
  };

  const loadScores = async () => {
    setLoading(true);
    try {
      const data = await getScores(selectedAssignment === 'all' ? null : selectedAssignment);
      setScores(data);
    } catch (e) {
      console.error('Failed to load scores:', e);
    }
    setLoading(false);
  };

  const getRankIcon = (index) => {
    if (index === 0) return <Crown size={20} className="text-yellow-400" />;
    if (index === 1) return <Award size={20} className="text-gray-400" />;
    if (index === 2) return <Medal size={20} className="text-orange-400" />;
    return <span className="text-sm font-bold text-gray-400 tabular-nums w-5 text-center">{index + 1}</span>;
  };

  const getRankBg = (index) => {
    if (index === 0) return 'bg-gradient-to-r from-yellow-500/10 to-transparent border-yellow-500/30 dark:shadow-[0_0_20px_rgba(234,179,8,0.1)]';
    if (index === 1) return 'bg-gradient-to-r from-gray-400/10 to-transparent border-gray-400/20';
    if (index === 2) return 'bg-gradient-to-r from-orange-500/10 to-transparent border-orange-500/20';
    return 'bg-white dark:bg-white/[0.02] border-gray-200 dark:border-white/10';
  };

  const toggleExpand = (id) => {
    setExpandedId(expandedId === id ? null : id);
  };

  return (
    <div className="flex-1 py-8 animate-fadeIn max-w-4xl mx-auto w-full">
      {/* Header */}
      <div className="text-center mb-10">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-yellow-500/10 border border-yellow-500/30 mb-4">
          <Trophy size={28} className="text-yellow-400" />
        </div>
        <h2 className="text-sm font-bold tracking-[0.3em] text-[#00e5ff] mb-2 uppercase">Rankings</h2>
        <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white" style={{ fontFamily: "'Syne', sans-serif" }}>
          Leaderboard
        </h1>
        <p className="text-gray-500 dark:text-gray-400 mt-2 text-sm tracking-wider">Top performers ranked by overall score — click a name to view details</p>
      </div>

      {/* Filter */}
      {assignments.length > 0 && (
        <div className="mb-8 flex items-center justify-center">
          <div className="flex items-center bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-2">
            <Filter size={14} className="text-gray-400 mr-2" />
            <select
              value={selectedAssignment}
              onChange={e => setSelectedAssignment(e.target.value)}
              className="bg-transparent text-sm text-gray-900 dark:text-white font-bold focus:outline-none cursor-pointer"
            >
              <option value="all" className="bg-white dark:bg-gray-900">All Assignments</option>
              {assignments.map(a => (
                <option key={a.id} value={a.id} className="bg-white dark:bg-gray-900">{a.title}</option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Loading */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20">
          <div className="w-10 h-10 border-4 border-[#00e5ff] border-t-transparent rounded-full animate-spin mb-4"></div>
          <p className="text-gray-400 text-sm tracking-widest uppercase">Loading rankings...</p>
        </div>
      ) : scores.length === 0 ? (
        <div className="text-center py-20 bg-white dark:bg-white/[0.02] border border-gray-200 dark:border-white/10 rounded-2xl">
          <Users size={48} className="mx-auto text-gray-300 dark:text-gray-600 mb-4" />
          <p className="text-gray-500 dark:text-gray-400 text-lg font-bold">No scores yet</p>
          <p className="text-gray-400 dark:text-gray-500 text-sm mt-1">Complete an assessment to appear on the leaderboard</p>
        </div>
      ) : (
        <>
          {/* Top 3 Podium */}
          {scores.length >= 3 && (
            <div className="grid grid-cols-3 gap-3 mb-8">
              {/* 2nd Place */}
              <div className="bg-white dark:bg-white/[0.03] border border-gray-300/50 dark:border-gray-400/20 rounded-2xl p-5 text-center mt-8">
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-gray-400/10 border border-gray-400/30 mb-3">
                  <Award size={22} className="text-gray-400" />
                </div>
                <div className="text-xs text-gray-400 uppercase tracking-widest font-bold mb-1">2nd</div>
                <div className="text-base font-bold text-gray-900 dark:text-white truncate">{scores[1].userName}</div>
                <div className="text-2xl font-bold text-gray-400 mt-1 tabular-nums">{scores[1].overallScore}</div>
              </div>

              {/* 1st Place */}
              <div className="bg-gradient-to-b from-yellow-500/10 to-white dark:to-transparent border border-yellow-500/30 rounded-2xl p-5 text-center shadow-lg dark:shadow-[0_0_30px_rgba(234,179,8,0.15)]">
                <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-yellow-500/20 border-2 border-yellow-500/50 mb-3 shadow-[0_0_15px_rgba(234,179,8,0.3)]">
                  <Crown size={26} className="text-yellow-400" />
                </div>
                <div className="text-xs text-yellow-400 uppercase tracking-widest font-bold mb-1">1st</div>
                <div className="text-base font-bold text-gray-900 dark:text-white truncate">{scores[0].userName}</div>
                <div className="text-3xl font-bold text-yellow-400 mt-1 tabular-nums">{scores[0].overallScore}</div>
                <div className={`mt-2 inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                  scores[0].badge === 'Expert' ? 'bg-yellow-500/20 text-yellow-400' :
                  scores[0].badge === 'Proficient' ? 'bg-[#00e5ff]/20 text-[#00e5ff]' :
                  'bg-[#39ff14]/20 text-[#39ff14]'
                }`}>{scores[0].badge}</div>
              </div>

              {/* 3rd Place */}
              <div className="bg-white dark:bg-white/[0.03] border border-orange-500/20 rounded-2xl p-5 text-center mt-8">
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-orange-500/10 border border-orange-500/30 mb-3">
                  <Medal size={22} className="text-orange-400" />
                </div>
                <div className="text-xs text-orange-400 uppercase tracking-widest font-bold mb-1">3rd</div>
                <div className="text-base font-bold text-gray-900 dark:text-white truncate">{scores[2].userName}</div>
                <div className="text-2xl font-bold text-orange-400 mt-1 tabular-nums">{scores[2].overallScore}</div>
              </div>
            </div>
          )}

          {/* Full Ranking List */}
          <div className="space-y-2">
            {scores.map((s, i) => (
              <div key={s.id}>
                {/* Main Row — Clickable */}
                <button
                  onClick={() => toggleExpand(s.id)}
                  className={`w-full flex items-center p-4 rounded-xl border transition-all hover:scale-[1.01] cursor-pointer text-left ${getRankBg(i)} ${expandedId === s.id ? 'ring-1 ring-[#00e5ff]/30' : ''}`}
                >
                  {/* Rank */}
                  <div className="w-10 h-10 flex items-center justify-center flex-shrink-0">
                    {getRankIcon(i)}
                  </div>

                  {/* Name & Assignment */}
                  <div className="flex-1 min-w-0 ml-3">
                    <div className="font-bold text-gray-900 dark:text-white truncate">{s.userName}</div>
                    {s.assignmentTitle && (
                      <div className="text-[10px] text-gray-400 uppercase tracking-wider truncate">{s.assignmentTitle}</div>
                    )}
                  </div>

                  {/* Badge */}
                  <div className="hidden sm:block mx-4">
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                      s.badge === 'Expert' ? 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/30' :
                      s.badge === 'Proficient' ? 'bg-[#00e5ff]/10 text-[#00e5ff] border border-[#00e5ff]/30' :
                      s.badge === 'Competent' ? 'bg-[#39ff14]/10 text-[#39ff14] border border-[#39ff14]/30' :
                      'bg-gray-100 dark:bg-white/5 text-gray-400 border border-gray-200 dark:border-white/10'
                    }`}>
                      {s.badge}
                    </span>
                  </div>

                  {/* Score */}
                  <div className="text-right ml-4 flex items-center gap-3">
                    <div>
                      <div className={`text-xl font-bold tabular-nums ${
                        i === 0 ? 'text-yellow-400' :
                        i === 1 ? 'text-gray-400' :
                        i === 2 ? 'text-orange-400' :
                        'text-[#39ff14]'
                      }`}>
                        {s.overallScore}
                      </div>
                      <div className="text-[10px] text-gray-400 uppercase tracking-wider">points</div>
                    </div>
                    <div className="text-gray-400">
                      {expandedId === s.id ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </div>
                  </div>
                </button>

                {/* Expanded Detail Panel */}
                {expandedId === s.id && (
                  <div className="mt-1 mb-3 bg-white dark:bg-white/[0.02] border border-gray-200 dark:border-white/10 rounded-xl p-5 animate-fadeIn">
                    {/* Category Scores */}
                    <h4 className="text-xs font-bold uppercase tracking-widest text-[#00e5ff] mb-3 flex items-center">
                      <Target size={14} className="mr-1.5" /> Category Breakdown
                    </h4>
                    <div className="grid grid-cols-3 gap-3 mb-5">
                      {['Programming', 'Problem Solving', 'Debugging'].map(cat => {
                        const catScore = s.categoryScores?.[cat] ?? '—';
                        return (
                          <div key={cat} className="bg-gray-50 dark:bg-white/5 rounded-lg p-3 text-center border border-gray-200 dark:border-white/10">
                            <div className="text-[10px] text-gray-400 uppercase tracking-widest font-bold mb-1">{cat}</div>
                            <div className="text-lg font-bold text-gray-900 dark:text-white tabular-nums">{catScore}{typeof catScore === 'number' ? '%' : ''}</div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Stats Row */}
                    <div className="flex flex-wrap gap-4 mb-5">
                      <div className="flex items-center text-sm text-gray-500 dark:text-gray-400">
                        <AlertTriangle size={14} className={`mr-1.5 ${s.violations > 0 ? 'text-red-400' : 'text-gray-400'}`} />
                        <span className="font-bold">{s.violations || 0}</span>&nbsp;violation{(s.violations || 0) !== 1 ? 's' : ''}
                      </div>
                      <div className="flex items-center text-sm text-gray-500 dark:text-gray-400">
                        <Clock size={14} className="mr-1.5 text-[#00e5ff]" />
                        {s.completedAt?.toDate?.()?.toLocaleDateString() || 'Unknown date'}
                      </div>
                    </div>

                    {/* Per-Question Performance Log */}
                    {s.performanceLog && s.performanceLog.length > 0 ? (
                      <>
                        <h4 className="text-xs font-bold uppercase tracking-widest text-[#39ff14] mb-3 flex items-center">
                          <CheckCircle size={14} className="mr-1.5" /> Question Results
                        </h4>
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse">
                            <thead>
                              <tr className="border-b border-gray-200 dark:border-white/10 text-gray-500 dark:text-gray-400 text-[10px] tracking-wider uppercase">
                                <th className="p-2">#</th>
                                <th className="p-2">Question</th>
                                <th className="p-2">Category</th>
                                <th className="p-2">Result</th>
                                <th className="p-2">Time</th>
                                <th className="p-2">Attempts</th>
                              </tr>
                            </thead>
                            <tbody className="text-sm">
                              {s.performanceLog.map((q, qi) => (
                                <tr key={qi} className="border-b border-gray-100 dark:border-white/5">
                                  <td className="p-2 text-gray-400 text-xs">{qi + 1}</td>
                                  <td className="p-2 font-bold text-gray-900 dark:text-gray-200 text-xs">{q.questionTitle}</td>
                                  <td className="p-2 text-xs text-gray-500 dark:text-gray-400">{q.category}</td>
                                  <td className="p-2">
                                    {q.correct ? (
                                      <span className="inline-flex items-center text-[#39ff14] text-xs font-bold"><CheckCircle size={12} className="mr-1" />Correct</span>
                                    ) : (
                                      <span className="inline-flex items-center text-red-400 text-xs font-bold"><XCircle size={12} className="mr-1" />Incorrect</span>
                                    )}
                                  </td>
                                  <td className="p-2 text-xs tabular-nums text-gray-500 dark:text-gray-400">{q.timeSeconds}s</td>
                                  <td className="p-2 text-xs tabular-nums text-gray-500 dark:text-gray-400">{q.attempts}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </>
                    ) : (
                      <p className="text-xs text-gray-400 italic">Detailed question log not available for this submission.</p>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
