const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const DetailPesanan = sequelize.define('DetailPesanan', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  pesanan_id: {
    type: DataTypes.INTEGER,
    allowNull: false, // FK ke pesanan.id
  },
  paket_id: {
    type: DataTypes.INTEGER,
    allowNull: false, // FK ke paket_layanan.id
  },
  jumlah: {
    type: DataTypes.DECIMAL(6, 2), // contoh: 3.50 kg atau 2 pcs
    allowNull: false,
    validate: { min: { args: [0.01], msg: 'Jumlah harus lebih dari 0' } },
  },
  harga_satuan: {
    type: DataTypes.INTEGER,
    allowNull: false, // salinan harga paket SAAT pesanan dibuat
  },
  subtotal: {
    type: DataTypes.INTEGER,
    allowNull: false, // jumlah x harga_satuan, dihitung di controller
  },
}, {
  tableName: 'detail_pesanan',
  underscored: true,
  timestamps: false, // ikut waktu pesanan induknya, tidak perlu created_at sendiri
});

module.exports = DetailPesanan;