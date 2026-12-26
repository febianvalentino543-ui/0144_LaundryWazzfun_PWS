// Memuat variabel dari file .env ke process.env
require('dotenv').config();
const { Sequelize } = require('sequelize');
const pg = require('pg');

// Supabase memakai koneksi terenkripsi (SSL), PostgreSQL lokal tidak
const pakaiSSL = process.env.DB_SSL === 'true';

const sequelize = new Sequelize(
  process.env.DB_NAME,
  process.env.DB_USER,
  process.env.DB_PASS,
  {
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    dialect: 'postgres',
    dialectModule: pg, // ditulis eksplisit supaya "pg" ikut terbawa ke Vercel
    dialectOptions: pakaiSSL ? { ssl: { require: true, rejectUnauthorized: false } } : {},
    pool: { max: 5, min: 0, idle: 10000, acquire: 30000 },
    logging: false, // matikan log query SQL di terminal
  }
);

module.exports = sequelize;