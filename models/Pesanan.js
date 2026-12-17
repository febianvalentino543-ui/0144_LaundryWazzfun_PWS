const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

// Urutan status dibuat satu konstanta supaya bisa dipakai ulang di controller
const STATUS_PESANAN = [
  'Menunggu Timbang',
  'Dicuci',
  'Disetrika',
  'Siap Diambil',
  'Selesai',
  'Batal',
];

const Pesanan = sequelize.define('Pesanan', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  kode_nota: {
    type: DataTypes.STRING(20),
    allowNull: false,
    unique: true, // contoh: WZ-20261217-001, dibuat otomatis di controller
  },
  pelanggan_id: {
    type: DataTypes.INTEGER,
    allowNull: false, // FK ke pelanggan.id
  },
  pegawai_id: {
    type: DataTypes.INTEGER,
    allowNull: true, // FK ke users.id, diisi saat pegawai menimbang
  },
  status: {
    type: DataTypes.ENUM(...STATUS_PESANAN),
    allowNull: false,
    defaultValue: 'Menunggu Timbang',
  },
  total_harga: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0, // dihitung dari jumlah subtotal detail_pesanan
  },
  estimasi_selesai: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  catatan: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
}, {
  tableName: 'pesanan',
  underscored: true,
});

Pesanan.STATUS = STATUS_PESANAN; // diakses lewat Pesanan.STATUS
module.exports = Pesanan;