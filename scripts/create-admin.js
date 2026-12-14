const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

if (!process.env.DATABASE_URL) {
  const envPath = path.join(__dirname, '../.env');
  console.error('DATABASE_URL is not set.');
  console.error('');
  console.error('1. Copy .env.example to .env:');
  console.error('   cp .env.example .env');
  console.error('2. Edit .env and set DATABASE_URL to your Neon connection string.');
  console.error(`   Expected file: ${envPath}`);
  process.exit(1);
}

const bcrypt = require('bcrypt');
const prisma = require('../backend/config/prismaClient');

const BCRYPT_ROUNDS = 10;

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i += 1) {
    const key = argv[i];
    if (!key.startsWith('--')) continue;
    const name = key.slice(2);
    const value = argv[i + 1];
    if (!value || value.startsWith('--')) {
      throw new Error(`Missing value for ${key}`);
    }
    args[name] = value;
    i += 1;
  }
  return args;
}

async function main() {
  const cli = parseArgs(process.argv);

  const name = cli.name || process.env.ADMIN_NAME || 'Admin';
  const email = cli.email || process.env.ADMIN_EMAIL;
  const password = cli.password || process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    console.error('Usage: npm run db:create-admin -- --email you@example.com --password yourpassword');
    console.error('Or set ADMIN_EMAIL and ADMIN_PASSWORD in .env');
    process.exit(1);
  }

  if (password.length < 8) {
    console.error('Password must be at least 8 characters.');
    process.exit(1);
  }

  const existing = await prisma.user.findUnique({ where: { email } });

  if (existing) {
    if (existing.role === 'admin') {
      console.log(`Admin already exists: ${email} (id ${existing.id})`);
      return;
    }
    console.error(`User ${email} already exists with role "${existing.role}".`);
    console.error('Use a different email or promote manually in the database.');
    process.exit(1);
  }

  const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await prisma.user.create({
    data: { name, email, password: hashedPassword, role: 'admin' },
    select: { id: true, name: true, email: true, role: true },
  });

  console.log('Admin user created:');
  console.log(`  id:    ${user.id}`);
  console.log(`  name:  ${user.name}`);
  console.log(`  email: ${user.email}`);
  console.log(`  role:  ${user.role}`);
  console.log('\nLog in via POST /api/auth/login, then Authorize in Swagger.');
}

main()
  .catch((err) => {
    console.error('Failed to create admin:', err.message);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
