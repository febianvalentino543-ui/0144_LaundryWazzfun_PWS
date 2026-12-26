const sequelize = require('../config/database');

const User = require('./User');
const RefreshToken = require('./RefreshToken');
const Pelanggan = require('./Pelanggan');
const PaketLayanan = require('./PaketLayanan');
const Pesanan = require('./Pesanan');
const DetailPesanan = require('./DetailPesanan');
const Pembayaran = require('./Pembayaran');
const StatusLog = require('./StatusLog');

// 1. User 1–N RefreshToken (login di banyak perangkat)
User.hasMany(RefreshToken, { foreignKey: 'user_id', as: 'refreshTokens', onDelete: 'CASCADE' });
RefreshToken.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

// 2. User 1–1 Pelanggan (akun milik pelanggan; walk-in tanpa akun)
User.hasOne(Pelanggan, { foreignKey: 'user_id', as: 'profilPelanggan', onDelete: 'SET NULL' });
Pelanggan.belongsTo(User, { foreignKey: 'user_id', as: 'akun' });

// 3. Pelanggan 1–N Pesanan
Pelanggan.hasMany(Pesanan, { foreignKey: 'pelanggan_id', as: 'pesanan', onDelete: 'RESTRICT' });
Pesanan.belongsTo(Pelanggan, { foreignKey: 'pelanggan_id', as: 'pelanggan' });

// 4. User (pegawai) 1–N Pesanan
User.hasMany(Pesanan, { foreignKey: 'pegawai_id', as: 'pesananDitangani', onDelete: 'SET NULL' });
Pesanan.belongsTo(User, { foreignKey: 'pegawai_id', as: 'pegawai' });

// 5. Pesanan N–M PaketLayanan lewat DetailPesanan
Pesanan.hasMany(DetailPesanan, { foreignKey: 'pesanan_id', as: 'detail', onDelete: 'CASCADE' });
DetailPesanan.belongsTo(Pesanan, { foreignKey: 'pesanan_id', as: 'pesanan' });
PaketLayanan.hasMany(DetailPesanan, { foreignKey: 'paket_id', as: 'detailPesanan', onDelete: 'RESTRICT' });
DetailPesanan.belongsTo(PaketLayanan, { foreignKey: 'paket_id', as: 'paket' });
Pesanan.belongsToMany(PaketLayanan, { through: DetailPesanan, foreignKey: 'pesanan_id', otherKey: 'paket_id', as: 'paketList' });
PaketLayanan.belongsToMany(Pesanan, { through: DetailPesanan, foreignKey: 'paket_id', otherKey: 'pesanan_id', as: 'pesananList' });

// 6. Pesanan 1–N Pembayaran, User 1–N Pembayaran (verifikator)
Pesanan.hasMany(Pembayaran, { foreignKey: 'pesanan_id', as: 'pembayaran', onDelete: 'CASCADE' });
Pembayaran.belongsTo(Pesanan, { foreignKey: 'pesanan_id', as: 'pesanan' });
User.hasMany(Pembayaran, { foreignKey: 'diverifikasi_oleh', as: 'pembayaranDiverifikasi', onDelete: 'SET NULL' });
Pembayaran.belongsTo(User, { foreignKey: 'diverifikasi_oleh', as: 'verifikator' });

// 7. Pesanan 1–N StatusLog, User 1–N StatusLog
Pesanan.hasMany(StatusLog, { foreignKey: 'pesanan_id', as: 'riwayatStatus', onDelete: 'CASCADE' });
StatusLog.belongsTo(Pesanan, { foreignKey: 'pesanan_id', as: 'pesanan' });
User.hasMany(StatusLog, { foreignKey: 'diubah_oleh', as: 'perubahanStatus', onDelete: 'SET NULL' });
StatusLog.belongsTo(User, { foreignKey: 'diubah_oleh', as: 'pengubah' });

module.exports = {
  sequelize, User, RefreshToken, Pelanggan, PaketLayanan,
  Pesanan, DetailPesanan, Pembayaran, StatusLog,
};