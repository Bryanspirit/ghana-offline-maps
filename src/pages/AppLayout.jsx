import { useState } from 'react';
import { FaHamburger, FaStopCircle } from 'react-icons/fa';
import { Link, NavLink, Outlet } from 'react-router-dom';

// Nav destinations, rendered as active-aware toggle buttons.
const NAV_ITEMS = [
  { to: '/insights', label: 'Insights' },
  { to: '/general-map', label: 'General' },
  { to: '/basic-interactions-map', label: 'Basic' },
  { to: '/advanced-interactions-map', label: 'Advanced' },
  { to: '/mapbox-layers-map', label: 'Layers' },
  { to: '/mapbox-layered-layers-map', label: 'Layered' },
  { to: '/gss-stats', label: 'GSS Stats' },
];

const desktopLink = ({ isActive }) =>
  `px-3 py-1 rounded-full text-sm font-medium duration-100 ease-in-out ${
    isActive ? 'bg-blue-500 text-white shadow' : 'text-blue-100 hover:bg-blue-800'
  }`;

const mobileLink = ({ isActive }) =>
  `px-4 py-1 duration-100 ease-in-out ${
    isActive ? 'bg-blue-500 text-white font-semibold' : 'hover:bg-blue-700'
  }`;

const LandingPage = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(true); // State to handle mobile menu toggle

  const toggleMenu = () => {
    setIsMenuOpen(!isMenuOpen);
  };

  return (
    <div className='w-screen h-screen overflow-hidden flex flex-col m-0 p-0'>
      {/* Navbar */}
      <nav className='relative bg-blue-900 shadow border-b border-b-white px-4 min-h-10 max-h-10 h-10 flex justify-between items-center'>
        {/* Brand Logo */}
        <Link to="/" className='text-2xl text-blue-50 font-semibold'>
          MapTesting
        </Link>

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
            {isMenuOpen ? <FaStopCircle size={25} color='pink' /> : <FaHamburger size={25} color='pink' />}
          </button>
        </div>
        {/* Mobile menu dropdown */}
        <div
            className={`absolute right-0 bottom-0 lg:hidden flex flex-col gap-2 pb-2 bg-blue-900 text-white transform transition-transform duration-300 ease-in-out ${isMenuOpen ? 'translate-y-full z-[999]' : 'translate-y-0 hidden'} border`}>
            {NAV_ITEMS.map((item) => (
              <NavLink key={item.to} to={item.to} className={mobileLink} onClick={toggleMenu}>
                {item.label}
              </NavLink>
            ))}
        </div>
      </nav>


      {/* Main content */}
      <div className='flex-1'>
        <Outlet />
      </div>
    </div>
  );
};

export default LandingPage;
