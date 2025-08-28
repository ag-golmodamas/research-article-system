const Paper = require('../models/Paper');
const { keysAsync, getAsync, setAsync } = require('../config/redis');
const cron = require('node-cron');

const syncViews = async () => {
  try {
    // Get all paper view keys from Redis
    const keys = await keysAsync('paper_views:*');
    
    for (const key of keys) {
      const paperId = key.split(':')[1];
      const views = await getAsync(key);
      
      if (views && parseInt(views, 10) > 0) {
        // Update MongoDB
        await Paper.findByIdAndUpdate(paperId, { 
          $inc: { views: parseInt(views, 10) } 
        });
        
        // Reset Redis counter
        await setAsync(key, '0');
      }
    }
    
    console.log('View counts synced successfully');
  } catch (error) {
    console.error('Error syncing view counts:', error);
  }
};

// Schedule sync every 10 minutes
cron.schedule('*/10 * * * *', syncViews);

module.exports = syncViews;