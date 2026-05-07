const activeWin = require('active-win');
const ActivityLog = require('../models/ActivityLog');

let trackingInterval = null;

function startTracking(userId) {
  if (trackingInterval) return;

  console.log(`[Tracker] Started for user: ${userId}`);

  trackingInterval = setInterval(async () => {
    try {
      const win = await activeWin();
      if (!win) return;

      const log = new ActivityLog({
        userId,
        appName: win.owner.name,
        windowTitle: win.title
      });
      await log.save();

      console.log(`[Tracker] Logged: ${win.owner.name}`);
    } catch (err) {
      console.error('[Tracker] Error:', err.message);
    }
  }, 10000); // 10 seconds for testing
}

function stopTracking() {
  if (trackingInterval) {
    clearInterval(trackingInterval);
    trackingInterval = null;
    console.log('[Tracker] Stopped');
  }
}

module.exports = { startTracking, stopTracking };
