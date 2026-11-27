import dns from 'node:dns';
dns.setServers(['8.8.8.8', '8.8.4.4']);
import 'dotenv/config';
import express from 'express';
import cors from 'cors';

import authRoutes from '../server/routes/auth.js';
import schoolRoutes from '../server/routes/school.js';
import { connectDatabase } from '../server/database.js';

const app = express();

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.use(async (req, res, next) => {
  if (process.env.MONGODB_URI) {
    try {
      await connectDatabase();
    } catch (err) {
      console.error('MongoDB error:', err.message);
      return res.status(500).json({ error: 'Database connection failed' });
    }
  }
  next();
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// Auth routes (public)
app.use('/api/auth', authRoutes);

app.use('/api', schoolRoutes);

export default app;
