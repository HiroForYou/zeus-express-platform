import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import SiteHeader from './SiteHeader';
import SiteFooter from './SiteFooter';
import WhatsappFloat from './WhatsappFloat';

/** Public shell: skip link, header, routed page, footer. */
export default function Layout() {
  const { pathname, hash, key } = useLocation();

  // Scroll to top on navigation, or to the #anchor when there is one. `key` changes on every
  // navigation, so clicking the same section link again scrolls back to it.
  useEffect(() => {
    if (!hash) {
      window.scrollTo(0, 0);
      return;
    }
    // Wait two frames: the mobile menu closes on this same navigation, and scrolling before it
    // collapses would aim at a position that moves up by the menu's height.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView();
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [pathname, hash, key]);

  return (
    <>
      <a href="#contenido" className="skip-link">Saltar al contenido</a>
      <SiteHeader />
      <div id="contenido" className="page-content page-enter" key={pathname}>
        <Outlet />
      </div>
      <SiteFooter />
      <WhatsappFloat />
    </>
  );
}
