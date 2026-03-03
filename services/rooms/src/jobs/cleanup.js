const Room = require('../models/Room');

// Auto-delete rooms with no players after 30 minutes
function startCleanupJob() {
  setInterval(async () => {
    try {
      const cutoff = new Date(Date.now() - 30 * 60 * 1000);
      const result = await Room.deleteMany({
        players: { $size: 0 },
        updatedAt: { $lt: cutoff },
      });
      if (result.deletedCount > 0) {
        console.log(`[rooms] Cleaned up ${result.deletedCount} empty room(s)`);
      }
    } catch (err) {
      console.error('[rooms] Cleanup job error:', err);
    }
  }, 5 * 60 * 1000); // run every 5 minutes
}

module.exports = { startCleanupJob };
