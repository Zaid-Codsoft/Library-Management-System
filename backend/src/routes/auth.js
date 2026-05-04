import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { body, validationResult } from 'express-validator';
import { query } from '../db.js';
import { config } from '../config.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

function signToken(user) {
  return jwt.sign(
    { userId: user.user_id, email: user.email, role: user.role, name: user.name },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  );
}

router.post(
  '/register',
  body('name').trim().notEmpty().isLength({ max: 100 }),
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 8, max: 128 }),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    const { name, email, password } = req.body;
    const hash = await bcrypt.hash(password, 10);
    try {
      const r = await query(
        `INSERT INTO users (name, email, password, role)
         VALUES ($1, $2, $3, 'member')
         RETURNING user_id, name, email, role, created_at`,
        [name, email, hash]
      );
      const user = r.rows[0];
      const token = signToken(user);
      return res.status(201).json({ user, token });
    } catch (e) {
      if (e.code === '23505') {
        return res.status(409).json({ error: 'Email already registered' });
      }
      console.error(e);
      return res.status(500).json({ error: 'Registration failed' });
    }
  }
);

router.post(
  '/login',
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty(),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    const { email, password } = req.body;
    const r = await query(
      `SELECT user_id, name, email, password, role, created_at FROM users WHERE email = $1`,
      [email]
    );
    const user = r.rows[0];
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    delete user.password;
    const token = signToken(user);
    res.json({ user, token });
  }
);

router.get('/me', authenticate, async (req, res) => {
  const r = await query(
    `SELECT user_id, name, email, role, created_at FROM users WHERE user_id = $1`,
    [req.user.userId]
  );
  const user = r.rows[0];
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({ user });
});

export default router;
