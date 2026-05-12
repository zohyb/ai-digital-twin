const express = require('express');
const ActivityLog = require('../models/ActivityLog');
const Intervention = require('../models/Intervention');
const User = require('../models/User');
const { verifyToken } = require('../utils/auth');
const { startTracking, stopTracking } = require('../services/tracker');
const { analyzeActivity } = require('../services/aiService');
const { sendAlert } = require('../config/socket');

const router = express.Router();

// Start tracking
router.post('/start', verifyToken, (req, res) => {
  startTracking(req.userId);
  res.json({ message: 'Tracking started' });
});

// Stop tracking
router.post('/stop', verifyToken, (req, res) => {
  stopTracking();
  res.json({ message: 'Tracking stopped' });
});

// Get logs
router.get('/logs', verifyToken, async (req, res) => {
  try {
    const logs = await ActivityLog.find({ userId: req.userId }).sort({ timestamp: -1 }).limit(100);
    res.json(logs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Analyze behavior
router.post('/analyze', verifyToken, async (req, res) => {
  console.log(`[Analyze] Request received from user: ${req.userId}`);
  try {
    const fifteenMinAgo = new Date(Date.now() - 15 * 60 * 1000);
    const logs = await ActivityLog.find({ userId: req.userId, timestamp: { $gte: fifteenMinAgo } }).sort({ timestamp: -1 });

    if (logs.length === 0) {
      return res.json({ message: 'No recent activity to analyze.' });
    }

    const user = await User.findById(req.userId);
    const mode = user?.interventionMode || 'Soft';

    const result = await analyzeActivity(logs, mode);

    if (result && result.interventionTriggered) {
      console.log(`[Intervention] Triggered for user ${req.userId}: ${result.interventionMessage}`);
      const intervention = new Intervention({
        userId: req.userId,
        ...result
      });
      const saved = await intervention.save();
      const finalResult = { ...result, id: saved._id };
      sendAlert(req.userId, finalResult);
      return res.json(finalResult);
    } else {
      console.log(`[Analysis] Complete for user ${req.userId}, no intervention triggered.`);
    }

    res.json(result || { message: 'Analysis complete, no issues found' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Respond to intervention
router.put('/intervention/:id', verifyToken, async (req, res) => {
  try {
    const { response } = req.body;
    await Intervention.findByIdAndUpdate(req.params.id, {
      userResponse: response,
      respondedAt: new Date()
    });
    res.json({ message: 'Response recorded' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get interventions
router.get('/interventions', verifyToken, async (req, res) => {
  try {
    const list = await Intervention.find({ userId: req.userId }).sort({ createdAt: -1 }).limit(50);
    res.json(list);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Dashboard stats
router.get('/stats', verifyToken, async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const logs = await ActivityLog.find({ userId: req.userId, timestamp: { $gte: today } });
    const interventions = await Intervention.find({ userId: req.userId });

    const appCounts = {};
    logs.forEach(l => {
      appCounts[l.appName] = (appCounts[l.appName] || 0) + 1;
    });

    let followed = 0, ignored = 0, total = interventions.length;
    interventions.forEach(i => {
      if (i.userResponse === 'followed') followed++;
      if (i.userResponse === 'ignored') ignored++;
    });

    res.json({
      totalLogsToday: logs.length,
      appUsage: appCounts,
      interventions: { total, followed, ignored, successRate: total > 0 ? Math.round((followed / total) * 100) : 0 }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
