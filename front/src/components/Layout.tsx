import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import SiteHeader from './SiteHeader';
import SiteFooter from './SiteFooter';

/** Public shell: skip link, header, routed page, footer. */
export default function Layout() {
  const { pathname, hash } = useLocation();

  // Scroll to top on navigation, or to the #anchor when there is one.
  useEffect(() => {
    if (hash) {
      document.getElementById(hash.slice(1))?.scrollIntoView();
    } else {
      window.scrollTo(0, 0);
    }
  }, [pathname, hash]);

  return (
    <>
      <a href="#contenido" className="skip-link">Saltar al contenido</a>
      <SiteHeader />
      <div id="contenido" className="page-content page-enter" key={pathname}>
        <Outlet />
      </div>
      <SiteFooter />
    </>
  );
}
