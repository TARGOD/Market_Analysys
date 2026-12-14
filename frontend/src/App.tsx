import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import Overview from './pages/Overview';
import Intraday from './pages/Intraday';
import ShortTerm from './pages/ShortTerm';
import Movers from './pages/Movers';
import IPOCentre from './pages/IPOCentre';
import News from './pages/News';
import Research from './pages/Research';
import Watchlist from './pages/Watchlist';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Overview />} />
          <Route path="intraday" element={<Intraday />} />
          <Route path="short-term" element={<ShortTerm />} />
          <Route path="movers" element={<Movers />} />
          <Route path="ipo" element={<IPOCentre />} />
          <Route path="news" element={<News />} />
          <Route path="research" element={<Research />} />
          <Route path="watchlist" element={<Watchlist />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
