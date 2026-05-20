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
  const { user, logout } = useContext(AuthContext);
  const { alert, setAlert, clearAlert } = useContext(SocketContext);
  const [stats, setStats] = useState(null);
  const [tracking, setTracking] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [lastAnalysis, setLastAnalysis] = useState(new Date());
  const [analysisIntervalTime, setAnalysisIntervalTime] = useState(5); // Auto-analysis interval in minutes

  // Modal states
  const [activeModal, setActiveModal] = useState(null); // 'activity' | 'interventions' | 'focus' | null
  const [modalLoading, setModalLoading] = useState(false);
  const [modalData, setModalData] = useState([]);

  useEffect(() => {
    loadStats();

    // Refresh stats every 5 minutes
    const statsInterval = setInterval(loadStats, 5 * 60 * 1000);

    return () => {
      clearInterval(statsInterval);
    };
  }, []);

  useEffect(() => {
    if (analysisIntervalTime <= 0) return;

    console.log(`[Dashboard] Scheduling auto-analysis every ${analysisIntervalTime} minutes`);
    const analysisInterval = setInterval(() => {
      console.log('Running auto-analysis...');
      runAnalysis();
    }, analysisIntervalTime * 60 * 1000);

    return () => {
      clearInterval(analysisInterval);
    };
  }, [analysisIntervalTime]);

  // Request browser Notification permissions on mount
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  // Send system notification when alert changes
  useEffect(() => {
    if (alert) {
      console.log('[Dashboard] Alert detected. Triggering system notification.');
      if ('Notification' in window && Notification.permission === 'granted') {
        try {
          new Notification('Behavior Twin Alert', {
            body: alert.interventionMessage || 'Distraction detected. Please review your active task.',
            icon: '/favicon.ico',
            tag: 'intervention'
          });
        } catch (err) {
          console.error('[Dashboard] Failed to trigger notification:', err);
        }
      }
    }
  }, [alert]);

  const loadStats = async () => {
    try {
      const res = await API.get('/activity/stats');
      setStats(res.data);
    } catch (err) {
      console.error('Failed to load stats');
    }
  };

  const handleCardClick = async (type) => {
    setActiveModal(type);
    setModalLoading(true);
    setModalData([]);
    try {
      if (type === 'activity') {
        const res = await API.get('/activity/logs');
        setModalData(res.data);
      } else if (type === 'interventions' || type === 'focus') {
        const res = await API.get('/activity/interventions');
        setModalData(res.data);
      }
    } catch (err) {
      console.error(`Failed to fetch data for ${type} modal`, err);
    } finally {
      setModalLoading(false);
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
      .map(([name, minutes]) => ({ name, minutes }))
      .sort((a, b) => b.minutes - a.minutes)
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
            <div className="user-profile" style={{ borderRight: 'none', paddingRight: 0 }}>
              <FiUser className="user-icon" />
              <div className="user-info">
                <span className="name">{user?.name}</span>
                <span className="status">Active</span>
              </div>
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
            <span>
              Auto-Analysis: 
              <select
                value={analysisIntervalTime}
                onChange={(e) => setAnalysisIntervalTime(Number(e.target.value))}
                className="interval-select"
              >
                <option value={1}>Every 1 Minute</option>
                <option value={3}>Every 3 Minutes</option>
                <option value={5}>Every 5 Minutes</option>
                <option value={10}>Every 10 Minutes</option>
                <option value={15}>Every 15 Minutes</option>
                <option value={30}>Every 30 Minutes</option>
              </select>
            </span>
          </div>
          <div className="last-run">
            Last run: {lastAnalysis.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </div>
        </div>

        {/* Stats cards */}
        <section className="stats-container">
          <div className="glass-card stat-card clickable" onClick={() => handleCardClick('activity')}>
            <div className="stat-icon purple"><FiBarChart2 /></div>
            <div className="stat-content">
              <label>Today's Activity</label>
              <div className="value-row">
                <span className="number">{stats?.totalLogsToday || 0}</span>
                <span className="unit">logs</span>
              </div>
            </div>
          </div>

          <div className="glass-card stat-card clickable" onClick={() => handleCardClick('interventions')}>
            <div className="stat-icon blue"><FiZap /></div>
            <div className="stat-content">
              <label>AI Interventions</label>
              <div className="value-row">
                <span className="number">{stats?.interventions?.total || 0}</span>
                <span className="unit">triggered</span>
              </div>
            </div>
          </div>

          <div className="glass-card stat-card clickable" onClick={() => handleCardClick('focus')}>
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
                    <Bar dataKey="minutes" fill="url(#colorBar)" radius={[10, 10, 10, 10]} maxBarSize={30} />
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

      {/* Modal overlays */}
      {activeModal && (
        <div className="detail-modal-overlay" onClick={() => setActiveModal(null)}>
          <div className="detail-modal-card" onClick={(e) => e.stopPropagation()}>
            <button className="detail-modal-close" onClick={() => setActiveModal(null)}>
              <FiX />
            </button>
            
            {activeModal === 'activity' && (
              <>
                <div className="detail-modal-header">
                  <div className="detail-modal-icon-wrapper purple">
                    <FiBarChart2 />
                  </div>
                  <div>
                    <h3>Today's Activities</h3>
                    <p className="detail-modal-subtitle">All logged window and application states for today</p>
                  </div>
                </div>
                
                <div className="detail-modal-body">
                  {modalLoading ? (
                    <div className="modal-loading-wrapper">
                      <div className="loading-spinner"></div>
                      <span>Fetching logs...</span>
                    </div>
                  ) : modalData.length === 0 ? (
                    <div className="modal-empty-state">
                      <FiActivity />
                      <p>No logged activities found for today.</p>
                    </div>
                  ) : (
                    <div className="activity-logs-table-wrapper">
                      <table className="activity-logs-table">
                        <thead>
                          <tr>
                            <th>Time</th>
                            <th>Application</th>
                            <th>Window Title</th>
                          </tr>
                        </thead>
                        <tbody>
                          {modalData.map((log) => (
                            <tr key={log._id}>
                              <td className="log-time">
                                {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                              </td>
                              <td className="log-app">{log.appName}</td>
                              <td className="log-title">{log.windowTitle || '-'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </>
            )}

            {activeModal === 'interventions' && (
              <>
                <div className="detail-modal-header">
                  <div className="detail-modal-icon-wrapper blue">
                    <FiZap />
                  </div>
                  <div>
                    <h3>AI Interventions</h3>
                    <p className="detail-modal-subtitle">Log of triggered AI behavior corrections</p>
                  </div>
                </div>
                
                <div className="detail-modal-body">
                  {modalLoading ? (
                    <div className="modal-loading-wrapper">
                      <div className="loading-spinner"></div>
                      <span>Loading interventions...</span>
                    </div>
                  ) : modalData.length === 0 ? (
                    <div className="modal-empty-state">
                      <FiZap />
                      <p>No interventions have been triggered yet.</p>
                    </div>
                  ) : (
                    <div className="interventions-list">
                      {modalData.map((item) => (
                        <div key={item._id} className="intervention-item">
                          <div className="intervention-item-header">
                            <span className="intervention-time">
                              {new Date(item.createdAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                            </span>
                            <span className={`status-badge ${item.userResponse}`}>
                              {item.userResponse.charAt(0).toUpperCase() + item.userResponse.slice(1)}
                            </span>
                          </div>
                          
                          <p className="intervention-message">"{item.interventionMessage}"</p>
                          
                          <div className="intervention-meta-grid">
                            <div>
                              <span className="meta-label">Category:</span>
                              <span className="meta-val">{item.category || 'N/A'}</span>
                            </div>
                            <div>
                              <span className="meta-label">Distraction Score:</span>
                              <span className="meta-val">{(item.distractionScore * 100).toFixed(0)}%</span>
                            </div>
                          </div>
                          
                          {item.reasoning && (
                            <div className="intervention-reasoning">
                              <strong>AI Reasoning:</strong> {item.reasoning}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            {activeModal === 'focus' && (
              <>
                <div className="detail-modal-header">
                  <div className="detail-modal-icon-wrapper green">
                    <FiCheckCircle />
                  </div>
                  <div>
                    <h3>Focus Success Analysis</h3>
                    <p className="detail-modal-subtitle">Responsiveness analysis of triggered focus interventions</p>
                  </div>
                </div>
                
                <div className="detail-modal-body">
                  <div className="focus-summary-section">
                    <div className="focus-circle-gauge">
                      <span className="gauge-number">{stats?.interventions?.successRate || 0}%</span>
                      <span className="gauge-label">Success Rate</span>
                    </div>
                    
                    <div className="focus-stats-grid">
                      <div className="focus-stat-tile">
                        <span className="focus-tile-num">{stats?.interventions?.total || 0}</span>
                        <span className="focus-tile-lbl">Total Interventions</span>
                      </div>
                      <div className="focus-stat-tile success">
                        <span className="focus-tile-num">{stats?.interventions?.followed || 0}</span>
                        <span className="focus-tile-lbl">Followed (Focus Regained)</span>
                      </div>
                      <div className="focus-stat-tile danger">
                        <span className="focus-tile-num">{stats?.interventions?.ignored || 0}</span>
                        <span className="focus-tile-lbl">Ignored (Distraction Continued)</span>
                      </div>
                    </div>
                  </div>

                  <h4 className="section-title">Focus Timeline Log</h4>
                  
                  {modalLoading ? (
                    <div className="modal-loading-wrapper">
                      <div className="loading-spinner"></div>
                      <span>Loading logs...</span>
                    </div>
                  ) : modalData.length === 0 ? (
                    <div className="modal-empty-state">
                      <FiCheckCircle />
                      <p>No focus session logs available.</p>
                    </div>
                  ) : (
                    <div className="focus-log-list">
                      {modalData.map((item) => (
                        <div key={item._id} className={`focus-log-item ${item.userResponse}`}>
                          <div className="focus-log-indicator">
                            {item.userResponse === 'followed' ? <FiCheck /> : item.userResponse === 'ignored' ? <FiX /> : <FiClock />}
                          </div>
                          <div className="focus-log-info">
                            <div className="focus-log-top">
                              <span className="focus-log-time">
                                {new Date(item.createdAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                              </span>
                              <span className={`focus-log-status ${item.userResponse}`}>
                                {item.userResponse === 'followed' ? 'Success' : item.userResponse === 'ignored' ? 'Distracted' : 'No Response'}
                              </span>
                            </div>
                            <p className="focus-log-message">"{item.interventionMessage}"</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
