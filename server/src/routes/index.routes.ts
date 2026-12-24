import { Router } from 'express';
import { getHealth } from '../controller/health.controller.js';

export const indexRouter = Router();

indexRouter.get('/health', getHealth);
