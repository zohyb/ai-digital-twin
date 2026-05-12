import { useState, useEffect, useContext } from 'react';
import { AuthContext } from '../context/AuthContext';
import { SocketContext } from '../context/SocketContext';
import API from '../services/api';
import { BarChart, Bar, XAxis, YAxis, Tooltip, PieChart, Pie, Cell, ResponsiveContainer, CartesianGrid } from 'recharts';
import {
  FiActivity, FiZap, FiCheckCircle, FiLogOut, FiSettings,
  FiPlay, FiSquare, FiBarChart2, FiPieChart, FiUser,
  FiAlertTriangle, FiCheck, FiX, FiClock
} from 'react-icons/fi';
import './Dashboard.css';

const COLORS = ['#7c5cfc', '#a855f7', '#06b6d4', '#f59e0b', '#ef4444', '#10b981', '#ec4899'];

export default function Dashboard() {
  const { user, logout, updateMode } = useContext(AuthContext);
  const { alert, setAlert, clearAlert } = useContext(SocketContext);
  const [stats, setStats] = useState(null);
  const [tracking, setTracking] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [showModes, setShowModes] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [lastAnalysis, setLastAnalysis] = useState(new Date());

  useEffect(() => {
    loadStats();

    // Auto-analysis every 30 minutes
    const analysisInterval = setInterval(() => {
      console.log('Running auto-analysis...');
      runAnalysis();
    }, 5 * 60 * 1000);

    // Refresh stats every 5 minutes
    const statsInterval = setInterval(loadStats, 5 * 60 * 1000);

    return () => {
      clearInterval(analysisInterval);
      clearInterval(statsInterval);
    };
  }, []);

  const loadStats = async () => {
    try {
      const res = await API.get('/activity/stats');
      setStats(res.data);
    } catch (err) {
      console.error('Failed to load stats');
    }
  };

  const toggleTracking = async () => {
    try {
      if (tracking) {
        await API.post('/activity/stop');
      } else {
        await API.post('/activity/start');
      }
      setTracking(!tracking);
    } catch (err) {
      console.error('Tracking toggle failed');
    }
  };

  const runAnalysis = async () => {
    if (analyzing) return;
    setAnalyzing(true);
    console.log('[Dashboard] Starting analysis...');
    try {
      const res = await API.post('/activity/analyze');
      const result = res.data;
      console.log('[Dashboard] Analysis Result:', result);

      // Manually trigger alert if intervention is in the response
      if (result && result.interventionTriggered) {
        console.log('[Dashboard] Intervention triggered! Setting alert...');
        setAlert(result);
      } else {
        console.log('[Dashboard] No intervention needed.');
      }

      setLastAnalysis(new Date());
      loadStats();
    } catch (err) {
      console.error('[Dashboard] Analysis failed:', err);
    }
    setAnalyzing(false);
  };

  const respondToAlert = async (response) => {
    try {
      if (alert?.id) {
        await API.put(`/activity/intervention/${alert.id}`, { response });
        loadStats();
      }
    } catch (err) {
      console.error('Failed to respond to alert');
    }
    clearAlert();
  };

  const appData = stats?.appUsage
    ? Object.entries(stats.appUsage)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 7)
    : [];

  const interventionData = stats?.interventions
    ? [
      { name: 'Followed', value: stats.interventions.followed },
      { name: 'Ignored', value: stats.interventions.ignored },
      { name: 'Pending', value: Math.max(0, stats.interventions.total - stats.interventions.followed - stats.interventions.ignored) }
    ].filter(d => d.value > 0)
    : [];

  return (
    <div className="dashboard">
      <div className="bg-glow"></div>

      {/* Alert popup */}
      {alert && (
        <div className="alert-overlay">
          <div className="alert-modal">
            <div className="alert-header">
              <FiAlertTriangle className="alert-icon" />
              <h3>Intervention Required</h3>
            </div>
            <div className="alert-body">
              <p className="alert-msg">{alert.interventionMessage}</p>
              <div className="distraction-meter">
                <div className="meter-label">
                  <span>Distraction Level</span>
                  <span>{(alert.distractionScore * 100).toFixed(0)}%</span>
                </div>
                <div className="meter-bar">
                  <div
                    className="meter-fill"
                    style={{ width: `${alert.distractionScore * 100}%` }}
                  ></div>
                </div>
              </div>
            </div>
            <div className="alert-footer">
              <button onClick={() => respondToAlert('followed')} className="btn-alert-success">
                <FiCheck /> I'm back to work
              </button>
              <button onClick={() => respondToAlert('ignored')} className="btn-alert-dim">
                <FiX /> Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Navbar */}
      <nav className="glass-nav">
        <div className="nav-container">
          <div className="brand">
            <div className="logo-icon"><FiActivity /></div>
            <div className="brand-text">
              <h1>Behavior Twin</h1>
              <span>AI Productivity Agent</span>
            </div>
          </div>

          <div className="nav-actions">
            <div className="user-profile">
              <FiUser className="user-icon" />
              <div className="user-info">
                <span className="name">{user?.name}</span>
                <span className="status">Active</span>
              </div>
            </div>

            <div
              className="custom-dropdown"
              onMouseEnter={() => setShowModes(true)}
              onMouseLeave={() => setShowModes(false)}
            >
              <div className="dropdown-trigger" onClick={() => setShowModes(!showModes)}>
                <FiSettings className={showModes ? 'spin' : ''} />
                <span>{user?.interventionMode || 'Soft'} Mode</span>
                <FiActivity className="chevron" />
              </div>

              {showModes && (
                <div className="dropdown-list">
                  {['Soft', 'Strict', 'Silent'].map((mode) => (
                    <div
                      key={mode}
                      className={`dropdown-item ${user?.interventionMode === mode ? 'active' : ''}`}
                      onClick={() => { updateMode(mode); setShowModes(false); }}
                    >
                      <span className={`dot ${mode.toLowerCase()}`}></span>
                      {mode} Mode
                      {user?.interventionMode === mode && <FiCheck className="check" />}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button onClick={logout} className="btn-icon-logout" title="Logout">
              <FiLogOut color='red' />
            </button>
          </div>
        </div>
      </nav>

      {/* Main content */}
      <main className="dashboard-main">
        <header className="page-header">
          <div>
            <h2>Dashboard Overview</h2>
            <p>Real-time tracking and behavior analysis</p>
          </div>

          <div className="main-controls">
            <button
              onClick={toggleTracking}
              className={`control-btn ${tracking ? 'tracking' : 'idle'}`}
            >
              {tracking ? <><FiSquare /> Stop Tracking</> : <><FiPlay /> Start Tracking</>}
            </button>
            <button
              onClick={runAnalysis}
              className="control-btn analyze"
              disabled={analyzing}
            >
              {analyzing ? 'Analyzing...' : <><FiZap /> Run AI Analysis</>}
            </button>
          </div>
        </header>

        {/* Auto-analysis Indicator */}
        <div className="auto-analysis-bar">
          <div className="indicator">
            <FiClock className="pulse" />
            <span>Auto-Analysis: <b>Enabled (Every 5m)</b></span>
          </div>
          <div className="last-run">
            Last run: {lastAnalysis.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </div>
        </div>

        {/* Stats cards */}
        <section className="stats-container">
          <div className="glass-card stat-card">
            <div className="stat-icon purple"><FiBarChart2 /></div>
            <div className="stat-content">
              <label>Today's Activity</label>
              <div className="value-row">
                <span className="number">{stats?.totalLogsToday || 0}</span>
                <span className="unit">logs</span>
              </div>
            </div>
          </div>

          <div className="glass-card stat-card">
            <div className="stat-icon blue"><FiZap /></div>
            <div className="stat-content">
              <label>AI Interventions</label>
              <div className="value-row">
                <span className="number">{stats?.interventions?.total || 0}</span>
                <span className="unit">triggered</span>
              </div>
            </div>
          </div>

          <div className="glass-card stat-card">
            <div className="stat-icon green"><FiCheckCircle /></div>
            <div className="stat-content">
              <label>Focus Success Rate</label>
              <div className="value-row">
                <span className="number">{stats?.interventions?.successRate || 0}</span>
                <span className="unit">%</span>
              </div>
              <div className="progress-mini">
                <div className="progress-fill" style={{ width: `${stats?.interventions?.successRate || 0}%` }}></div>
              </div>
            </div>
          </div>
        </section>

        {/* Charts Section */}
        <section className="charts-section">
          <div className="glass-card chart-container">
            <div className="chart-header">
              <FiBarChart2 />
              <h3>Application Usage Breakdown</h3>
            </div>
            <div className="chart-wrapper">
              {appData.length > 0 ? (
                <ResponsiveContainer width="100%" height={320}>
                  <BarChart data={appData} margin={{ top: 20, right: 30, left: 0, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.05)" />
                    <XAxis
                      dataKey="name"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#888', fontSize: 10 }}
                      dy={10}
                      interval={0}
                      tickFormatter={(value) => value.length > 10 ? `${value.substring(0, 8)}...` : value}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#888', fontSize: 12 }}
                    />
                    <Tooltip
                      contentStyle={{
                        background: 'rgba(20, 20, 30, 0.9)',
                        backdropFilter: 'blur(10px)',
                        border: '1px solid rgba(255,255,255,0.1)',
                        borderRadius: '14px',
                        boxShadow: '0 10px 30px rgba(0,0,0,0.5)'
                      }}
                      itemStyle={{ color: '#fff', fontWeight: 600 }}
                      cursor={{ fill: 'rgba(255, 255, 255, 0.03)' }}
                    />
                    <Bar dataKey="count" fill="url(#colorBar)" radius={[10, 10, 10, 10]} maxBarSize={30} />
                    <defs>
                      <linearGradient id="colorBar" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#7c5cfc" stopOpacity={1} />
                        <stop offset="100%" stopColor="#a855f7" stopOpacity={0.8} />
                      </linearGradient>
                    </defs>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="empty-state">
                  <FiActivity />
                  <p>No activity logs found for today.</p>
                </div>
              )}
            </div>
          </div>

          <div className="glass-card chart-container">
            <div className="chart-header">
              <FiPieChart />
              <h3>Response Efficiency</h3>
            </div>
            <div className="chart-wrapper">
              {interventionData.length > 0 ? (
                <ResponsiveContainer width="100%" height={320}>
                  <PieChart>
                    <Pie
                      data={interventionData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={8}
                      stroke="none"
                      onMouseEnter={(_, index) => setActiveIndex(index)}
                      onMouseLeave={() => setActiveIndex(-1)}
                    >
                      {interventionData.map((_, i) => (
                        <Cell
                          key={i}
                          fill={COLORS[i % COLORS.length]}
                          style={{
                            filter: activeIndex === i ? 'brightness(0.7)' : 'none',
                            transition: 'all 0.3s ease',
                            cursor: 'pointer'
                          }}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        background: 'rgba(20, 20, 30, 0.9)',
                        backdropFilter: 'blur(10px)',
                        border: '1px solid rgba(255,255,255,0.1)',
                        borderRadius: '14px',
                        boxShadow: '0 10px 30px rgba(0,0,0,0.5)'
                      }}
                      itemStyle={{ color: '#fff' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="empty-state">
                  <FiActivity />
                  <p>No intervention data yet.</p>
                </div>
              )}
              <div className="pie-legend">
                {interventionData.map((d, i) => (
                  <div key={i} className="legend-item">
                    <span className="dot" style={{ background: COLORS[i % COLORS.length] }}></span>
                    <span className="label">{d.name}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
