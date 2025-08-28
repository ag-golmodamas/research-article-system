const User = require('../models/User');
const { hexistsAsync, hsetAsync } = require('../config/redis');
const jwt = require('jsonwebtoken');

// Helper function to generate JWT token
const generateToken = (userId) => {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '1h' });
};

exports.signup = async (req, res) => {
  try {
    const { username, name, email, password, department } = req.body;

    // Validate input
    if (!username || !name || !email || !password || !department) {
      return res.status(400).json({ message: 'All fields are required' });
    }

    // Check if username exists in Redis
    const usernameExists = await hexistsAsync('usernames', username);
    if (usernameExists === 1) {
      return res.status(409).json({ message: 'Username already taken' });
    }

    // Create new user
    const user = new User({ username, name, email, password, department });
    await user.save();

    // Add username to Redis
    await hsetAsync('usernames', username, 1);

    // Generate token
    const token = generateToken(user._id);

    res.status(201).json({ 
      message: 'User registered successfully', 
      user_id: user._id,
      token 
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: error.message });
    }
    res.status(500).json({ message: 'Server error' });
  }
};

exports.login = async (req, res) => {
  try {
    const { username, password } = req.body;

    // Validate input
    if (!username || !password) {
      return res.status(400).json({ message: 'Username and password are required' });
    }

    // Find user
    const user = await User.findOne({ username });
    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    // Check password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    // Generate token
    const token = generateToken(user._id);

    res.status(200).json({ 
      message: 'Login successful', 
      user_id: user._id,
      token
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};