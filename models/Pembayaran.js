const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Pembayaran = sequelize.define('Pembayaran', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  pesanan_id: {
    type: DataTypes.INTEGER,
    allowNull: false, // FK ke pesanan.id
  },
  jumlah: {
    type: DataTypes.INTEGER,
    allowNull: false,
    validate: { min: { args: [1], msg: 'Jumlah bayar minimal 1' } },
  },
  metode: {
    type: DataTypes.ENUM('tunai', 'transfer', 'qris'),
    allowNull: false,
  },
  bukti_url: {
    type: DataTypes.STRING,
    allowNull: true, // diisi dari upload Multer (wajib untuk transfer/qris)
  },
  status: {
    type: DataTypes.ENUM('pending', 'lunas', 'ditolak'),
    allowNull: false,
    defaultValue: 'pending',
  },
  diverifikasi_oleh: {
    type: DataTypes.INTEGER,
    allowNull: true, // FK ke users.id (pegawai/owner yang memverifikasi)
  },
  dibayar_pada: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW,
  },
}, {
  tableName: 'pembayaran',
  underscored: true,
  updatedAt: false, // sesuai ERD, cukup created_at
});

module.exports = Pembayaran;