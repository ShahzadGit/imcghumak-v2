// ============================================
// Public Pages Layout
// Contains NavbarHome and Footer for marketing pages
// ============================================

import Navbar from "@/components/home/NavbarHome";
import Footer from "@/components/home/Footer";

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <Navbar />
      {children}
      <Footer />
    </>
  );
}
