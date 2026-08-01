import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Student from '../models/Student.js'; // Ensure Student model is compiled
import Teacher from '../models/Teacher.js'; // Ensure Teacher model is compiled

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET || 'smartattend_super_secret_jwt_token_key_12345', {
    expiresIn: '30d'
  });
};

// Login user and return token + details
export const login = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: 'Please provide email and password' });
  }

  try {
    const user = await User.findOne({ email }).populate('referenceId');

    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const token = generateToken(user._id);

    res.json({
      _id: user._id,
      email: user.email,
      role: user.role,
      reference: user.referenceId,
      token
    });
  } catch (error) {
    console.error('Login Error:', error);
    res.status(500).json({ message: 'Server error during login', error: error.message });
  }
};

// Get current user profile
export const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).populate('referenceId');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json(user);
  } catch (error) {
    console.error('GetProfile Error:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};
