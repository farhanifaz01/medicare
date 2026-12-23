const env = require('./config/env');
const { initDatabase, getClientType } = require('./config/db');
const { seedIfEmpty } = require('./utils/seedSqlite');
const app = require('./app');

async function start() {
  try {
    await initDatabase();
    if (getClientType() === 'sqlite') {
      await seedIfEmpty();
    }
    app.listen(env.port, () => {
      console.log(`=================================================`);
      console.log(` MediCare REST API running on http://localhost:${env.port}`);
      console.log(` Database Mode: ${getClientType().toUpperCase()}`);
      console.log(`=================================================`);
    });
  } catch (err) {
    console.error('[FATAL] Failed to start server:', err);
    process.exit(1);
  }
}

start();
