import { HashRouter, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import Overview from './pages/Overview';
import Intraday from './pages/Intraday';
import ShortTerm from './pages/ShortTerm';
import Movers from './pages/Movers';
import IPOCentre from './pages/IPOCentre';
import News from './pages/News';
import Research from './pages/Research';
import Watchlist from './pages/Watchlist';
import Heatmap from './pages/Heatmap';
import Screener from './pages/Screener';
import Breadth from './pages/Breadth';
import WhyMoving from './pages/WhyMoving';
import Portfolio from './pages/Portfolio';
import Earnings from './pages/Earnings';
import Journal from './pages/Journal';

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Overview />} />
          <Route path="heatmap" element={<Heatmap />} />
          <Route path="intraday" element={<Intraday />} />
          <Route path="short-term" element={<ShortTerm />} />
          <Route path="screener" element={<Screener />} />
          <Route path="movers" element={<Movers />} />
          <Route path="breadth" element={<Breadth />} />
          <Route path="why-moving" element={<WhyMoving />} />
          <Route path="ipo" element={<IPOCentre />} />
          <Route path="earnings" element={<Earnings />} />
          <Route path="portfolio" element={<Portfolio />} />
          <Route path="journal" element={<Journal />} />
          <Route path="news" element={<News />} />
          <Route path="research" element={<Research />} />
          <Route path="watchlist" element={<Watchlist />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
