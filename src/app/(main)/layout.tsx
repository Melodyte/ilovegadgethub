import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";

export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header />
      <main className="container-page py-8 sm:py-10" id="main-content">{children}</main>
      <Footer />
    </>
  );
}

