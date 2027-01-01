// Notifikasi memakai sonner di seluruh aplikasi; sistem toast shadcn
// (ui/toast + use-toast) tidak pernah dipakai dan sudah dihapus.
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";

import { BrowserRouter, Routes, Route } from "react-router-dom";
import CustomerApp from "./customer/CustomerApp";
import ErrorBoundary from "@/components/ErrorBoundary";
import { useThemeColor } from "./hooks/use-theme-color";

const App = () => {
  useThemeColor(); // Activate global theme color sync

  return (
      <TooltipProvider>
        <Sonner />
        <ErrorBoundary>
          <BrowserRouter>
            <Routes>
              {/* Seluruh rute apapun akan diserap oleh CustomerApp secara mandiri */}
              <Route path="/*" element={<CustomerApp />} />
            </Routes>
          </BrowserRouter>
        </ErrorBoundary>
      </TooltipProvider>
  );
};

export default App;
