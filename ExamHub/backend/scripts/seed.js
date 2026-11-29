// Fills the database with demo data: 1 admin, 1 student, 3 subjects, 30 questions, 3 exams.
// Run once after creating the schema:  npm run seed
require('dotenv').config();
const bcrypt = require('bcryptjs');
const pool = require('../src/config/db');

// [question, A, B, C, D, correct, difficulty]
const data = {
  'Data Structures': [
    ['Which data structure follows the LIFO principle?', 'Queue', 'Stack', 'Array', 'Linked list', 'B', 'EASY'],
    ['Which data structure follows the FIFO principle?', 'Stack', 'Tree', 'Queue', 'Graph', 'C', 'EASY'],
    [
      'Worst-case time complexity of binary search on a sorted array?',
      'O(n)',
      'O(log n)',
      'O(n log n)',
      'O(1)',
      'B',
      'EASY',
    ],
    [
      'Which traversal of a binary search tree gives sorted output?',
      'Preorder',
      'Postorder',
      'Inorder',
      'Level order',
      'C',
      'MEDIUM',
    ],
    ['Which data structure is used in BFS of a graph?', 'Stack', 'Queue', 'Heap', 'Hash table', 'B', 'EASY'],
    [
      'Average time to search in a hash table with a good hash function?',
      'O(1)',
      'O(n)',
      'O(log n)',
      'O(n^2)',
      'A',
      'MEDIUM',
    ],
    ['Maximum number of nodes at level 3 of a binary tree (root is level 0)?', '4', '6', '8', '16', 'C', 'MEDIUM'],
    [
      'Which sorting algorithm has the best worst-case time complexity?',
      'Quick sort',
      'Bubble sort',
      'Merge sort',
      'Selection sort',
      'C',
      'MEDIUM',
    ],
    [
      'A complete binary tree stored as an array is mainly used to implement a:',
      'Heap',
      'Stack',
      'Hash map',
      'Trie',
      'A',
      'HARD',
    ],
    ['Which data structure detects balanced parentheses most easily?', 'Queue', 'Stack', 'Tree', 'Graph', 'B', 'EASY'],
  ],
  'Operating Systems': [
    [
      'Which scheduling algorithm can cause starvation of long processes?',
      'Round Robin',
      'FCFS',
      'Shortest Job First',
      'Lottery scheduling',
      'C',
      'MEDIUM',
    ],
    ['What is a program in execution called?', 'Compiler', 'Thread', 'Process', 'Kernel', 'C', 'EASY'],
    [
      'Which of these is NOT a necessary condition for deadlock?',
      'Mutual exclusion',
      'Hold and wait',
      'Preemption',
      'Circular wait',
      'C',
      'MEDIUM',
    ],
    [
      'Which memory management technique can cause external fragmentation?',
      'Paging',
      'Segmentation',
      'Neither of them',
      'Caching',
      'B',
      'MEDIUM',
    ],
    [
      'A semaphore is used for:',
      'Memory allocation',
      'Process synchronisation',
      'File compression',
      'Disk formatting',
      'B',
      'EASY',
    ],
    [
      "Which page replacement algorithm suffers from Belady's anomaly?",
      'LRU',
      'Optimal',
      'FIFO',
      'None of these',
      'C',
      'HARD',
    ],
    ['The time quantum is used in which scheduling algorithm?', 'FCFS', 'Round Robin', 'SJF', 'Priority', 'B', 'EASY'],
    [
      'Which component loads the operating system when the computer starts?',
      'Bootloader',
      'Compiler',
      'Shell',
      'Scheduler',
      'A',
      'EASY',
    ],
    [
      'Thrashing happens when:',
      'CPU is idle',
      'Too many page faults occur',
      'Disk is full',
      'Cache is large',
      'B',
      'MEDIUM',
    ],
    ['Which system call creates a new process in UNIX?', 'exec()', 'fork()', 'wait()', 'exit()', 'B', 'EASY'],
  ],
  'Web Technologies': [
    ['Which HTTP method is normally used to create a new resource?', 'GET', 'POST', 'DELETE', 'HEAD', 'B', 'EASY'],
    ['Which HTTP status code means "Not Found"?', '200', '301', '404', '500', 'C', 'EASY'],
    ['Which React hook is used to store component state?', 'useEffect', 'useState', 'useRef', 'useMemo', 'B', 'EASY'],
    [
      'Which CSS framework uses utility classes like "p-4" and "flex"?',
      'Bootstrap',
      'Tailwind CSS',
      'Bulma',
      'Foundation',
      'B',
      'EASY',
    ],
    [
      'What does JWT stand for?',
      'Java Web Token',
      'JSON Web Token',
      'JavaScript Web Tool',
      'Joint Web Transfer',
      'B',
      'EASY',
    ],
    ['Which status code is returned for an unauthenticated request?', '401', '403', '404', '201', 'A', 'MEDIUM'],
    ['Which SQL clause combines rows from two tables?', 'GROUP BY', 'ORDER BY', 'JOIN', 'LIMIT', 'C', 'EASY'],
    [
      'Why are passwords stored as hashes?',
      'To save space',
      'So the original cannot be read from the database',
      'To make login faster',
      'To allow password recovery',
      'B',
      'MEDIUM',
    ],
    [
      'Which TypeScript feature describes the shape of an object?',
      'Interface',
      'Loop',
      'Decorator only',
      'Package',
      'A',
      'MEDIUM',
    ],
    [
      'In REST, which HTTP method is idempotent and replaces a resource?',
      'POST',
      'PUT',
      'PATCH only',
      'CONNECT',
      'B',
      'HARD',
    ],
  ],
};

async function seed() {
  const adminHash = await bcrypt.hash('Admin@123', 10);
  const studentHash = await bcrypt.hash('Student@123', 10);

  await pool.query(
    "INSERT IGNORE INTO users (name, email, password_hash, role) VALUES ('Exam Admin', 'admin@exam.com', ?, 'ADMIN')",
    [adminHash]
  );
  await pool.query(
    "INSERT IGNORE INTO users (name, email, password_hash, role) VALUES ('Demo Student', 'student@exam.com', ?, 'STUDENT')",
    [studentHash]
  );
  const [[admin]] = await pool.query("SELECT id FROM users WHERE email = 'admin@exam.com'");

  for (const [subjectName, questions] of Object.entries(data)) {
    await pool.query('INSERT IGNORE INTO subjects (name) VALUES (?)', [subjectName]);
    const [[subject]] = await pool.query('SELECT id FROM subjects WHERE name = ?', [subjectName]);

    for (const q of questions) {
      await pool.query(
        `INSERT INTO questions (subject_id, question_text, option_a, option_b, option_c, option_d, correct_option, difficulty)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [subject.id, ...q]
      );
    }
    await pool.query(
      'INSERT INTO exams (title, subject_id, duration_minutes, num_questions, created_by) VALUES (?, ?, ?, ?, ?)',
      [`${subjectName} - Mock Test`, subject.id, 10, 5, admin.id]
    );
  }

  console.log('Seed complete. Admin: admin@exam.com / Admin@123   Student: student@exam.com / Student@123');
  await pool.end();
}

seed().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
