import { Router } from 'express';
import { query } from '../db/pool.js';
import { asyncHandler } from '../utils/http.js';
import authRoutes from './auth.routes.js';
import mediaRoutes from './media.routes.js';
import categoriesRoutes from './categories.routes.js';
import pagesRoutes from './pages.routes.js';
import formsRoutes from './forms.routes.js';
import menusRoutes from './menus.routes.js';
import usersRoutes from './users.routes.js';
import landingRoutes from './landing.routes.js';
import publicRoutes from './public.routes.js';
import settingsRoutes from './settings.routes.js';
import siteAdminRoutes from './site-admin.routes.js';

const router = Router();

router.get(
  '/health',
  asyncHandler(async (req, res) => {
    const { rows } = await query('SELECT now() AS time');
    res.json({ data: { status: 'ok', time: rows[0].time } });
  })
);

router.use('/auth', authRoutes);
router.use('/media', mediaRoutes);
router.use('/categories', categoriesRoutes);
router.use('/pages', pagesRoutes);
router.use('/forms', formsRoutes);
router.use('/menus', menusRoutes);
router.use('/users', usersRoutes);
router.use('/landing', landingRoutes);
router.use('/settings', settingsRoutes);
router.use('/site-admin', siteAdminRoutes);
router.use('/public', publicRoutes);

export default router;
