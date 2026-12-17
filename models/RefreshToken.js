const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const RefreshToken = sequelize.define('RefreshToken', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  user_id: {
    type: DataTypes.INTEGER,
    allowNull: false, // FK ke users.id (relasi didefinisikan di models/index.js)
  },
  token_hash: {
    type: DataTypes.STRING,
    allowNull: false, // yang disimpan hash-nya, bukan token asli
  },
  expires_at: {
    type: DataTypes.DATE,
    allowNull: false,
  },
  revoked: {
    type: DataTypes.BOOLEAN,
    defaultValue: false, // jadi true saat logout
  },
}, {
  tableName: 'refresh_tokens',
  underscored: true,
  updatedAt: false, // cukup created_at, token tidak pernah di-update selain revoked
});

module.exports = RefreshToken;