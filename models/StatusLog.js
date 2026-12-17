const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const StatusLog = sequelize.define('StatusLog', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  pesanan_id: {
    type: DataTypes.INTEGER,
    allowNull: false, // FK ke pesanan.id
  },
  dari: {
    type: DataTypes.STRING(30),
    allowNull: true, // null saat pesanan baru dibuat (belum ada status sebelumnya)
  },
  ke: {
    type: DataTypes.STRING(30),
    allowNull: false,
  },
  diubah_oleh: {
    type: DataTypes.INTEGER,
    allowNull: true, // FK ke users.id
  },
  alasan: {
    type: DataTypes.TEXT,
    allowNull: true, // wajib diisi di controller kalau status jadi 'Batal'
  },
}, {
  tableName: 'status_log',
  underscored: true,
  updatedAt: false, // log tidak pernah diubah, hanya ditambah
});

module.exports = StatusLog;