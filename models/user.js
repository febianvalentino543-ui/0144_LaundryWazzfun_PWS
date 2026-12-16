const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const User = sequelize.define('User', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  nama: {
    type: DataTypes.STRING(100),
    allowNull: false,
    validate: { notEmpty: { msg: 'Nama wajib diisi' } },
  },
  email: {
    type: DataTypes.STRING(100),
    allowNull: false,
    unique: { msg: 'Email sudah terdaftar' },
    validate: { isEmail: { msg: 'Format email tidak valid' } },
  },
  password_hash: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  role: {
    type: DataTypes.ENUM('owner', 'pegawai', 'pelanggan'),
    allowNull: false,
    defaultValue: 'pelanggan',
  },
  no_hp: {
    type: DataTypes.STRING(15),
    validate: { is: { args: /^08\d{8,12}$/, msg: 'No HP harus diawali 08' } },
  },
  aktif: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
  },
}, {
  tableName: 'users',
  underscored: true, // createdAt -> created_at, updatedAt -> updated_at
  defaultScope: {
    attributes: { exclude: ['password_hash'] }, // password tidak pernah ikut terkirim
  },
  scopes: {
    withPassword: { attributes: {} }, // dipakai khusus saat login
  },
});

module.exports = User;