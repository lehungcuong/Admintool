import mongoose from 'mongoose';

let connecting;

export async function connectDatabase() {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  connecting ??= mongoose.connect(process.env.MONGODB_URI).finally(() => { connecting = undefined; });
  const instance = await connecting;
  return instance.connection;
}
