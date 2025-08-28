const redis = require('redis');

// Create Redis client
const client = redis.createClient({
  host: process.env.REDIS_HOST || 'localhost',
  port: process.env.REDIS_PORT || 6379,
});

client.on('error', (err) => {
  console.error('Redis Error:', err);
});

// Connect to Redis
(async () => {
  await client.connect();
  console.log('Redis connected successfully');
})();

// Export the client and any needed commands
module.exports = {
  client,
  // Redis v4+ commands are already promise-based
  hgetAsync: client.hGet.bind(client),
  hexistsAsync: client.hExists.bind(client),
  hsetAsync: client.hSet.bind(client),
  getAsync: client.get.bind(client),
  setexAsync: client.setEx.bind(client),
  incrAsync: client.incr.bind(client),
  keysAsync: client.keys.bind(client),
  setAsync: client.set.bind(client),
};