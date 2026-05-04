import { Router } from 'express';
import { query } from '../db.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.get('/stats', authenticate, async (req, res) => {
  const role = req.user.role;
  const today = new Date().toISOString().slice(0, 10);

  const books = await query(
    `SELECT COUNT(*)::int AS total_books,
            COALESCE(SUM(available_copies), 0)::int AS available_copies
     FROM books`
  );

  const members = await query(
    `SELECT COUNT(*)::int AS c FROM users WHERE role = 'member'`
  );

  const issued = await query(
    `SELECT COUNT(*)::int AS c FROM transactions WHERE return_date IS NULL`
  );

  const overdue = await query(
    `SELECT COUNT(*)::int AS c FROM transactions WHERE return_date IS NULL AND due_date < $1`,
    [today]
  );

  const fines = await query(
    `SELECT COALESCE(SUM(fine), 0)::numeric AS total FROM transactions WHERE return_date IS NOT NULL AND fine > 0`
  );

  let myActive = { rows: [{ c: 0 }] };
  let myFines = { rows: [{ total: 0 }] };
  if (role === 'member') {
    myActive = await query(
      `SELECT COUNT(*)::int AS c FROM transactions WHERE user_id = $1 AND return_date IS NULL`,
      [req.user.userId]
    );
    myFines = await query(
      `SELECT COALESCE(SUM(fine), 0)::numeric AS total FROM transactions WHERE user_id = $1 AND return_date IS NOT NULL`,
      [req.user.userId]
    );
  }

  res.json({
    books: books.rows[0],
    members: members.rows[0].c,
    activeLoans: issued.rows[0].c,
    overdueCount: overdue.rows[0].c,
    totalFinesCollected: fines.rows[0].total,
    ...(role === 'member' && {
      myActiveLoans: myActive.rows[0].c,
      myTotalFinesPaid: myFines.rows[0].total,
    }),
  });
});

export default router;
