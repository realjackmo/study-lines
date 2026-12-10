import { SiteFooter } from "@/components/site-footer";
import { TopBar } from "@/components/top-bar";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <TopBar />
      <main>{children}</main>
      <SiteFooter />
    </>
  );
}
