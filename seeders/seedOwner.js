require('dotenv').config();
const bcrypt = require('bcryptjs');
const { sequelize, User } = require('../models');

async function seedOwner() {
  try {
    await sequelize.authenticate();

    const email = process.env.OWNER_EMAIL || 'owner@wazzfun.com';
    const existing = await User.findOne({ where: { email } });
    if (existing) {
      console.log('ℹ️  Owner sudah ada, seeder dilewati');
      return;
    }

    await User.create({
      nama: 'Owner Wazzfun',
      email,
      password_hash: await bcrypt.hash(process.env.OWNER_PASSWORD || 'owner123', 10),
      role: 'owner',
      no_hp: '081100000000',
    });
    console.log(`✅ Owner dibuat: ${email}`);
  } catch (err) {
    console.error('❌ Seeder gagal:', err.message);
  } finally {
    await sequelize.close(); // tutup koneksi agar script selesai
  }
}

seedOwner();