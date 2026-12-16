// Memuat variabel dari file .env ke process.env
require('dotenv').config();
const { Sequelize } = require('sequelize');

// Membuat satu instance koneksi Sequelize ke PostgreSQL
const sequelize = new Sequelize(
  process.env.DB_NAME,
  process.env.DB_USER,
  process.env.DB_PASS,
  {
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    dialect: 'postgres',
    logging: false, // matikan log query SQL di terminal
  }
);

module.exports = sequelize;