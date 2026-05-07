const express = require('express');
const User = require('../models/User');
const { makeToken, verifyToken } = require('../utils/auth');

const router = express.Router();

// Register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    
    let user = await User.findOne({ email });
    if (user) return res.status(400).json({ error: 'User already exists' });

    user = new User({ name, email, password });
    await user.save();

    const token = makeToken(user._id);
    res.status(201).json({ token, user: { id: user._id, name, email, interventionMode: 'Soft' } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    const user = await User.findOne({ email });
    if (!user || !(await user.comparePassword(password))) {
      return res.status(400).json({ error: 'Invalid credentials' });
    }

    const token = makeToken(user._id);
    res.json({ token, user: { id: user._id, name: user.name, email: user.email, interventionMode: user.interventionMode } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get profile
router.get('/me', verifyToken, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('-password');
    res.json({ id: user._id, name: user.name, email: user.email, interventionMode: user.interventionMode });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update mode
router.put('/mode', verifyToken, async (req, res) => {
  try {
    const { mode } = req.body;
    await User.findByIdAndUpdate(req.userId, { interventionMode: mode });
    res.json({ message: 'Mode updated', mode });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
