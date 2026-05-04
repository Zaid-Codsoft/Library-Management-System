import { Router } from 'express';
import { body, param, validationResult } from 'express-validator';
import { query } from '../db.js';
import { authenticate, requireRoles } from '../middleware/auth.js';

const router = Router();

router.get('/', authenticate, async (_req, res) => {
  const r = await query(
    `SELECT category_id, category_name FROM categories ORDER BY category_name`
  );
  res.json({ categories: r.rows });
});

router.post(
  '/',
  authenticate,
  requireRoles('admin'),
  body('category_name').trim().notEmpty().isLength({ max: 100 }),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    try {
      const r = await query(
        `INSERT INTO categories (category_name) VALUES ($1) RETURNING category_id, category_name`,
        [req.body.category_name]
      );
      res.status(201).json({ category: r.rows[0] });
    } catch (e) {
      if (e.code === '23505') return res.status(409).json({ error: 'Category already exists' });
      throw e;
    }
  }
);

router.put(
  '/:id',
  authenticate,
  requireRoles('admin'),
  param('id').isInt(),
  body('category_name').trim().notEmpty(),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const r = await query(
      `UPDATE categories SET category_name = $1 WHERE category_id = $2
       RETURNING category_id, category_name`,
      [req.body.category_name, Number(req.params.id)]
    );
    if (!r.rows[0]) return res.status(404).json({ error: 'Category not found' });
    res.json({ category: r.rows[0] });
  }
);

router.delete('/:id', authenticate, requireRoles('admin'), param('id').isInt(), async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  const r = await query(`DELETE FROM categories WHERE category_id = $1 RETURNING category_id`, [
    Number(req.params.id),
  ]);
  if (!r.rows[0]) return res.status(404).json({ error: 'Category not found' });
  res.json({ ok: true });
});

export default router;
