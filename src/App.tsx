import { Route, Routes } from 'react-router-dom';
import Header from './components/Header';
import Footer from './components/Footer';
import ErrorBoundary from './components/ErrorBoundary';
import MockBanner from './components/MockBanner';
import OfflineBanner from './components/OfflineBanner';
import DevBadge from './components/DevBadge';
import PrintHeader from './components/PrintHeader';
import Home from './pages/Home';
import Schools from './pages/Schools';
import Universities from './pages/Universities';
import SchoolDetail from './components/SchoolDetail';
import Board from './pages/Board';
import Privacy from './pages/Privacy';
import MyProfile from './pages/MyProfile';
import DeletionRestoreBanner from './components/DeletionRestoreBanner';
import Faq from './pages/Faq';
import FaqQuestion from './pages/FaqQuestion';
import Edu from './pages/Edu';
import EduTopic from './pages/EduTopic';
import VisaSelector from './pages/VisaSelector';
import VisaMatcher from './pages/VisaMatcher';
import UniAssistTimeline from './pages/UniAssistTimeline';
import QualificationCheck from './pages/QualificationCheck';
import Recommendation from './pages/Recommendation';
import RecommendationCategory from './pages/RecommendationCategory';
import PretripChallenge from './pages/PretripChallenge';
import Support from './pages/Support';
import Disclosure from './pages/Disclosure';
import CityPage from './pages/CityPage';
import ChainPage from './pages/ChainPage';
import DataSources from './pages/DataSources';
import NotFound from './pages/NotFound';
import { WorkflowProgressProvider } from './lib/WorkflowProgressContext';

// The router is supplied by the caller: BrowserRouter in main.tsx, StaticRouter in
// entry-server.tsx for build-time prerendering.
export default function App() {
  return (
      <WorkflowProgressProvider>
        <div className="min-h-screen flex flex-col">
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2
                       focus:z-50 focus:bg-brand-burgundy focus:text-white
                       focus:px-4 focus:py-2 focus:rounded-lg focus:no-underline"
          >
            跳至主內容
          </a>
          <MockBanner />
          <OfflineBanner />
          <Header />
          <DeletionRestoreBanner />
          <main id="main-content" className="flex-1 container-content py-8">
            <PrintHeader />
            <ErrorBoundary>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/schools" element={<Schools />} />
                <Route path="/universities" element={<Universities />} />
                <Route path="/schools/:id" element={<SchoolDetail />} />
                <Route path="/board" element={<Board />} />
                <Route path="/faq" element={<Faq />} />
                <Route path="/faq/:id" element={<FaqQuestion />} />
                <Route path="/edu" element={<Edu />} />
                <Route path="/edu/visa-selector" element={<VisaSelector />} />
                <Route path="/edu/visa-matcher" element={<VisaMatcher />} />
                <Route path="/edu/uni-assist-timeline" element={<UniAssistTimeline />} />
                <Route path="/edu/qualification-check" element={<QualificationCheck />} />
                <Route path="/edu/:slug" element={<EduTopic />} />
                <Route path="/recommendation" element={<Recommendation />} />
                <Route path="/recommendation/:slug" element={<RecommendationCategory />} />
                <Route path="/pretrip-challenge" element={<PretripChallenge />} />
                <Route path="/privacy" element={<Privacy />} />
                <Route path="/support" element={<Support />} />
                <Route path="/disclosure" element={<Disclosure />} />
                <Route path="/data-sources" element={<DataSources />} />
                <Route path="/cities/:key" element={<CityPage />} />
                <Route path="/chains/:slug" element={<ChainPage />} />
                <Route path="/my-profile" element={<MyProfile />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </ErrorBoundary>
          </main>
          <Footer />
          <DevBadge />
        </div>
      </WorkflowProgressProvider>
  );
}
