import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import pg from 'pg';

dotenv.config();

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

async function main() {
  const hash = (p) => bcrypt.hash(p, 10);

  const categories = ['Fiction', 'Science', 'History', 'Technology', 'Literature'];
  for (const name of categories) {
    await pool.query(
      `INSERT INTO categories (category_name) VALUES ($1)
       ON CONFLICT (category_name) DO NOTHING`,
      [name]
    );
  }

  const catRows = await pool.query(`SELECT category_id, category_name FROM categories`);
  const catByName = Object.fromEntries(catRows.rows.map((r) => [r.category_name, r.category_id]));

  const users = [
    { name: 'System Admin', email: 'admin@library.local', password: 'Admin123!', role: 'admin' },
    { name: 'Jane Librarian', email: 'librarian@library.local', password: 'Librarian123!', role: 'librarian' },
    { name: 'John Member', email: 'member@library.local', password: 'Member123!', role: 'member' },
  ];

  for (const u of users) {
    const r = await pool.query(`SELECT user_id FROM users WHERE email = $1`, [u.email]);
    if (r.rows.length) continue;
    await pool.query(
      `INSERT INTO users (name, email, password, role) VALUES ($1, $2, $3, $4)`,
      [u.name, u.email, await hash(u.password), u.role]
    );
  }

  const books = [
    { title: 'Database Systems', author: 'Ramez Elmasri', cat: 'Technology', copies: 3 },
    { title: 'Clean Code', author: 'Robert C. Martin', cat: 'Technology', copies: 2 },
    { title: '1984', author: 'George Orwell', cat: 'Fiction', copies: 5 },
    { title: 'Sapiens', author: 'Yuval Noah Harari', cat: 'History', copies: 2 },
  ];

  for (const b of books) {
    const cid = catByName[b.cat] || null;
    const ex = await pool.query(`SELECT book_id FROM books WHERE title = $1 AND author = $2`, [
      b.title,
      b.author,
    ]);
    if (ex.rows.length) continue;
    await pool.query(
      `INSERT INTO books (title, author, category_id, total_copies, available_copies)
       VALUES ($1, $2, $3, $4, $4)`,
      [b.title, b.author, cid, b.copies]
    );
  }

  console.log('Seed completed. Demo logins:');
  console.log('  admin@library.local / Admin123!');
  console.log('  librarian@library.local / Librarian123!');
  console.log('  member@library.local / Member123!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => pool.end());
