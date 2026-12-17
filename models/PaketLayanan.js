const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const PaketLayanan = sequelize.define('PaketLayanan', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  kode: {
    type: DataTypes.STRING(20),
    allowNull: false,
    unique: { msg: 'Kode paket sudah dipakai' },
    validate: { notEmpty: { msg: 'Kode paket wajib diisi' } },
  },
  nama: {
    type: DataTypes.STRING(100),
    allowNull: false,
    validate: { notEmpty: { msg: 'Nama paket wajib diisi' } },
  },
  satuan: {
    type: DataTypes.ENUM('kg', 'pcs'),
    allowNull: false,
  },
  harga: {
    type: DataTypes.INTEGER,
    allowNull: false,
    validate: { min: { args: [0], msg: 'Harga tidak boleh negatif' } },
  },
  estimasi_hari: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 2,
    validate: { min: { args: [1], msg: 'Estimasi minimal 1 hari' } },
  },
  pakai_setrika: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
  },
  aktif: {
    type: DataTypes.BOOLEAN,
    defaultValue: true, // paket lama cukup dinonaktifkan, tidak dihapus
  },
}, {
  tableName: 'paket_layanan',
  underscored: true,
});

module.exports = PaketLayanan;