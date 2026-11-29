import { useState } from 'react';
import { FaBars, FaSeedling, FaTimes } from 'react-icons/fa';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';

// Nav destinations, rendered as active-aware toggle buttons. The Mapbox
// tutorial pages (basic/advanced/layers) still have routes in App.jsx but are
// left out of the nav so the app reads as one agriculture product.
const NAV_ITEMS = [
  { to: '/plan', label: 'Lending Planner' },
  { to: '/insights', label: 'District Insights' },
  { to: '/general-map', label: 'Explore Map' },
  { to: '/credit-check', label: 'Credit Check' },
  { to: '/countries', label: 'Compare Countries' },
  { to: '/gss-stats', label: 'Data' },
];

const desktopLink = ({ isActive }) =>
  `px-3 py-1 rounded-full text-sm font-medium duration-100 ease-in-out ${
    isActive ? 'bg-emerald-500 text-white shadow' : 'text-emerald-100 hover:bg-emerald-800'
  }`;

const mobileLink = ({ isActive }) =>
  `px-4 py-1 duration-100 ease-in-out ${
    isActive ? 'bg-emerald-500 text-white font-semibold' : 'hover:bg-emerald-700'
  }`;

const AppLayout = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(true); // State to handle mobile menu toggle
  // The landing page is a self-contained story: it hides the app's tab links and
  // offers a floating "View the application" button instead.
  const onLanding = useLocation().pathname === '/';

  const toggleMenu = () => {
    setIsMenuOpen(!isMenuOpen);
  };

  return (
    <div className='w-full h-full overflow-hidden flex flex-col m-0 p-0 print:h-auto print:overflow-visible'>
      {/* Navbar */}
      <nav className='print:hidden relative bg-emerald-900 shadow border-b border-b-white px-4 min-h-10 max-h-10 h-10 flex justify-between items-center'>
        {/* Brand Logo */}
        <Link to="/" className='flex items-center gap-2 text-xl text-emerald-50 font-semibold'>
          <FaSeedling className='text-lime-300' />
          AgriPulse
        </Link>

        {!onLanding && (<>
        {/* Menu for larger screens (Desktop) */}
        <div className='hidden lg:flex gap-2 items-center'>
          {NAV_ITEMS.map((item) => (
            <NavLink key={item.to} to={item.to} className={desktopLink}>
              {item.label}
            </NavLink>
          ))}
        </div>

        {/* Hamburger Icon for mobile menu */}
        <div className='lg:hidden'>
          <button onClick={toggleMenu} className='focus:outline-none'>
            {isMenuOpen ? <FaTimes size={22} className='text-emerald-50' /> : <FaBars size={22} className='text-emerald-50' />}
          </button>
        </div>
        {/* Mobile menu dropdown */}
        <div
            className={`absolute right-0 bottom-0 lg:hidden flex flex-col gap-2 pb-2 bg-emerald-900 text-white transform transition-transform duration-300 ease-in-out ${isMenuOpen ? 'translate-y-full z-[999]' : 'translate-y-0 hidden'} border`}>
            {NAV_ITEMS.map((item) => (
              <NavLink key={item.to} to={item.to} className={mobileLink} onClick={toggleMenu}>
                {item.label}
              </NavLink>
            ))}
        </div>
        </>)}
      </nav>


      {/* Main content */}
      <div className='flex-1'>
        <Outlet />
      </div>
    </div>
  );
};

export default AppLayout;
