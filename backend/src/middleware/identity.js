import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { User } from '../models/index.js';
import { AppError } from './errors.js';
export function requireDatabase(req, res, next) {
  if (mongoose.connection.readyState !== 1)
    throw new AppError(
      503,
      'MongoDB is unavailable. Start MongoDB or configure MONGODB_URI.',
      'DATABASE_UNAVAILABLE',
    );
  next();
}
export function identity(config) {
  return async (req, res, next) => {
    let id = req.signedCookies.newspulse_user;
    if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/.test(id)) {
      id = randomUUID();
      res.cookie('newspulse_user', id, {
        signed: true,
        httpOnly: true,
        sameSite: 'lax',
        secure: config.production,
        maxAge: 365 * 86400000,
        path: '/',
      });
    }
    await User.updateOne({ _id: id }, { $setOnInsert: { _id: id } }, { upsert: true });
    req.userId = id;
    next();
  };
}
