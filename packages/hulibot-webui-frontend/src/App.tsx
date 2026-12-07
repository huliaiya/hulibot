import { Suspense, lazy, useEffect } from 'react';
import { Provider } from 'react-redux';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';

import PageBackground from '@/components/page_background';
import PageLoading from '@/components/page_loading';
import Toaster from '@/components/toaster';

import DialogProvider from '@/contexts/dialog';

import useAuth from '@/hooks/auth';

import store from '@/store';

const WebLoginPage = lazy(() => import('@/pages/web_login'));
const IndexPage = lazy(() => import('@/pages/index'));
const QQLoginPage = lazy(() => import('@/pages/qq_login'));
const DashboardIndexPage = lazy(() => import('@/pages/dashboard'));
const AboutPage = lazy(() => import('@/pages/dashboard/about'));
const ConfigPage = lazy(() => import('@/pages/dashboard/config'));
const DebugPage = lazy(() => import('@/pages/dashboard/debug'));
const HttpDebug = lazy(() => import('@/pages/dashboard/debug/http'));
const WSDebug = lazy(() => import('@/pages/dashboard/debug/websocket'));
const FileManagerPage = lazy(() => import('@/pages/dashboard/file_manager'));
const LogsPage = lazy(() => import('@/pages/dashboard/logs'));
const NetworkPage = lazy(() => import('@/pages/dashboard/network'));
const TerminalPage = lazy(() => import('@/pages/dashboard/terminal'));
const PluginPage = lazy(() => import('@/pages/dashboard/plugin'));
const PluginStorePage = lazy(() => import('@/pages/dashboard/plugin_store'));
const ExtensionPage = lazy(() => import('@/pages/dashboard/extension'));
const RedPacketPage = lazy(() => import('@/pages/dashboard/red_packet'));
const MorePage = lazy(() => import('@/pages/dashboard/more'));
const InstancesPage = lazy(() => import('@/pages/dashboard/instances'));
const ToolsPage = lazy(() => import('@/pages/dashboard/tools'));

function App () {
  return (
    <DialogProvider>
      <Provider store={store}>
        <PageBackground />
        <Toaster />
        <Suspense fallback={<PageLoading />}>
          <AuthChecker>
            <AppRoutes />
          </AuthChecker>
        </Suspense>
      </Provider>
    </DialogProvider>
  );
}

function AuthChecker ({ children }: { children: React.ReactNode; }) {
  const { isAuth } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!isAuth) {
      const search = new URLSearchParams(window.location.search);
      const token = search.get('token');
      const params = new URLSearchParams();

      if (token) params.set('token', token);
      // 登录后回到最初访问的页面（如 Android 终端的 /terminal），
      // 否则深链会被登录页统一重定向回首页。
      const redirect = location.pathname + location.search;
      if (redirect && !location.pathname.startsWith('/web_login')) params.set('redirect', redirect);

      const query = params.toString();
      navigate('/web_login' + (query ? `?${query}` : ''), { replace: true });
    }
  }, [isAuth, navigate, location.pathname, location.search]);

  return <>{children}</>;
}

function AppRoutes () {
  return (
    <Routes>
      <Route path='/' element={<IndexPage />}>
        <Route index element={<DashboardIndexPage />} />
        <Route path='network' element={<NetworkPage />} />
        <Route path='config' element={<ConfigPage />} />
        <Route path='logs' element={<LogsPage />} />
        <Route path='debug' element={<DebugPage />}>
          <Route path='ws' element={<WSDebug />} />
          <Route path='http' element={<HttpDebug />} />
        </Route>
        <Route path='file_manager' element={<FileManagerPage />} />
        <Route path='terminal' element={<TerminalPage />} />
        <Route path='plugins' element={<PluginPage />} />
        <Route path='plugin_store' element={<PluginStorePage />} />
        <Route path='extension' element={<ExtensionPage />} />
        <Route path='red_packet' element={<RedPacketPage />} />
        <Route path='more' element={<MorePage />} />
        <Route path='instances' element={<InstancesPage />} />
        <Route path='tools' element={<ToolsPage />} />
        <Route path='about' element={<AboutPage />} />
      </Route>
      <Route path='/qq_login' element={<QQLoginPage />} />
      <Route path='/web_login' element={<WebLoginPage />} />
      {/* 未匹配的路径（如直接访问 index.html）没有任何 Route 命中，会渲染成整页空白 */}
      <Route path='*' element={<Navigate to='/' replace />} />
    </Routes>
  );
}

export default App;
