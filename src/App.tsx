import { BrowserRouter, Route, Routes } from 'react-router-dom';
import ErrorBoundary from '@/components/ErrorBoundary';
import { Toaster } from '@/components/ui/sonner';
import CustomerApp from './customer/CustomerApp';

/** Semua alamat dilayani CustomerApp, yang mengatur perpindahan halamannya sendiri. */
export default function App() {
  return (
    <>
      <Toaster />
      <ErrorBoundary>
        <BrowserRouter>
          <Routes>
            <Route path="/*" element={<CustomerApp />} />
          </Routes>
        </BrowserRouter>
      </ErrorBoundary>
    </>
  );
}
