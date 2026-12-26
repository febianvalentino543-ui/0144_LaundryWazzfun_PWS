const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/authRoutes');
const { notFound, errorHandler } = require('./middlewares/errorHandler');
const paketRoutes = require('./routes/paketRoutes'); 
const pelangganRoutes = require('./routes/pelangganRoutes');
const userRoutes = require('./routes/userRoutes');
const pesananRoutes = require('./routes/pesananRoutes');
const pembayaranRoutes = require('./routes/pembayaranRoutes');
const swaggerUi = require('swagger-ui-express');
const swaggerDocument = require('./docs/swagger');

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/', (req, res) => {
  res.status(200).json({ success: true, message: 'Laundry Wazzfun API berjalan' });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/paket', paketRoutes); 
app.use('/api/pelanggan', pelangganRoutes);
app.use('/api/users', userRoutes);
app.use('/api/pesanan', pesananRoutes);
app.use('/api/pembayaran', pembayaranRoutes);
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument, {
  customSiteTitle: 'Laundry Wazzfun API',
  swaggerOptions: { persistAuthorization: true }, // token tidak hilang saat halaman di-refresh
}));

// Harus paling bawah
app.use(notFound);
app.use(errorHandler);

module.exports = app;