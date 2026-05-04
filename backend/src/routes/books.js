import { Router } from 'express';
import { body, param, query as qval, validationResult } from 'express-validator';
import { query } from '../db.js';
import { authenticate, requireRoles } from '../middleware/auth.js';

const router = Router();

const listSql = `
  SELECT b.book_id, b.title, b.author, b.total_copies, b.available_copies, b.created_at,
         c.category_id, c.category_name
  FROM books b
  LEFT JOIN categories c ON c.category_id = b.category_id
`;

router.get(
  '/',
  authenticate,
  qval('search').optional().isString(),
  qval('category_id').optional().isInt(),
  async (req, res) => {
    const { search, category_id } = req.query;
    const conditions = [];
    const params = [];
    let n = 1;
    if (search && String(search).trim()) {
      conditions.push(
        `(LOWER(b.title) LIKE $${n} OR LOWER(b.author) LIKE $${n} OR LOWER(COALESCE(c.category_name, '')) LIKE $${n})`
      );
      params.push(`%${String(search).trim().toLowerCase()}%`);
      n++;
    }
    if (category_id) {
      conditions.push(`b.category_id = $${n++}`);
      params.push(Number(category_id));
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const r = await query(
      `${listSql} ${where} ORDER BY b.title`,
      params
    );
    res.json({ books: r.rows });
  }
);

router.get('/:id', authenticate, param('id').isInt(), async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  const r = await query(`${listSql} WHERE b.book_id = $1`, [Number(req.params.id)]);
  const book = r.rows[0];
  if (!book) return res.status(404).json({ error: 'Book not found' });
  res.json({ book });
});

router.post(
  '/',
  authenticate,
  requireRoles('admin', 'librarian'),
  body('title').trim().notEmpty().isLength({ max: 200 }),
  body('author').trim().notEmpty().isLength({ max: 100 }),
  body('category_id').optional({ nullable: true }).isInt(),
  body('total_copies').isInt({ min: 1 }),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const { title, author, category_id, total_copies } = req.body;
    const tc = Number(total_copies);
    const r = await query(
      `INSERT INTO books (title, author, category_id, total_copies, available_copies)
       VALUES ($1, $2, $3, $4, $4)
       RETURNING book_id, title, author, category_id, total_copies, available_copies, created_at`,
      [title, author, category_id ?? null, tc]
    );
    const book = r.rows[0];
    const join = await query(`${listSql} WHERE b.book_id = $1`, [book.book_id]);
    res.status(201).json({ book: join.rows[0] });
  }
);

router.put(
  '/:id',
  authenticate,
  requireRoles('admin', 'librarian'),
  param('id').isInt(),
  body('title').optional().trim().notEmpty(),
  body('author').optional().trim().notEmpty(),
  body('category_id').optional({ nullable: true }).isInt(),
  body('total_copies').optional().isInt({ min: 0 }),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const id = Number(req.params.id);
    const cur = await query(
      `SELECT total_copies, available_copies FROM books WHERE book_id = $1`,
      [id]
    );
    if (!cur.rows[0]) return res.status(404).json({ error: 'Book not found' });
    let { total_copies, available_copies } = cur.rows[0];
    const metaFields = [];
    const metaVals = [];
    let mi = 1;
    if (req.body.title !== undefined) {
      metaFields.push(`title = $${mi++}`);
      metaVals.push(req.body.title);
    }
    if (req.body.author !== undefined) {
      metaFields.push(`author = $${mi++}`);
      metaVals.push(req.body.author);
    }
    if (req.body.category_id !== undefined) {
      metaFields.push(`category_id = $${mi++}`);
      metaVals.push(req.body.category_id);
    }
    if (metaFields.length) {
      metaVals.push(id);
      await query(
        `UPDATE books SET ${metaFields.join(', ')} WHERE book_id = $${mi}`,
        metaVals
      );
    }
    if (req.body.total_copies !== undefined) {
      const newTotal = Number(req.body.total_copies);
      const outOnLoan = total_copies - available_copies;
      if (newTotal < outOnLoan) {
        return res.status(400).json({
          error: `Cannot set total below copies currently issued (${outOnLoan})`,
        });
      }
      available_copies = newTotal - outOnLoan;
      total_copies = newTotal;
      await query(
        `UPDATE books SET total_copies = $1, available_copies = $2 WHERE book_id = $3`,
        [total_copies, available_copies, id]
      );
    }
    const join = await query(`${listSql} WHERE b.book_id = $1`, [id]);
    res.json({ book: join.rows[0] });
  }
);

router.delete(
  '/:id',
  authenticate,
  requireRoles('admin', 'librarian'),
  param('id').isInt(),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const id = Number(req.params.id);
    const open = await query(
      `SELECT 1 FROM transactions WHERE book_id = $1 AND return_date IS NULL LIMIT 1`,
      [id]
    );
    if (open.rows.length) {
      return res.status(400).json({ error: 'Cannot delete book with active loans' });
    }
    const r = await query(`DELETE FROM books WHERE book_id = $1 RETURNING book_id`, [id]);
    if (!r.rows[0]) return res.status(404).json({ error: 'Book not found' });
    res.json({ ok: true });
  }
);

export default router;
