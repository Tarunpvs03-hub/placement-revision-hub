import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/auth.js';
import sectionRoutes from './routes/sections.js';
import questionRoutes from './routes/questions.js';
import mockAssignmentRoutes from './routes/mockAssignments.js';
import mockInterviewRoutes from './routes/mockInterviews.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          callback(null, true);
          return;
        }
        const normalized = origin.replace(/\/+$/, '');
        if (env.clientOrigins.includes(normalized)) {
          callback(null, true);
          return;
        }
        callback(new Error(`Origin ${origin} not allowed by CORS`));
      },
      credentials: true,
    }),
  );
  if (env.nodeEnv !== 'test') {
    app.use(morgan('dev'));
  }
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'placement-revision-hub' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/sections', sectionRoutes);
  app.use('/api/questions', questionRoutes);
  app.use('/api/mock-assignments', mockAssignmentRoutes);
  app.use('/api/mock-interviews', mockInterviewRoutes);

  app.use(errorHandler);

  return app;
}
