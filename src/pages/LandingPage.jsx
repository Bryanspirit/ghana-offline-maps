import { FaDatabase, FaSeedling, FaWifi } from 'react-icons/fa'
import { FaChartLine } from 'react-icons/fa6'
import { Link } from 'react-router-dom'

const FEATURES = [
  {
    icon: FaChartLine,
    title: 'Food-system pressure signal',
    body: 'Each district is ranked by population growth against how much the region relies on farming.',
  },
  {
    icon: FaDatabase,
    title: 'Official GSS data',
    body: 'Built on the 2021 Population & Housing Census and the Ghana Census of Agriculture.',
  },
  {
    icon: FaWifi,
    title: 'Works offline',
    body: 'Maps and search run with no internet connection, so it works in rural district offices too.',
  },
]

const LandingPage = () => {
  return (
    <div className='flex h-full overflow-y-auto relative w-full flex-col lg:flex-row'>
      {/* Image panel on large screens */}
      <div className='relative lg:w-2/5 w-full lg:flex hidden'>
        <img src={`${import.meta.env.BASE_URL}landing_bg.jpg`} className='object-cover w-full h-full brightness-50' alt="" loading='lazy' />
        <div className='absolute inset-0 bg-gradient-to-t from-emerald-950/80 to-transparent' />
      </div>
      {/* Background image on smaller screens */}
      <div
        className="lg:hidden absolute inset-0 bg-cover bg-center brightness-50"
        style={{ backgroundImage: `url(${import.meta.env.BASE_URL}landing_bg.jpg)` }}
      />

      <div className="relative flex-1 flex items-center justify-center p-6 lg:p-12 z-10 bg-white/85 lg:bg-white">
        <div className='max-w-xl text-center lg:text-left'>
          <p className='inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-emerald-700'>
            <FaSeedling /> AgriPulse Ghana
          </p>
          <h1 className="mt-4 font-bold text-4xl md:text-5xl leading-tight bg-gradient-to-r from-emerald-900 to-lime-600 text-transparent bg-clip-text">
            See where Ghana&apos;s farming districts need investment most
          </h1>
          <p className="mt-5 text-base md:text-lg text-slate-700">
            District intelligence for sustainable farm finance. AgriPulse turns official census data into a
            map of food-system pressure. Lenders, fintechs and planners can use it to direct capital to the
            farming communities where it will do the most good.
          </p>

          <div className='mt-6 flex flex-col sm:flex-row gap-3 justify-center lg:justify-start'>
            <Link to="/plan" className="bg-emerald-600 text-white px-6 py-2.5 hover:bg-emerald-700 duration-100 ease-in-out rounded-md text-sm md:text-base font-medium">
              Start a lending plan
            </Link>
            <Link to="/insights" className="border border-emerald-600 text-emerald-800 px-6 py-2.5 hover:bg-emerald-50 duration-100 ease-in-out rounded-md text-sm md:text-base font-medium">
              Explore the map
            </Link>
          </div>

          <ul className='mt-10 grid gap-4 sm:grid-cols-3 text-left'>
            {FEATURES.map(({ icon: Icon, title, body }) => (
              <li key={title} className='rounded-lg border border-emerald-100 bg-emerald-50/60 p-4'>
                <Icon className='text-emerald-600' size={20} />
                <p className='mt-2 font-semibold text-sm text-emerald-950'>{title}</p>
                <p className='mt-1 text-xs text-slate-600 leading-relaxed'>{body}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}

export default LandingPage
