import { Routes, Route } from 'react-router-dom';
import ProtectedRoute from './auth/ProtectedRoute.jsx';
import PublicLayout from './public/PublicLayout.jsx';
import LandingPage from './public/LandingPage.jsx';
import PageView from './public/PageView.jsx';
import NotFound from './public/NotFound.jsx';
import Login from './admin/Login.jsx';
import AdminLayout from './admin/AdminLayout.jsx';
import Dashboard from './admin/Dashboard.jsx';
import MediaLibrary from './admin/MediaLibrary.jsx';
import CategoriesAdmin from './admin/CategoriesAdmin.jsx';
import PagesAdmin from './admin/PagesAdmin.jsx';
import PageBuilder from './admin/PageBuilder.jsx';
import FormsAdmin from './admin/FormsAdmin.jsx';
import FormBuilder from './admin/FormBuilder.jsx';
import MenusAdmin from './admin/MenusAdmin.jsx';
import LandingBuilder from './admin/LandingBuilder.jsx';
import UsersAdmin from './admin/UsersAdmin.jsx';
import SiteAppearance from './admin/SiteAppearance.jsx';
import Profile from './admin/Profile.jsx';
import SiteTools from './admin/SiteTools.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/admin/login" element={<Login />} />

      <Route path="/admin" element={<ProtectedRoute />}>
        <Route element={<AdminLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="media" element={<MediaLibrary />} />
          <Route path="categories" element={<CategoriesAdmin />} />
          <Route path="pages" element={<PagesAdmin />} />
          <Route path="pages/:id/edit" element={<PageBuilder />} />
          <Route path="forms" element={<FormsAdmin />} />
          <Route path="forms/:id/edit" element={<FormBuilder />} />
          <Route path="menus" element={<MenusAdmin />} />
          <Route path="appearance" element={<SiteAppearance />} />
          <Route path="landing" element={<LandingBuilder />} />
          <Route path="users" element={<UsersAdmin />} />
          <Route path="site-tools" element={<SiteTools />} />
          <Route path="profile" element={<Profile />} />
        </Route>
      </Route>

      <Route path="/" element={<PublicLayout />}>
        <Route index element={<LandingPage />} />
        <Route path=":slug" element={<PageView />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
