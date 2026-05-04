import { Router } from 'express';
import { body, param, query as qval, validationResult } from 'express-validator';
import { pool, query } from '../db.js';
import { config } from '../config.js';
import { authenticate, requireRoles } from '../middleware/auth.js';

const router = Router();

function addDays(dateStr, days) {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

router.post(
  '/issue',
  authenticate,
  requireRoles('admin', 'librarian'),
  body('user_id').isInt(),
  body('book_id').isInt(),
  body('loan_days').optional().isInt({ min: 1, max: 90 }),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const userId = Number(req.body.user_id);
    const bookId = Number(req.body.book_id);
    const loanDays = req.body.loan_days ?? config.defaultLoanDays;
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      const book = await c.query(
        `SELECT book_id, available_copies FROM books WHERE book_id = $1 FOR UPDATE`,
        [bookId]
      );
      if (!book.rows[0] || book.rows[0].available_copies < 1) {
        await c.query('ROLLBACK');
        return res.status(400).json({ error: 'Book not available' });
      }
      const u = await c.query(`SELECT user_id, role FROM users WHERE user_id = $1`, [userId]);
      if (!u.rows[0]) {
        await c.query('ROLLBACK');
        return res.status(404).json({ error: 'User not found' });
      }
      const issueDate = new Date().toISOString().slice(0, 10);
      const dueDate = addDays(issueDate, loanDays);
      const ins = await c.query(
        `INSERT INTO transactions (user_id, book_id, issue_date, due_date)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [userId, bookId, issueDate, dueDate]
      );
      await c.query(
        `UPDATE books SET available_copies = available_copies - 1 WHERE book_id = $1`,
        [bookId]
      );
      await c.query('COMMIT');
      const full = await query(
        `SELECT t.*, u.name AS member_name, u.email AS member_email,
                b.title AS book_title, b.author AS book_author
         FROM transactions t
         JOIN users u ON u.user_id = t.user_id
         JOIN books b ON b.book_id = t.book_id
         WHERE t.transaction_id = $1`,
        [ins.rows[0].transaction_id]
      );
      res.status(201).json({ transaction: full.rows[0] });
    } catch (e) {
      await c.query('ROLLBACK');
      console.error(e);
      res.status(500).json({ error: 'Issue failed' });
    } finally {
      c.release();
    }
  }
);

router.post(
  '/return',
  authenticate,
  requireRoles('admin', 'librarian'),
  body('transaction_id').isInt(),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const tid = Number(req.body.transaction_id);
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      const tr = await c.query(
        `SELECT * FROM transactions WHERE transaction_id = $1 FOR UPDATE`,
        [tid]
      );
      const row = tr.rows[0];
      if (!row) {
        await c.query('ROLLBACK');
        return res.status(404).json({ error: 'Transaction not found' });
      }
      if (row.return_date) {
        await c.query('ROLLBACK');
        return res.status(400).json({ error: 'Already returned' });
      }
      const returnDate = new Date().toISOString().slice(0, 10);
      let fine = 0;
      if (returnDate > row.due_date) {
        const due = new Date(row.due_date);
        const ret = new Date(returnDate);
        const daysLate = Math.ceil((ret - due) / (1000 * 60 * 60 * 24));
        fine = Math.round(daysLate * config.finePerDay * 100) / 100;
      }
      await c.query(
        `UPDATE transactions SET return_date = $1, fine = $2 WHERE transaction_id = $3`,
        [returnDate, fine, tid]
      );
      await c.query(
        `UPDATE books SET available_copies = available_copies + 1 WHERE book_id = $1`,
        [row.book_id]
      );
      await c.query('COMMIT');
      const full = await query(
        `SELECT t.*, u.name AS member_name, u.email AS member_email,
                b.title AS book_title, b.author AS book_author
         FROM transactions t
         JOIN users u ON u.user_id = t.user_id
         JOIN books b ON b.book_id = t.book_id
         WHERE t.transaction_id = $1`,
        [tid]
      );
      res.json({ transaction: full.rows[0] });
    } catch (e) {
      await c.query('ROLLBACK');
      console.error(e);
      res.status(500).json({ error: 'Return failed' });
    } finally {
      c.release();
    }
  }
);

router.get('/transactions', authenticate, qval('user_id').optional().isInt(), async (req, res) => {
  const isStaff = req.user.role === 'admin' || req.user.role === 'librarian';
  let filterUser = null;
  if (!isStaff) {
    filterUser = req.user.userId;
  } else if (req.query.user_id) {
    filterUser = Number(req.query.user_id);
  }
  const params = [];
  let where = '';
  if (filterUser !== null) {
    where = 'WHERE t.user_id = $1';
    params.push(filterUser);
  }
  const r = await query(
    `SELECT t.*, u.name AS member_name, u.email AS member_email,
            b.title AS book_title, b.author AS book_author
     FROM transactions t
     JOIN users u ON u.user_id = t.user_id
     JOIN books b ON b.book_id = t.book_id
     ${where}
     ORDER BY t.issue_date DESC, t.transaction_id DESC`,
    params
  );
  res.json({ transactions: r.rows });
});

router.get(
  '/overdue',
  authenticate,
  requireRoles('admin', 'librarian'),
  async (_req, res) => {
    const today = new Date().toISOString().slice(0, 10);
    const r = await query(
      `SELECT t.*, u.name AS member_name, u.email AS member_email,
              b.title AS book_title, b.author AS book_author
       FROM transactions t
       JOIN users u ON u.user_id = t.user_id
       JOIN books b ON b.book_id = t.book_id
       WHERE t.return_date IS NULL AND t.due_date < $1
       ORDER BY t.due_date`,
      [today]
    );
    res.json({ transactions: r.rows });
  }
);

export default router;
