import { Router } from 'express';
import { GetThemeConfigHandler, GetHulibotVersion, QQVersionHandler, SetThemeConfigHandler, getLatestTagHandler, getAllReleasesHandler, GetMirrorsHandler, GetHulibotFileHashHandler } from '../api/BaseInfo';
import { StatusRealTimeHandler } from '@/hulibot-webui-backend/src/api/Status';
import { GetProxyHandler } from '../api/Proxy';

const router: Router = Router();
// router: 获取nc的package.json信息
router.get('/QQVersion', QQVersionHandler);
router.get('/GetHulibotVersion', GetHulibotVersion);
router.get('/getLatestTag', getLatestTagHandler);
router.get('/getAllReleases', getAllReleasesHandler);
router.get('/getMirrors', GetMirrorsHandler);
router.get('/GetSysStatusRealTime', StatusRealTimeHandler);
router.get('/proxy', GetProxyHandler);
router.get('/Theme', GetThemeConfigHandler);
router.post('/SetTheme', SetThemeConfigHandler);
router.get('/GetHulibotFileHash', GetHulibotFileHashHandler);

export { router as BaseRouter };
