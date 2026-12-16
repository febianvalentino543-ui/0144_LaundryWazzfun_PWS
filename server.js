require('dotenv').config();
const app = require('./app');
const sequelize = require('./config/database');

const PORT = process.env.PORT || 3000;

async function startServer() {
  try {
    // 1. Tes koneksi ke PostgreSQL
    await sequelize.authenticate();
    console.log('✅ Database terhubung');

    // 2. Jalankan server
    app.listen(PORT, () => {
      console.log(`🚀 Server berjalan di http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('❌ Gagal terhubung ke database:', error.message);
    process.exit(1); // hentikan aplikasi kalau DB gagal
  }
}

startServer();