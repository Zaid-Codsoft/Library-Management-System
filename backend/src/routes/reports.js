import { Router } from 'express';
import { query } from '../db.js';
import { authenticate, requireRoles } from '../middleware/auth.js';

const router = Router();

router.use(authenticate, requireRoles('admin', 'librarian'));

router.get('/issued', async (_req, res) => {
  const r = await query(
    `SELECT t.*, u.name AS member_name, u.email AS member_email,
            b.title AS book_title, b.author AS book_author
     FROM transactions t
     JOIN users u ON u.user_id = t.user_id
     JOIN books b ON b.book_id = t.book_id
     WHERE t.return_date IS NULL
     ORDER BY t.due_date`
  );
  res.json({ report: 'issued_books', transactions: r.rows });
});

router.get('/overdue', async (_req, res) => {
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
  res.json({ report: 'overdue_books', transactions: r.rows });
});

router.get('/fines', async (_req, res) => {
  const r = await query(
    `SELECT COALESCE(SUM(fine), 0)::numeric AS total_fines,
            COUNT(*) FILTER (WHERE fine > 0) AS transactions_with_fine
     FROM transactions WHERE return_date IS NOT NULL`
  );
  const r2 = await query(
    `SELECT t.transaction_id, t.fine, t.return_date, u.name AS member_name, b.title AS book_title
     FROM transactions t
     JOIN users u ON u.user_id = t.user_id
     JOIN books b ON b.book_id = t.book_id
     WHERE t.fine > 0
     ORDER BY t.return_date DESC
     LIMIT 500`
  );
  res.json({
    report: 'fine_collection',
    summary: r.rows[0],
    details: r2.rows,
  });
});

router.get('/user-activity', async (_req, res) => {
  const r = await query(
    `SELECT u.user_id, u.name, u.email, u.role,
            COUNT(t.transaction_id) AS transaction_count,
            COUNT(t.transaction_id) FILTER (WHERE t.return_date IS NULL) AS active_loans
     FROM users u
     LEFT JOIN transactions t ON t.user_id = u.user_id
     GROUP BY u.user_id, u.name, u.email, u.role
     ORDER BY transaction_count DESC`
  );
  res.json({ report: 'user_activity', users: r.rows });
});

export default router;
