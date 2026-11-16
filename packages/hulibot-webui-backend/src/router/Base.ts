import { Router } from 'express';
import { GetThemeConfigHandler, GetHulibotVersion, GetDeployMode, QQVersionHandler, SetThemeConfigHandler, getLatestTagHandler, getAllReleasesHandler, GetMirrorsHandler } from '../api/BaseInfo';
import { StatusRealTimeHandler } from '@/hulibot-webui-backend/src/api/Status';
import { GetProxyHandler } from '../api/Proxy';

const router: Router = Router();
// router: 获取nc的package.json信息
router.get('/QQVersion', QQVersionHandler);
router.get('/GetHulibotVersion', GetHulibotVersion);
router.get('/DeployMode', GetDeployMode);
router.get('/getLatestTag', getLatestTagHandler);
router.get('/getAllReleases', getAllReleasesHandler);
router.get('/getMirrors', GetMirrorsHandler);
router.get('/GetSysStatusRealTime', StatusRealTimeHandler);
router.get('/proxy', GetProxyHandler);
router.get('/Theme', GetThemeConfigHandler);
router.post('/SetTheme', SetThemeConfigHandler);

export { router as BaseRouter };
