import React from 'react';
import ReactDOM from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import './index.css';
import Placeholder from './routes/Placeholder.jsx';
import UiPreview from './routes/UiPreview.jsx';
import Home from './routes/Home.jsx';
import Katalog from './routes/Katalog.jsx';
import DetailProduk from './routes/DetailProduk.jsx';
import Builder from './routes/Builder.jsx';
import Keranjang from './routes/Keranjang.jsx';
import Checkout from './routes/Checkout.jsx';
import Pesanan from './routes/Pesanan.jsx';
import PesananDetail from './routes/PesananDetail.jsx';
import LoginAdmin from './routes/LoginAdmin.jsx';
import AdminProduk from './routes/admin/AdminProduk.jsx';
import AdminPaket from './routes/admin/AdminPaket.jsx';
import Paket from './routes/Paket.jsx';
import PaketDetail from './routes/PaketDetail.jsx';
import AdminPesanan from './routes/admin/AdminPesanan.jsx';
import AdminPelanggan from './routes/admin/AdminPelanggan.jsx';
import AdminKeuangan from './routes/admin/AdminKeuangan.jsx';
import AdminPembelian from './routes/admin/AdminPembelian.jsx';
import AdminPromo from './routes/admin/AdminPromo.jsx';
import AdminPromoKode from './routes/admin/AdminPromoKode.jsx';
import AdminAkun from './routes/admin/AdminAkun.jsx';
import AdminKategori from './routes/admin/AdminKategori.jsx';
import AdminBrand from './routes/admin/AdminBrand.jsx';
import AdminPembayaran from './routes/admin/AdminPembayaran.jsx';
import AdminUlasan from './routes/admin/AdminUlasan.jsx';
import AdminDashboard from './routes/admin/AdminDashboard.jsx';
import AdminPengaturan from './routes/admin/AdminPengaturan.jsx';
import Promo from './routes/Promo.jsx';
import PromoDetail from './routes/PromoDetail.jsx';
import Alamat from './routes/Alamat.jsx';
import Login from './routes/Login.jsx';
import Register from './routes/Register.jsx';
import VerifyEmail from './routes/VerifyEmail.jsx';
import ForgotPassword from './routes/ForgotPassword.jsx';
import ResetPassword from './routes/ResetPassword.jsx';
import Profil from './routes/Profil.jsx';
import GantiPassword from './routes/GantiPassword.jsx';
import CompleteProfile from './routes/CompleteProfile.jsx';

const page = (title) => <Placeholder title={title} />;

const router = createBrowserRouter([
  { path: '/', element: <Home /> },
  { path: '/katalog', element: <Katalog /> },
  { path: '/produk/:id', element: <DetailProduk /> },
  { path: '/builder', element: <Builder /> },
  { path: '/keranjang', element: <Keranjang /> },
  { path: '/checkout', element: <Checkout /> },
  { path: '/login', element: <Login /> },
  { path: '/daftar', element: <Register /> },
  { path: '/verifikasi-email', element: <VerifyEmail /> },
  { path: '/lupa-password', element: <ForgotPassword /> },
  { path: '/reset-password', element: <ResetPassword /> },
  { path: '/profil', element: <Profil /> },
  { path: '/ganti-password', element: <GantiPassword /> },
  { path: '/lengkapi-profil', element: <CompleteProfile /> },
  { path: '/pesanan', element: <Pesanan /> },
  { path: '/pesanan/:id', element: <PesananDetail /> },
  { path: '/paket', element: <Paket /> },
  { path: '/paket/:id', element: <PaketDetail /> },
  { path: '/promo', element: <Promo /> },
  { path: '/promo/:id', element: <PromoDetail /> },
  { path: '/alamat', element: <Alamat /> },
  { path: '/login-admin', element: <LoginAdmin /> },
  { path: '/admin', element: <AdminDashboard /> },
  { path: '/admin/produk', element: <AdminProduk /> },
  { path: '/admin/paket', element: <AdminPaket /> },
  { path: '/admin/pesanan', element: <AdminPesanan /> },
  { path: '/admin/pelanggan', element: <AdminPelanggan /> },
  { path: '/admin/promo', element: <AdminPromo /> },
  { path: '/admin/promo-kode', element: <AdminPromoKode /> },
  { path: '/admin/ulasan', element: <AdminUlasan /> },
  { path: '/admin/kategori', element: <AdminKategori /> },
  { path: '/admin/brand', element: <AdminBrand /> },
  { path: '/admin/pembayaran', element: <AdminPembayaran /> },
  { path: '/admin/keuangan', element: <AdminKeuangan /> },
  { path: '/admin/pembelian', element: <AdminPembelian /> },
  { path: '/admin/akun', element: <AdminAkun /> },
  { path: '/admin/pengaturan', element: <AdminPengaturan /> },
  { path: '/ui-preview', element: <UiPreview /> },
  { path: '*', element: page('404 Tidak Ditemukan') },
]);

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>,
);
