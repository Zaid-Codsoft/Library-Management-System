import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { body, param, validationResult } from 'express-validator';
import { query } from '../db.js';
import { authenticate, requireRoles } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/', requireRoles('admin', 'librarian'), async (req, res) => {
  const r = await query(
    `SELECT user_id, name, email, role, created_at FROM users ORDER BY user_id`
  );
  res.json({ users: r.rows });
});

router.post(
  '/',
  requireRoles('admin'),
  body('name').trim().notEmpty().isLength({ max: 100 }),
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 8, max: 128 }),
  body('role').isIn(['admin', 'librarian', 'member']),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const { name, email, password, role } = req.body;
    const hash = await bcrypt.hash(password, 10);
    try {
      const r = await query(
        `INSERT INTO users (name, email, password, role)
         VALUES ($1, $2, $3, $4)
         RETURNING user_id, name, email, role, created_at`,
        [name, email, hash, role]
      );
      res.status(201).json({ user: r.rows[0] });
    } catch (e) {
      if (e.code === '23505') return res.status(409).json({ error: 'Email already exists' });
      throw e;
    }
  }
);

router.put(
  '/:id',
  requireRoles('admin'),
  param('id').isInt(),
  body('name').optional().trim().notEmpty(),
  body('email').optional().isEmail().normalizeEmail(),
  body('password').optional().isLength({ min: 8, max: 128 }),
  body('role').optional().isIn(['admin', 'librarian', 'member']),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const id = Number(req.params.id);
    if (id === req.user.userId && req.body.role && req.body.role !== req.user.role) {
      return res.status(400).json({ error: 'Cannot change your own role this way' });
    }
    const fields = [];
    const vals = [];
    let n = 1;
    if (req.body.name !== undefined) {
      fields.push(`name = $${n++}`);
      vals.push(req.body.name);
    }
    if (req.body.email !== undefined) {
      fields.push(`email = $${n++}`);
      vals.push(req.body.email);
    }
    if (req.body.password) {
      fields.push(`password = $${n++}`);
      vals.push(await bcrypt.hash(req.body.password, 10));
    }
    if (req.body.role !== undefined) {
      fields.push(`role = $${n++}`);
      vals.push(req.body.role);
    }
    if (fields.length === 0) return res.status(400).json({ error: 'No fields to update' });
    vals.push(id);
    try {
      const r = await query(
        `UPDATE users SET ${fields.join(', ')} WHERE user_id = $${n}
         RETURNING user_id, name, email, role, created_at`,
        vals
      );
      if (!r.rows[0]) return res.status(404).json({ error: 'User not found' });
      res.json({ user: r.rows[0] });
    } catch (e) {
      if (e.code === '23505') return res.status(409).json({ error: 'Email already exists' });
      throw e;
    }
  }
);

router.delete('/:id', requireRoles('admin'), param('id').isInt(), async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  const id = Number(req.params.id);
  if (id === req.user.userId) {
    return res.status(400).json({ error: 'Cannot delete your own account' });
  }
  const r = await query(`DELETE FROM users WHERE user_id = $1 RETURNING user_id`, [id]);
  if (!r.rows[0]) return res.status(404).json({ error: 'User not found' });
  res.json({ ok: true });
});

export default router;
