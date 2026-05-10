import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";

export default async function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header />
      <main className="container-page pt-24 pb-8 sm:pt-28 sm:pb-10" id="main-content">{children}</main>
      <Footer />
    </>
  );
}

