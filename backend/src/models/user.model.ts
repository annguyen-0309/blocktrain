import { Document, model, Schema } from 'mongoose';
import { Role } from '../types';

export interface IUser extends Document {
  username: string; passwordHash: string; role: Role; createdAt: Date;
}

const userSchema = new Schema<IUser>({
  username: { type: String, required: true, unique: true, trim: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['ADMIN', 'FARMER', 'LOGISTICS'], required: true },
}, { timestamps: true });

export const User = model<IUser>('User', userSchema);
