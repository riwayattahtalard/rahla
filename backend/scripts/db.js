// Database connection for the data scripts: the same DB_URL as the Go API
// (backend/.env, or the Pi's .env). No password is written in the scripts.
const { Client } = require('pg');

function dbClient() {
  const url = process.env.DB_URL;
  if (!url) {
    console.error('DB_URL is not set. Example (local Docker database):\n' +
      '  DB_URL=postgres://<user>:<password>@localhost:5434/quarn_db?sslmode=disable node scripts/<script>.js');
    process.exit(1);
  }
  return new Client({ connectionString: url });
}

module.exports = { dbClient };
