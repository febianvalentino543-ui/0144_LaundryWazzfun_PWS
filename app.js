const express = require('express');
const cors = require('cors');

const app = express();

// Middleware global
app.use(cors());              // izinkan akses dari frontend/domain lain
app.use(express.json());      // baca body request berformat JSON
app.use(express.urlencoded({ extended: true })); // baca body form

// Endpoint cek kesehatan API
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Laundry Wazzfun API berjalan',
  });
});

// (nanti) app.use('/api/auth', authRoutes); dst.

// Handler 404 untuk endpoint yang tidak ada
const { notFound, errorHandler } = require('./middlewares/errorHandler');

app.use(notFound);
app.use(errorHandler);

module.exports = app;