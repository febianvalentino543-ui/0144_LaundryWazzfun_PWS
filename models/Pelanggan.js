const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Pelanggan = sequelize.define('Pelanggan', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  user_id: {
    type: DataTypes.INTEGER,
    allowNull: true,   // null = pelanggan walk-in (tanpa akun)
    unique: true,      // satu akun hanya untuk satu data pelanggan (relasi 1–1)
  },
  nama: {
    type: DataTypes.STRING(100),
    allowNull: false,
    validate: { notEmpty: { msg: 'Nama pelanggan wajib diisi' } },
  },
  no_hp: {
    type: DataTypes.STRING(15),
    allowNull: false,
    unique: { msg: 'No HP sudah terdaftar' },
    validate: { is: { args: /^08\d{8,12}$/, msg: 'No HP harus diawali 08' } },
  },
  alamat: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
}, {
  tableName: 'pelanggan',
  underscored: true,
});

module.exports = Pelanggan;