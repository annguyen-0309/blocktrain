import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { env } from '../config/env';
import { Batch } from '../models/batch.model';
import { User } from '../models/user.model';

const accounts = [
  { username: 'admin', password: 'Admin@123', role: 'ADMIN' as const },
  { username: 'farmer', password: 'Farmer@123', role: 'FARMER' as const },
  { username: 'logistics', password: 'Logistics@123', role: 'LOGISTICS' as const },
];

async function seed(): Promise<void> {
  await mongoose.connect(env.mongoUri);
  for (const account of accounts) {
    await User.findOneAndUpdate(
      { username: account.username },
      { username: account.username, passwordHash: await bcrypt.hash(account.password, 10), role: account.role },
      { upsert: true, new: true },
    );
  }
  const logistics = await User.findOne({ username: 'logistics', role: 'LOGISTICS' }).lean();
  if (logistics) {
    await Batch.updateMany(
      { logisticsId: { $exists: false } },
      { $set: { logisticsId: logistics._id.toString() } },
    );
  }
  console.log('Seed completed:', accounts.map(({ username, password, role }) => ({ username, password, role })));
  await mongoose.disconnect();
}

seed().catch(async (error) => { console.error(error); await mongoose.disconnect(); process.exit(1); });
